import { cfgExemplo } from "@partilhado/testes/contaExemplo";
import {
  descartarARever,
  drenarPastaAtalho,
  lerARever,
  type ArmazemSimples,
  type CompraGravadaAtalho,
  type DepsFila,
  type FicheiroFila,
} from "./filaAtalho";

const UID = "{uid}";
const BOM = JSON.stringify({
  valor: "12,50 €",
  comerciante: "Padaria Teste",
  cartao: "Visa",
  data: "2026-07-15T14:32:10+01:00",
});

function armazemEmMemoria(): ArmazemSimples & { mapa: Map<string, string> } {
  const mapa = new Map<string, string>();
  return {
    mapa,
    getItem: (c) => mapa.get(c) ?? null,
    setItem: (c, v) => void mapa.set(c, v),
  };
}

/** Uma «pasta»: apagar tira o ficheiro dela, como no disco. */
function pasta(conteudos: Record<string, string>) {
  const ficheiros: Map<string, FicheiroFila> = new Map();
  for (const [nome, texto] of Object.entries(conteudos)) {
    ficheiros.set(nome, {
      nome,
      ler: () => texto,
      apagar: () => void ficheiros.delete(nome),
    });
  }
  return { ficheiros, lista: () => [...ficheiros.values()] };
}

function deps(p: ReturnType<typeof pasta>, extra: Partial<DepsFila> = {}) {
  const gravados: Record<string, unknown>[] = [];
  const erros: unknown[] = [];
  const base: DepsFila = {
    uid: UID,
    ficheiros: p.lista(),
    cfg: cfgExemplo,
    existentes: [],
    gravar: (patch) => void gravados.push(patch),
    armazem: armazemEmMemoria(),
    agora: () => 1000,
    aoErro: (e) => void erros.push(e),
  };
  return { d: { ...base, ...extra }, gravados, erros };
}

describe("drenarPastaAtalho", () => {
  test("grava a compra e apaga o ficheiro", () => {
    const p = pasta({ "a.json": BOM });
    const { d, gravados } = deps(p);
    expect(drenarPastaAtalho(d)).toEqual({ gravados: 1, aRever: 0, ignorados: 0 });
    expect(gravados).toHaveLength(1);
    expect(p.ficheiros.size).toBe(0);
  });

  test("o ficheiro só é apagado depois de a gravação entrar na caixa", () => {
    const p = pasta({ "a.json": BOM });
    const { d } = deps(p, {
      gravar: () => {
        expect(p.ficheiros.has("a.json")).toBe(true); // ainda lá durante a gravação
      },
    });
    drenarPastaAtalho(d);
    expect(p.ficheiros.size).toBe(0);
  });

  test("se a caixa recusar, o ficheiro não se perde: vai para «a rever»", () => {
    const p = pasta({ "a.json": BOM });
    const { d, erros } = deps(p, {
      gravar: () => {
        throw new Error("recusado");
      },
    });
    expect(drenarPastaAtalho(d).aRever).toBe(1);
    expect(erros).toHaveLength(1);
    expect(lerARever(d.armazem, UID)).toHaveLength(1);
    expect(p.ficheiros.size).toBe(0);
  });

  test("app fechada a meio (apagar falha): nada se perde e ler outra vez não duplica", () => {
    const p = pasta({ "a.json": BOM });
    const f = p.ficheiros.get("a.json")!;
    const falha: FicheiroFila = {
      ...f,
      apagar: () => {
        throw new Error("fechou");
      },
    };
    const primeira = deps(p, { ficheiros: [falha] });
    drenarPastaAtalho(primeira.d);
    expect(p.ficheiros.size).toBe(1); // o ficheiro ficou
    expect(primeira.erros).toHaveLength(1);
    // Segunda leitura (o que o arranque seguinte faz): o mesmo id, no mesmo caminho.
    const segunda = deps(p);
    drenarPastaAtalho(segunda.d);
    expect(Object.keys(segunda.gravados[0])).toEqual(Object.keys(primeira.gravados[0]));
    expect(p.ficheiros.size).toBe(0);
  });

  test("a despesa já na conta (mesmo id) ignora-se e o ficheiro sai", () => {
    const p = pasta({ "a.json": BOM });
    const primeira = deps(p);
    drenarPastaAtalho(primeira.d);
    const id = Object.keys(primeira.gravados[0])[0].replace("despesasCorrentes/", "");
    const q = pasta({ "b.json": BOM });
    const segunda = deps(q, {
      existentes: [
        { id, data: "2026-07-15", valor: -1250, descricao: "x Outros", origem: "despesa" },
      ],
    });
    expect(drenarPastaAtalho(segunda.d)).toEqual({ gravados: 0, aRever: 0, ignorados: 1 });
    expect(segunda.gravados).toHaveLength(0);
    expect(q.ficheiros.size).toBe(0);
  });

  test("dois ficheiros da mesma compra dão uma só despesa", () => {
    const p = pasta({ "a.json": BOM, "b.json": BOM });
    const { d, gravados } = deps(p);
    drenarPastaAtalho(d);
    expect(gravados).toHaveLength(1);
    expect(p.ficheiros.size).toBe(0);
  });

  test.each([
    ["comerciante vazio", { comerciante: "" }],
    ["valor zero", { valor: "0,00 €" }],
    ["valor ilegível", { valor: "abc" }],
    ["cartão desconhecido", { cartao: "Cartão Que Não Existe" }],
  ])("%s vai para «a rever» e não grava", (_, mudanca) => {
    const p = pasta({ "a.json": JSON.stringify({ ...JSON.parse(BOM), ...mudanca }) });
    const { d, gravados } = deps(p);
    expect(drenarPastaAtalho(d)).toEqual({ gravados: 0, aRever: 1, ignorados: 0 });
    expect(gravados).toHaveLength(0);
    const lista = lerARever(d.armazem, UID);
    expect(lista).toHaveLength(1);
    expect(lista[0].nome).toBe("a.json");
    expect(p.ficheiros.size).toBe(0);
  });

  test("JSON estragado vai para «a rever» com o texto guardado", () => {
    const p = pasta({ "a.json": "{isto nao e json" });
    const { d } = deps(p);
    drenarPastaAtalho(d);
    expect(lerARever(d.armazem, UID)[0].bruto).toBe("{isto nao e json");
  });

  test("o mesmo ficheiro a rever lido duas vezes não repete na lista", () => {
    const p = pasta({ "a.json": "lixo" });
    const arm = armazemEmMemoria();
    drenarPastaAtalho(deps(p, { armazem: arm }).d);
    const q = pasta({ "a.json": "lixo" });
    drenarPastaAtalho(deps(q, { armazem: arm }).d);
    expect(lerARever(arm, UID)).toHaveLength(1);
  });

  test("se a lista «a rever» não guarda, o ficheiro fica", () => {
    const p = pasta({ "a.json": "lixo" });
    const { d, erros } = deps(p, {
      armazem: {
        getItem: () => null,
        setItem: () => {
          throw new Error("sem espaço");
        },
      },
    });
    drenarPastaAtalho(d);
    expect(erros).toHaveLength(1);
    expect(p.ficheiros.size).toBe(1);
  });

  test("um ficheiro que não se lê fica para a próxima", () => {
    const mau: FicheiroFila = {
      nome: "x.json",
      ler: () => {
        throw new Error("disco");
      },
      apagar: () => undefined,
    };
    const p = pasta({ "a.json": BOM });
    const { d, gravados, erros } = deps(p, { ficheiros: [mau, ...p.lista()] });
    expect(drenarPastaAtalho(d).gravados).toBe(1);
    expect(gravados).toHaveLength(1);
    expect(erros).toHaveLength(1);
  });

  test("a lista lida com lixo no disco e descarta um item", () => {
    const arm = armazemEmMemoria();
    arm.setItem(`finapp-atalho-a-rever:${UID}`, '[1,{"nome":"a"},"x"]');
    expect(lerARever(arm, UID)).toEqual([]);
    arm.setItem(`finapp-atalho-a-rever:${UID}`, "{");
    expect(lerARever(arm, UID)).toEqual([]);
    drenarPastaAtalho(deps(pasta({ "a.json": "lixo" }), { armazem: arm }).d);
    descartarARever(arm, UID, "a.json");
    expect(lerARever(arm, UID)).toEqual([]);
  });

  test("classifica a categoria pelo histórico ou regras e informa se ficou por categorizar", () => {
    const desconhecida = JSON.stringify({
      valor: "8,90 €",
      comerciante: "Atelier XPTO 42",
      cartao: "Visa",
      data: "2026-07-15T16:10:00+01:00",
    });
    const conhecida = JSON.stringify({
      valor: "19,40 €",
      comerciante: "Uber Eats",
      cartao: "Visa",
      data: "2026-07-15T19:20:00+01:00",
    });
    const notificadas: CompraGravadaAtalho[] = [];
    const p = pasta({ "1.json": conhecida, "2.json": desconhecida });
    const { d, gravados } = deps(p, {
      despesasHistorico: [{ descricao: "Uber Eats", categoria: "Lazer", data: "2026-07-01" }],
      aoGravar: (c) => void notificadas.push(c),
    });
    expect(drenarPastaAtalho(d)).toEqual({ gravados: 2, aRever: 0, ignorados: 0 });
    expect(gravados).toHaveLength(2);
    expect(notificadas).toEqual([
      expect.objectContaining({ descricao: "Uber Eats", categoria: "Lazer", reconhecida: true }),
      expect.objectContaining({
        descricao: "Atelier XPTO 42",
        categoria: "Outros",
        reconhecida: false,
      }),
    ]);
  });
});
