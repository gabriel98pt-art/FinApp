import { adaptarPtBr, FRASES, PALAVRAS } from "./adaptarPtBr";

describe("adaptarPtBr: palavras", () => {
  it.each([
    ["Registo rápido", "Registro rápido"],
    ["Registar despesa", "Registrar despesa"],
    ["3 registos", "3 registros"],
    ["Guardar", "Salvar"],
    ["Guardado no telemóvel", "Salvo no celular"],
    ["Fechar o ecrã", "Fechar a tela"],
    ["Neste ecrã e nos ecrãs", "Nesta tela e nas telas"],
    ["Todos os ecrãs", "Todas as telas"],
    ["Pagar a portagem das portagens", "Pagar o pedágio dos pedágios"],
    ["O ecrã", "A tela"],
    ["Ecrãs", "Telas"],
    ["Escolher ficheiro", "Escolher arquivo"],
    ["Partilhar ficheiros", "Compartilhar arquivos"],
    ["Novo utilizador", "Novo usuário"],
    ["A palavra-passe", "A senha"],
    ["Definições", "Configurações"],
    ["Planeamento", "Planejamento"],
    ["Planear", "Planejar"],
    ["PLANEAMENTO", "PLANEJAMENTO"],
    ["ECRÃ", "TELA"],
    ["Portagens e gasóleo", "Pedágios e diesel"],
    ["Contactos", "Contatos"],
    ["Registe-se", "Registre-se"],
    ["Guarde e aceda aos dados", "Salve e acesse aos dados"],
    ["Confirmar eliminação", "Confirmar exclusão"],
    ["Eliminar o lançamento", "Excluir o lançamento"],
    ["Noutro sítio", "Noutro lugar"],
    ["Os 12 quilómetros", "Os 12 quilômetros"],
    ["A ler o PDF · página 2 de 5", "Lendo o PDF · página 2 de 5"],
  ])("%s", (de, para) => expect(adaptarPtBr(de)).toBe(para));

  it("não toca em palavras que só contêm uma chave", () => {
    for (const t of [
      "guardanapo",
      "desregisto",
      "registos2",
      "pré-registo",
      "ficheiroX",
      "secrã",
    ]) {
      expect(adaptarPtBr(t)).toBe(t);
    }
  });

  it("preserva pontuação e quebras de linha", () => {
    expect(adaptarPtBr("Guardar? Sim, o ficheiro.\nNo ecrã!")).toBe(
      "Salvar? Sim, o arquivo.\nNa tela!",
    );
    expect(adaptarPtBr("(registo)")).toBe("(registro)");
  });

  it("respeita os acentos: sem acento não é a mesma palavra", () => {
    expect(adaptarPtBr("ecra telemovel")).toBe("ecra telemovel");
  });
});

describe("adaptarPtBr: frases", () => {
  it.each([
    ["A carregar…", "Carregando…"],
    ["A apagar…", "Apagando…"],
    ["A ler o PDF…", "Lendo o PDF…"],
    ["A repor...", "Repondo..."],
    ["A guardar…", "Salvando…"],
    ["A registar a despesa…", "Registrando a despesa…"],
    ["A carregar lançamentos…", "Carregando lançamentos…"],
    ["A ler o ficheiro…", "Lendo o arquivo…"],
    ["Fatura recusada, o banco recusa-o", "Fatura recusada, o banco o recusa"],
    ["Fecha-o", "O fecha"],
    ["De facto", "De fato"],
  ])("%s", (de, para) => expect(adaptarPtBr(de)).toBe(para));

  it("só converte «A + verbo» no início de uma linha e com reticências", () => {
    expect(adaptarPtBr("A mulher…")).toBe("A mulher…");
    expect(adaptarPtBr("A carregar")).toBe("A carregar");
    expect(adaptarPtBr("Tudo a carregar…")).toBe("Tudo a carregar…");
    expect(adaptarPtBr("Pronto\nA apagar…")).toBe("Pronto\nApagando…");
  });
});

describe("adaptarPtBr: garantias", () => {
  it("é idempotente em todas as entradas das listas", () => {
    const entradas = [...Object.keys(FRASES), ...Object.keys(PALAVRAS), "A guardar…"];
    for (const e of entradas) {
      const uma = adaptarPtBr(e);
      expect(adaptarPtBr(uma)).toBe(uma);
    }
  });

  it("nenhum resultado das listas volta a ser uma chave (não há cadeias)", () => {
    for (const novo of [...Object.values(FRASES), ...Object.values(PALAVRAS)]) {
      expect(Object.keys(PALAVRAS)).not.toContain(novo);
      expect(Object.keys(FRASES)).not.toContain(novo);
    }
  });

  it("texto vazio e texto sem diferenças ficam iguais", () => {
    expect(adaptarPtBr("")).toBe("");
    expect(adaptarPtBr("Cartão, fatura e parcela: 1.895,00 €")).toBe(
      "Cartão, fatura e parcela: 1.895,00 €",
    );
  });
});
