// Autenticação. O que se testa aqui não é "o Firebase funciona" — é o que o
// serviço decide POR CIMA dele, que é onde mora o risco:
//
//  - a recuperação de senha não pode revelar quem tem conta nesta app;
//  - um erro de rede não pode ser confundido com "e-mail não existe".

import { beforeEach, describe, expect, test, vi } from "vitest";
import { FirebaseError } from "firebase/app";

let emailPedido = "";
const sendPasswordResetEmail = vi.fn(async (_auth: unknown, email: string) => {
  emailPedido = email;
});

let credencialUsada: { email: string; senha: string } | null = null;
const reauthenticateWithCredential = vi.fn(
  async (_user: unknown, cred: { email: string; senha: string }) => {
    credencialUsada = cred;
  },
);
const updatePassword = vi.fn(async (_user: unknown, senha: string) => {
  senhaGravada = senha;
});
let senhaGravada = "";

/** A sessão que o `auth.currentUser` devolve. Trocável por null nos testes de
 *  sessão perdida. */
let utilizador: { uid: string; email: string | null } | null = null;
const auth = {
  get currentUser() {
    return utilizador;
  },
};

let caminhosRemovidos: string[] = [];

/** Log partilhado entre o RTDB e o Auth — é o que deixa afirmar QUAL veio
 *  primeiro, e não só que ambos aconteceram. */
let ordemOperacoes: string[] = [];

const deleteUser = vi.fn(async () => {
  ordemOperacoes.push("login");
});

vi.mock("./firebase", () => ({ auth, db: {} }));

const descartarCaixa = vi.fn((uid: string): void => {
  void uid;
  ordemOperacoes.push("caixa");
});
const libertarEscritas = vi.fn((uid: string): void => void uid);
vi.mock("./outbox", () => ({
  descartarCaixa: (uid: string) => descartarCaixa(uid),
  libertarEscritas: (uid: string) => libertarEscritas(uid),
}));

/** Quando preenchido, o `remove` do RTDB falha com este erro. */
let falhaRemove: Error | null = null;

vi.mock("firebase/database", () => ({
  ref: (_db: unknown, caminho: string) => ({ caminho }),
  remove: async (r: { caminho: string }) => {
    if (falhaRemove) throw falhaRemove;
    caminhosRemovidos.push(r.caminho);
    ordemOperacoes.push("dados");
  },
}));

vi.mock("firebase/auth", () => ({
  createUserWithEmailAndPassword: vi.fn(async () => {}),
  EmailAuthProvider: {
    credential: (email: string, senha: string) => ({ email, senha }),
  },
  deleteUser,
  onAuthStateChanged: vi.fn(() => () => {}),
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword: vi.fn(async () => {}),
  signOut: vi.fn(async () => {}),
  updatePassword,
}));

const s = await import("./authService");

beforeEach(() => {
  emailPedido = "";
  senhaGravada = "";
  utilizador = { uid: "u1", email: "eu@exemplo.pt" };

  sendPasswordResetEmail.mockClear();
  sendPasswordResetEmail.mockImplementation(async (_auth: unknown, email: string) => {
    emailPedido = email;
  });

  credencialUsada = null;
  reauthenticateWithCredential.mockClear();
  reauthenticateWithCredential.mockImplementation(
    async (_user: unknown, cred: { email: string; senha: string }) => {
      credencialUsada = cred;
    },
  );

  updatePassword.mockClear();
  updatePassword.mockImplementation(async (_user: unknown, senha: string) => {
    senhaGravada = senha;
  });

  caminhosRemovidos = [];
  ordemOperacoes = [];
  descartarCaixa.mockClear();
  libertarEscritas.mockClear();
  falhaRemove = null;
  deleteUser.mockClear();
  deleteUser.mockImplementation(async () => {
    ordemOperacoes.push("login");
  });
});

describe("enviarRecuperacaoSenha", () => {
  test("pede o link ao Firebase para o e-mail dado", async () => {
    await s.enviarRecuperacaoSenha("eu@exemplo.pt");

    expect(sendPasswordResetEmail).toHaveBeenCalledTimes(1);
    expect(emailPedido).toBe("eu@exemplo.pt");
  });

  test("e-mail sem conta resolve em silêncio — senão a tela vira um verificador de clientes", async () => {
    sendPasswordResetEmail.mockImplementation(async () => {
      throw new FirebaseError("auth/user-not-found", "não existe");
    });

    // O ponto do teste é não rejeitar: quem chama mostra a mesma mensagem
    // exista ou não a conta, e não consegue distinguir os dois casos.
    await expect(s.enviarRecuperacaoSenha("ninguem@exemplo.pt")).resolves.toBeUndefined();
  });

  test("erro de rede sobe — esse o usuário precisa de ver", async () => {
    sendPasswordResetEmail.mockImplementation(async () => {
      throw new FirebaseError("auth/network-request-failed", "sem rede");
    });

    // Engolir este seria pior que inútil: a pessoa ficava à espera de um
    // e-mail que nunca chegou a ser pedido.
    await expect(s.enviarRecuperacaoSenha("eu@exemplo.pt")).rejects.toThrow();
  });

  test("erro que não é do Firebase também sobe", async () => {
    sendPasswordResetEmail.mockImplementation(async () => {
      throw new Error("qualquer outra coisa");
    });

    await expect(s.enviarRecuperacaoSenha("eu@exemplo.pt")).rejects.toThrow();
  });
});

describe("alterarSenha", () => {
  test("confirma a senha atual ANTES de gravar a nova", async () => {
    const ordem: string[] = [];
    reauthenticateWithCredential.mockImplementation(async () => {
      ordem.push("reautenticou");
    });
    updatePassword.mockImplementation(async () => {
      ordem.push("gravou");
    });

    await s.alterarSenha("senha-antiga", "senha-nova-longa");

    // A ordem é o ponto: gravar primeiro e confirmar depois deixaria qualquer
    // sessão aberta trocar a senha sem saber a atual.
    expect(ordem).toEqual(["reautenticou", "gravou"]);
  });

  test("grava exatamente a senha nova pedida", async () => {
    await s.alterarSenha("senha-antiga", "senha-nova-longa");

    expect(senhaGravada).toBe("senha-nova-longa");
  });

  test("confirma com o e-mail da sessão e a senha ATUAL, não a nova", async () => {
    await s.alterarSenha("senha-antiga", "senha-nova-longa");

    expect(credencialUsada).toEqual({ email: "eu@exemplo.pt", senha: "senha-antiga" });
  });

  test("senha atual errada não chega a gravar nada", async () => {
    reauthenticateWithCredential.mockImplementation(async () => {
      throw new FirebaseError("auth/wrong-password", "errada");
    });

    await expect(s.alterarSenha("errada", "senha-nova-longa")).rejects.toThrow();
    expect(updatePassword).not.toHaveBeenCalled();
  });

  test("sem sessão válida não tenta reautenticar", async () => {
    utilizador = null;

    await expect(s.alterarSenha("qualquer", "senha-nova-longa")).rejects.toThrow(/Sess/);
    expect(reauthenticateWithCredential).not.toHaveBeenCalled();
    expect(updatePassword).not.toHaveBeenCalled();
  });
});

describe("apagarConta", () => {
  test("a ordem é reautenticar, caixa, dados, login", async () => {
    reauthenticateWithCredential.mockImplementation(async () => {
      ordemOperacoes.push("reauth");
    });
    await s.apagarConta("senha-certa");
    // A caixa descarta-se antes do `remove`: um reenvio entre os dois recriava parte da conta.
    expect(ordemOperacoes).toEqual(["reauth", "caixa", "dados", "login"]);
    expect(descartarCaixa).toHaveBeenCalledWith("u1");
  });

  test("apaga os dados ANTES do login — trocar a ordem deixaria a árvore órfã", async () => {
    await s.apagarConta("senha-certa");

    // As regras do RTDB só deixam escrever em users/$uid quem está
    // autenticado com esse uid. Apagar o login primeiro tornaria os dados
    // inalcançáveis para sempre — ninguém mais consegue autenticar-se ali.
    expect(ordemOperacoes).toEqual(["caixa", "dados", "login"]);
  });

  test("remove a árvore inteira do utilizador, não só o fin_v5", async () => {
    await s.apagarConta("senha-certa");

    // `erros_app` vive fora de fin_v5 e também é dado da pessoa.
    expect(caminhosRemovidos).toEqual(["users/u1"]);
  });

  test("senha errada não apaga absolutamente nada", async () => {
    reauthenticateWithCredential.mockImplementation(async () => {
      throw new FirebaseError("auth/wrong-password", "errada");
    });

    await expect(s.apagarConta("errada")).rejects.toThrow();
    expect(caminhosRemovidos).toEqual([]);
    expect(deleteUser).not.toHaveBeenCalled();
    // Nem a caixa de saída: com a senha errada nada se toca.
    expect(descartarCaixa).not.toHaveBeenCalled();
    // E nunca bloqueia as gravações: o bloqueio só nasce no `descartarCaixa`.
    expect(libertarEscritas).not.toHaveBeenCalled();
  });

  test("o remove falhar liberta as gravações e relança: os dados ficaram", async () => {
    falhaRemove = new Error("sem permissão");
    await expect(s.apagarConta("senha-certa")).rejects.toThrow("sem permissão");
    expect(libertarEscritas).toHaveBeenCalledWith("u1");
    expect(deleteUser).not.toHaveBeenCalled();
  });

  test("dados apagados mas login por apagar não fica em silêncio", async () => {
    deleteUser.mockImplementation(async () => {
      ordemOperacoes.push("login");
      throw new FirebaseError("auth/network-request-failed", "caiu");
    });

    // Não há transação entre RTDB e Auth, então este estado é possível. O que
    // não pode é a pessoa achar que correu tudo bem: o erro tem de dizer que
    // os dados já se foram e que falta terminar.
    await expect(s.apagarConta("senha-certa")).rejects.toThrow(/dados foram apagados/i);
    expect(caminhosRemovidos).toEqual(["users/u1"]);
    // A caixa já estava descartada: repetir conclui sem nada a reenviar.
    expect(descartarCaixa).toHaveBeenCalledTimes(1);
    expect(ordemOperacoes).toEqual(["caixa", "dados", "login"]);
    // Os dados já saíram: libertar deixaria gravar numa conta sem dono. Repetir conclui.
    expect(libertarEscritas).not.toHaveBeenCalled();
  });
});

describe("mensagemDeErroSenhaAtual", () => {
  test("senha errada aqui fala de senha, não de e-mail", () => {
    // Na tela de login "E-mail ou senha incorretos" está certo. Aqui mandava a
    // pessoa procurar um erro num e-mail que ela nem escreveu.
    const err = new FirebaseError("auth/wrong-password", "");
    expect(s.mensagemDeErroSenhaAtual(err)).toMatch(/senha atual/i);
    expect(s.mensagemDeErroSenhaAtual(err)).not.toMatch(/e-mail/i);
  });

  test("o auth/invalid-credential dos SDK novos diz o mesmo", () => {
    const err = new FirebaseError("auth/invalid-credential", "");
    expect(s.mensagemDeErroSenhaAtual(err)).toMatch(/senha atual/i);
  });

  test("outros erros do Firebase mantêm a tradução normal", () => {
    const err = new FirebaseError("auth/network-request-failed", "");
    expect(s.mensagemDeErroSenhaAtual(err)).toBe(s.mensagemDeErroAuth(err));
  });

  test("erro nosso passa a mensagem que já vem escrita", () => {
    expect(s.mensagemDeErroSenhaAtual(new Error("Sessão expirada."))).toBe("Sessão expirada.");
  });
});

describe("mensagemDeErroAuth", () => {
  test("traduz códigos conhecidos do Firebase", () => {
    const err = new FirebaseError("auth/email-already-in-use", "");
    expect(s.mensagemDeErroAuth(err)).toMatch(/já existe uma conta/i);
  });

  test("código desconhecido não vaza o texto cru do Firebase", () => {
    const err = new FirebaseError("auth/algo-que-ainda-nao-existe", "internal SDK detail");
    expect(s.mensagemDeErroAuth(err)).not.toMatch(/internal SDK detail/);
  });

  test("o que nem é erro do Firebase continua a ter mensagem", () => {
    expect(s.mensagemDeErroAuth("string solta")).toBeTruthy();
  });

  // Os 5 casos abaixo não tinham teste nenhum — um switch quebrado (case
  // caído por engano, string trocada) passaria em branco até alguém ver o
  // texto errado na tela.
  test.each([
    ["auth/invalid-credential", /e-mail ou senha/i],
    ["auth/wrong-password", /e-mail ou senha/i],
    ["auth/user-not-found", /e-mail ou senha/i],
    ["auth/invalid-email", /e-mail inválido/i],
    ["auth/too-many-requests", /muitas tentativas/i],
    ["auth/requires-recent-login", /saia e entre de novo/i],
  ] as const)("%s → %s", (codigo, esperado) => {
    expect(s.mensagemDeErroAuth(new FirebaseError(codigo, ""))).toMatch(esperado);
  });

  test("auth/weak-password cita o mínimo de caracteres exigido", () => {
    const msg = s.mensagemDeErroAuth(new FirebaseError("auth/weak-password", ""));
    expect(msg).toContain(String(s.SENHA_MINIMA));
  });
});

describe("wrappers do Firebase Auth: a ordem dos argumentos importa", () => {
  test("entrar passa (auth, email, senha) — trocar a ordem tranca todo mundo fora", async () => {
    const chamado = vi.mocked((await import("firebase/auth")).signInWithEmailAndPassword);
    await s.entrar("eu@exemplo.pt", "minhasenha");
    expect(chamado).toHaveBeenCalledWith(auth, "eu@exemplo.pt", "minhasenha");
  });

  test("cadastrar passa (auth, email, senha)", async () => {
    const chamado = vi.mocked((await import("firebase/auth")).createUserWithEmailAndPassword);
    await s.cadastrar("nova@exemplo.pt", "outrasenha");
    expect(chamado).toHaveBeenCalledWith(auth, "nova@exemplo.pt", "outrasenha");
  });

  test("sair encerra a sessão do Firebase", async () => {
    const chamado = vi.mocked((await import("firebase/auth")).signOut);
    await s.sair();
    expect(chamado).toHaveBeenCalledWith(auth);
  });
});
