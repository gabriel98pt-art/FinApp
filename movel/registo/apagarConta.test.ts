// Apagar a conta na nativa (P9i): o que `apagarContaNativa` decide POR CIMA do serviço partilhado.
// O `apagarConta` do serviço é simulado aqui (a ordem reautenticar, caixa, dados, login está provada
// em `src/services/authService.test.ts` e, de ponta a ponta, em `apagarContaSemRede.test.ts`).
// Nada pode ir para `erros_app`, e a senha nunca pode aparecer num aviso, num log ou num registo.
import { FirebaseError } from "firebase/app";
import { apagarConta, apagarContaAutenticada } from "@partilhado/services/authService";
import { auth } from "@partilhado/services/firebase";
import { registrarErro } from "@partilhado/services/erroService";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import {
  reautenticarComApple,
  reautenticarComGoogle,
  revogarAcessoApple,
} from "../conta/entrarSocial";
import {
  apagarContaNativa,
  apagarContaNativaSocial,
  MSG_APAGAR_EM_CURSO,
  MSG_SEM_RESPOSTA_APAGAR,
  MSG_SENHA_VAZIA,
  perguntaDeApagarConta,
} from "./apagarConta";
import { limiteDaResposta } from "./registarFaturas";

jest.mock("@partilhado/services/authService", () => ({
  ...jest.requireActual("@partilhado/services/authService"),
  apagarConta: jest.fn(async () => {}),
  apagarContaAutenticada: jest.fn(async () => {}),
}));
// A Apple e o Google simulados; `falhou` e `foiCancelada` são os verdadeiros.
jest.mock("../conta/entrarSocial", () => ({
  ...jest.requireActual("../conta/entrarSocial"),
  reautenticarComApple: jest.fn(async () => "codigo-apple"),
  reautenticarComGoogle: jest.fn(async () => {}),
  revogarAcessoApple: jest.fn(async () => {}),
}));
jest.mock("@partilhado/services/firebase", () => ({ db: {}, auth: { currentUser: null } }));
jest.mock("@partilhado/services/erroService", () => ({ registrarErro: jest.fn(async () => {}) }));
jest.mock("@partilhado/stores/toastStore", () => ({ mostrarToast: jest.fn() }));
jest.mock("../componentes/ConfirmarAcao", () => ({ confirmarAcao: jest.fn(async () => true) }));

const SENHA = "SenhaSecreta!42";
const COM_LIMITE_CURTO = 40;

/** Uma promessa que o teste resolve ou rejeita quando quiser (o servidor «sem resposta»). */
function adiado() {
  let resolver: () => void = () => {};
  let rejeitar: (e: unknown) => void = () => {};
  const promessa = new Promise<void>((res, rej) => {
    resolver = res;
    rejeitar = rej;
  });
  return { promessa, resolver, rejeitar };
}
const esperar = (ms = 10) => new Promise((r) => setTimeout(r, ms));

beforeEach(() => {
  jest.clearAllMocks();
  limiteDaResposta.ms = 15_000;
  jest.mocked(apagarConta).mockReset().mockResolvedValue(undefined);
  jest.mocked(confirmarAcao).mockReset().mockResolvedValue(true);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("a pergunta", () => {
  const BASE =
    "Apagar a conta?\nIsto apaga para sempre todos os seus dados: lançamentos, contas e cartões, pagamentos de fatura, parcelas, metas, fundos, veículo e configurações. Não há como desfazer.";

  it("sem registos por enviar é só o aviso", () => {
    expect(perguntaDeApagarConta(0)).toBe(BASE);
  });

  it("com 1 registo por enviar ou recusado diz-o no singular", () => {
    expect(perguntaDeApagarConta(1)).toBe(
      `${BASE}\nHá 1 registo por enviar ou recusado neste telemóvel, que também se perdem.`,
    );
  });

  it("com 3 diz-o no plural", () => {
    expect(perguntaDeApagarConta(3)).toBe(
      `${BASE}\nHá 3 registos por enviar ou recusados neste telemóvel, que também se perdem.`,
    );
  });

  it("o alerta leva a pergunta certa, o verbo «Apagar conta» e é a vermelho", async () => {
    await apagarContaNativa(SENHA, 3);
    expect(confirmarAcao).toHaveBeenCalledWith(perguntaDeApagarConta(3), {
      verbo: "Apagar conta",
      perigo: true,
    });
  });
});

describe("antes de pedir", () => {
  it("senha vazia: a frase e nada chamado", async () => {
    expect(await apagarContaNativa("", 0)).toBe("nada");
    expect(mostrarToast).toHaveBeenCalledWith(MSG_SENHA_VAZIA);
    expect(MSG_SENHA_VAZIA).toBe("Escreva a sua senha.");
    expect(confirmarAcao).not.toHaveBeenCalled();
    expect(apagarConta).not.toHaveBeenCalled();
  });

  it("cancelar o alerta não chama nada e deixa apagar mais tarde", async () => {
    jest.mocked(confirmarAcao).mockResolvedValueOnce(false);
    expect(await apagarContaNativa(SENHA, 0)).toBe("nada");
    expect(apagarConta).not.toHaveBeenCalled();
    expect(mostrarToast).not.toHaveBeenCalled();
    // A trava saiu: o pedido seguinte corre.
    expect(await apagarContaNativa(SENHA, 0)).toBe("feito");
    expect(apagarConta).toHaveBeenCalledTimes(1);
  });
});

describe("o pedido", () => {
  it("sucesso: chama o serviço com a senha, sem aviso e sem rasto em erros_app", async () => {
    expect(await apagarContaNativa(SENHA, 0)).toBe("feito");
    expect(apagarConta).toHaveBeenCalledWith(SENHA);
    expect(mostrarToast).not.toHaveBeenCalled();
    expect(registrarErro).not.toHaveBeenCalled();
  });

  it("senha errada: a frase de `mensagemDeErroSenhaAtual`, nada em erros_app, trava solta", async () => {
    jest
      .mocked(apagarConta)
      .mockRejectedValueOnce(new FirebaseError("auth/wrong-password", "errada"));
    expect(await apagarContaNativa(SENHA, 0)).toBe("recusado");
    expect(mostrarToast).toHaveBeenCalledWith("A senha atual está incorreta.");
    expect(registrarErro).not.toHaveBeenCalled();
    expect(await apagarContaNativa(SENHA, 0)).toBe("feito");
  });

  it.each([
    ["auth/invalid-credential", "A senha atual está incorreta."],
    ["auth/network-request-failed", "Sem ligação. Verifique a internet e tente de novo."],
    ["auth/too-many-requests", "Muitas tentativas. Aguarde um pouco e tente de novo."],
  ])("%s: a frase do serviço e nada em erros_app", async (codigo, frase) => {
    jest.mocked(apagarConta).mockRejectedValueOnce(new FirebaseError(codigo, "x"));
    expect(await apagarContaNativa(SENHA, 0)).toBe("recusado");
    expect(mostrarToast).toHaveBeenCalledWith(frase);
    expect(registrarErro).not.toHaveBeenCalled();
  });

  it("os dados apagados mas o login por apagar: a frase do serviço passa tal e qual", async () => {
    const frase =
      "Os seus dados foram apagados, mas o login ainda existe. Tente apagar a conta outra vez para concluir.";
    jest.mocked(apagarConta).mockRejectedValueOnce(new Error(frase));
    expect(await apagarContaNativa(SENHA, 0)).toBe("recusado");
    expect(mostrarToast).toHaveBeenCalledWith(frase);
    expect(registrarErro).not.toHaveBeenCalled();
  });

  it("dois toques seguidos chamam o serviço uma vez", async () => {
    const servidor = adiado();
    jest.mocked(apagarConta).mockReturnValue(servidor.promessa);
    const primeiro = apagarContaNativa(SENHA, 0);
    const segundo = apagarContaNativa(SENHA, 0);
    expect(await segundo).toBe("nada");
    expect(mostrarToast).toHaveBeenCalledWith(MSG_APAGAR_EM_CURSO);
    expect(MSG_APAGAR_EM_CURSO).toBe("Já está a apagar a conta. Aguarde.");
    servidor.resolver();
    expect(await primeiro).toBe("feito");
    expect(apagarConta).toHaveBeenCalledTimes(1);
    expect(confirmarAcao).toHaveBeenCalledTimes(1);
  });
});

describe("o servidor sem resposta (limite de 15 s)", () => {
  it("o limite é de 15 s", () => {
    expect(limiteDaResposta.ms).toBe(15_000);
  });

  it("passado o limite diz a frase, e a trava só sai quando o pedido acabar", async () => {
    limiteDaResposta.ms = COM_LIMITE_CURTO;
    const servidor = adiado();
    jest.mocked(apagarConta).mockReturnValue(servidor.promessa);
    expect(await apagarContaNativa(SENHA, 0)).toBe("semResposta");
    expect(mostrarToast).toHaveBeenCalledWith(MSG_SEM_RESPOSTA_APAGAR);
    expect(MSG_SEM_RESPOSTA_APAGAR).toBe(
      "Sem resposta do servidor. A conta pode ser apagada quando a ligação voltar. Abra de novo e repita para concluir.",
    );
    // Com a trava presa nem se pergunta outra vez.
    jest.mocked(confirmarAcao).mockClear();
    expect(await apagarContaNativa(SENHA, 0)).toBe("nada");
    expect(mostrarToast).toHaveBeenLastCalledWith(MSG_APAGAR_EM_CURSO);
    expect(confirmarAcao).not.toHaveBeenCalled();
    // A resposta chega tarde, bem sucedida: a trava sai, sem aviso nem rasto.
    servidor.resolver();
    await esperar();
    expect(mostrarToast).toHaveBeenCalledTimes(2);
    expect(registrarErro).not.toHaveBeenCalled();
    expect(await apagarContaNativa(SENHA, 0)).toBe("feito");
  });

  it("uma falha tardia mostra a frase, não regista e solta a trava", async () => {
    limiteDaResposta.ms = COM_LIMITE_CURTO;
    const servidor = adiado();
    jest.mocked(apagarConta).mockReturnValueOnce(servidor.promessa);
    expect(await apagarContaNativa(SENHA, 0)).toBe("semResposta");
    servidor.rejeitar(new FirebaseError("auth/network-request-failed", "caiu"));
    await esperar();
    expect(mostrarToast).toHaveBeenLastCalledWith(
      "Sem ligação. Verifique a internet e tente de novo.",
    );
    expect(registrarErro).not.toHaveBeenCalled();
    expect(await apagarContaNativa(SENHA, 0)).toBe("feito");
  });
});

describe("a senha não vaza", () => {
  it("nem num aviso, nem num log, nem num registo, em nenhum dos desfechos", async () => {
    const avisos = [
      jest.spyOn(console, "log").mockImplementation(() => {}),
      jest.spyOn(console, "warn").mockImplementation(() => {}),
      jest.spyOn(console, "error").mockImplementation(() => {}),
      jest.spyOn(console, "info").mockImplementation(() => {}),
    ];
    limiteDaResposta.ms = COM_LIMITE_CURTO;
    // Errada, depois sem resposta e falha tardia, depois sucesso.
    jest
      .mocked(apagarConta)
      .mockRejectedValueOnce(new FirebaseError("auth/wrong-password", `a senha ${SENHA} falhou`));
    await apagarContaNativa(SENHA, 2);
    const servidor = adiado();
    jest.mocked(apagarConta).mockReturnValueOnce(servidor.promessa);
    await apagarContaNativa(SENHA, 2);
    servidor.rejeitar(new FirebaseError("auth/internal-error", `falhou com ${SENHA}`));
    await esperar();
    await apagarContaNativa(SENHA, 2);
    const tudo = JSON.stringify([
      jest.mocked(mostrarToast).mock.calls,
      jest.mocked(registrarErro).mock.calls,
      jest.mocked(confirmarAcao).mock.calls,
      ...avisos.map((a) => a.mock.calls),
    ]);
    expect(tudo).not.toContain(SENHA);
    expect(tudo).not.toContain("SenhaSecreta");
  });
});

describe("sem senha: confirmar pela Apple ou pelo Google", () => {
  const USER = { uid: "A", providerData: [{ providerId: "apple.com" }] };
  const cancelado = () => new Error("reautenticacao-cancelada");

  beforeEach(() => {
    (auth as { currentUser: unknown }).currentUser = USER;
    jest.mocked(reautenticarComApple).mockReset().mockResolvedValue("codigo-apple");
    jest.mocked(reautenticarComGoogle).mockReset().mockResolvedValue(undefined);
    jest.mocked(apagarContaAutenticada).mockReset().mockResolvedValue(undefined);
  });
  afterEach(() => {
    (auth as { currentUser: unknown }).currentUser = null;
  });

  it("Apple: a pergunta, depois a Apple, revogar e só então apagar", async () => {
    const ordem: string[] = [];
    jest.mocked(confirmarAcao).mockImplementationOnce(async () => (ordem.push("pergunta"), true));
    jest.mocked(reautenticarComApple).mockImplementationOnce(async () => {
      ordem.push("apple");
      return "codigo-apple";
    });
    jest.mocked(revogarAcessoApple).mockImplementationOnce(async () => void ordem.push("revogar"));
    jest
      .mocked(apagarContaAutenticada)
      .mockImplementationOnce(async () => void ordem.push("apagar"));
    expect(await apagarContaNativaSocial("apple", 2)).toBe("feito");
    expect(ordem).toEqual(["pergunta", "apple", "revogar", "apagar"]);
    expect(revogarAcessoApple).toHaveBeenCalledWith("A", "codigo-apple");
    expect(apagarContaAutenticada).toHaveBeenCalledWith(USER);
    expect(apagarConta).not.toHaveBeenCalled();
  });

  it("Google: reautentica e apaga, sem revogar", async () => {
    expect(await apagarContaNativaSocial("google", 0)).toBe("feito");
    expect(reautenticarComGoogle).toHaveBeenCalledWith(USER);
    expect(revogarAcessoApple).not.toHaveBeenCalled();
    expect(apagarContaAutenticada).toHaveBeenCalledWith(USER);
  });

  it("sem authorizationCode da Apple apaga na mesma, sem revogar", async () => {
    jest.mocked(reautenticarComApple).mockResolvedValueOnce(null);
    expect(await apagarContaNativaSocial("apple", 0)).toBe("feito");
    expect(revogarAcessoApple).not.toHaveBeenCalled();
    expect(apagarContaAutenticada).toHaveBeenCalled();
  });

  it("cancelar a Apple ou o Google: nada apagado, nenhum aviso, a trava sai", async () => {
    jest.mocked(reautenticarComApple).mockRejectedValueOnce(cancelado());
    expect(await apagarContaNativaSocial("apple", 0)).toBe("nada");
    jest.mocked(reautenticarComGoogle).mockRejectedValueOnce(cancelado());
    expect(await apagarContaNativaSocial("google", 0)).toBe("nada");
    expect(apagarContaAutenticada).not.toHaveBeenCalled();
    expect(mostrarToast).not.toHaveBeenCalled();
    expect(await apagarContaNativaSocial("google", 0)).toBe("feito");
  });

  it("cancelar a pergunta nem abre a Apple", async () => {
    jest.mocked(confirmarAcao).mockResolvedValueOnce(false);
    expect(await apagarContaNativaSocial("apple", 0)).toBe("nada");
    expect(reautenticarComApple).not.toHaveBeenCalled();
  });

  it("a Apple falha: a frase da Apple, nada apagado", async () => {
    jest.mocked(reautenticarComApple).mockRejectedValueOnce({ code: "ERR_REQUEST_FAILED" });
    expect(await apagarContaNativaSocial("apple", 0)).toBe("recusado");
    expect(mostrarToast).toHaveBeenCalledWith(
      "Não foi possível entrar com a Apple. Tente outra vez.",
    );
    expect(apagarContaAutenticada).not.toHaveBeenCalled();
  });

  it("sem rede ao confirmar com o Google: a frase de sem ligação", async () => {
    jest
      .mocked(reautenticarComGoogle)
      .mockRejectedValueOnce(new FirebaseError("auth/network-request-failed", "x"));
    expect(await apagarContaNativaSocial("google", 0)).toBe("recusado");
    expect(mostrarToast).toHaveBeenCalledWith("Sem ligação. Verifique a internet e tente de novo.");
  });

  it("o limite de 15 s conta só depois da confirmação (a folha da Apple espera pela pessoa)", async () => {
    limiteDaResposta.ms = COM_LIMITE_CURTO;
    jest.mocked(reautenticarComApple).mockImplementationOnce(async () => {
      await esperar(COM_LIMITE_CURTO * 2);
      return "codigo-apple";
    });
    expect(await apagarContaNativaSocial("apple", 0)).toBe("feito");
    expect(mostrarToast).not.toHaveBeenCalled();
  });

  it("os dados apagados mas o login por apagar: a frase do serviço passa tal e qual", async () => {
    const frase =
      "Os seus dados foram apagados, mas o login ainda existe. Tente apagar a conta outra vez para concluir.";
    jest.mocked(apagarContaAutenticada).mockRejectedValueOnce(new Error(frase));
    expect(await apagarContaNativaSocial("google", 0)).toBe("recusado");
    expect(mostrarToast).toHaveBeenCalledWith(frase);
  });
});
