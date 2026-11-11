// SÓ PARA CAPTURAS (não vai para o git): como dev-preview.tsx, mas com dados de
// outubro/2026 e casos de borda. ?c=cheio | borda | vazio  &  ?tema=light|dark
import { createRoot } from "react-dom/client";
import App from "../App";
import { normalizarConfig } from "../services/cfgService";
import { useAuthStore } from "../stores/authStore";
import { useCfgStore } from "../stores/cfgStore";
import { useThemeStore } from "../stores/themeStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "../stores/lancamentosStore";
import { useParcelasStore } from "../stores/parcelasStore";
import { useVeiculoStore } from "../stores/veiculoStore";
import { useEventosStore } from "../stores/eventosStore";
import { useFundosStore } from "../stores/fundosStore";
import { useTvdeStore } from "../stores/tvdeStore";
import { TVDE_VAZIO } from "../constants/tvdePadrao";
import type { DespesaCorrente, DespesaFixa, Parcela } from "../types";
import "../styles/index.css";

const q = new URLSearchParams(location.search);
const cenario = q.get("c") ?? "cheio";
useThemeStore.setState({ theme: (q.get("tema") as "light" | "dark") ?? "light" });

const CARTAO = "AB Gold (C)";
const CONTA = "Conta Principal";
function fotoDeTeste(): string {
  const c = document.createElement("canvas");
  c.width = 200;
  c.height = 200;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 200, 200);
  grad.addColorStop(0, "#f2b27a");
  grad.addColorStop(1, "#6c8fb8");
  g.fillStyle = grad;
  g.fillRect(0, 0, 200, 200);
  g.fillStyle = "#3b2a20";
  g.beginPath();
  g.arc(100, 78, 36, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(100, 190, 66, 56, 0, 0, Math.PI * 2);
  g.fill();
  return c.toDataURL("image/jpeg", 0.8);
}
useCfgStore.setState({
  carregado: true,
  erro: false,
  cfg: normalizarConfig({
    nome: q.get("nome") ?? "",
    foto: q.get("foto") ? fotoDeTeste() : "",
    contasCartoes: [CARTAO, CONTA],
    tipoCartao: { [CARTAO]: "credit", [CONTA]: "debit" },
    saldosIniciais: { [CONTA]: Number(q.get("si") ?? 250000) },
    locaisCarregamento: ["Casa"],
    orcamentos: { Alimentação: cenario === "borda" ? 4000 : 40000 },
    showTvde: true,
  }),
});

const vazio = cenario === "vazio";
const borda = cenario === "borda";
const d = (id: string, descricao: string, valor: number, data: string, categoria: string) => ({
  id,
  descricao,
  valor,
  data,
  categoria,
  contaCartao: id.length % 2 ? CARTAO : CONTA,
});

const despesas: DespesaCorrente[] = vazio
  ? []
  : [
      d("d1", "Continente", 4230, "2026-10-26", "Alimentação"),
      d("d2", "Pingo Doce", 2155, "2026-10-26", "Alimentação"),
      d("d3", "Cinema NOS", 1800, "2026-10-24", "Lazer"),
      d("d4", "Farmácia", 1240, "2026-10-23", "Saúde"),
      d("d5", "Galp", 5480, "2026-10-23", "Veículo"),
      d(
        "d6",
        "Restaurante O Cantinho do Marisco e Petiscos da Avó Maria",
        3870,
        "2026-10-20",
        "Restaurante",
      ),
      d("d7", "Jantar de equipa", 10000, "2026-10-14", "Restaurante"),
      d("d8", "Sapatos", 7990, "2026-10-09", "Compras"),
      ...(borda
        ? [
            d(
              "d9",
              "Renovação do carro (seguro anual + inspeção)",
              1234567,
              "2026-10-05",
              "Veículo",
            ),
          ]
        : []),
    ];

const receitas = vazio
  ? []
  : [
      {
        id: "r1",
        descricao: "Salário",
        valor: 245000,
        data: "2026-10-01",
        fonte: "Trabalho",
        conta: CONTA,
      },
      {
        id: "r2",
        descricao: "Freelance logótipo",
        valor: 18000,
        data: "2026-10-15",
        fonte: "Extra",
        conta: CONTA,
      },
    ];

const fixas: DespesaFixa[] = vazio
  ? []
  : [
      {
        id: "f1",
        descricao: "Renda",
        valor: 34117,
        categoria: "Casa",
        contaCartao: CONTA,
        diaVencimento: 1,
        pagoPorMes: { "2026-10": true },
      },
      {
        id: "f2",
        descricao: "EDP",
        valor: 4890,
        categoria: "Casa",
        contaCartao: CONTA,
        diaVencimento: 18,
        pagoPorMes: {},
      },
      {
        id: "f3",
        descricao: "Ginásio Holmes Place",
        valor: 3900,
        categoria: "Saúde",
        contaCartao: CARTAO,
        diaVencimento: 28,
        pagoPorMes: {},
      },
      {
        id: "f4",
        descricao: "Netflix",
        valor: 1599,
        categoria: "Assinaturas",
        contaCartao: CARTAO,
        diaVencimento: 30,
        pagoPorMes: {},
      },
    ];

// Histórico para a Análise: cinco meses antes de outubro, com variações.
const historico: DespesaCorrente[] = [];
const receitasHist: typeof receitas = [];
if (!vazio && cenario !== "um-mes") {
  const cats: [string, number[]][] = [
    ["Casa", [34117, 34117, 34117, 34117, 34117]],
    ["Alimentação", [41200, 38900, 44100, 39800, 40500]],
    ["Veículo", [12000, 26500, 15400, 18800, 21000]],
    ["Restaurante", [9800, 14600, 8200, 16900, 11300]],
    ["Lazer", [5200, 12000, 7400, 3900, 9100]],
  ];
  ["2026-05", "2026-06", "2026-07", "2026-08", "2026-09"].forEach((m, i) => {
    receitasHist.push({
      id: `rh${i}`,
      descricao: "Salário",
      valor: 220000 + i * 5000,
      data: `${m}-01`,
      fonte: "Trabalho",
      conta: CONTA,
    });
    cats.forEach(([c, v], j) =>
      historico.push(
        d(`h${i}${j}`, `Gasto de ${c}`, v[i], `${m}-${String(3 + j * 5).padStart(2, "0")}`, c),
      ),
    );
  });
}
if (cenario === "negativo") {
  // Outubro com mais despesa do que receita (taxa negativa).
  receitas.splice(0, receitas.length, {
    id: "rn",
    descricao: "Salário",
    valor: 138838,
    data: "2026-10-01",
    fonte: "Trabalho",
    conta: CONTA,
  });
  despesas.push(d("n1", "Compra grande de equipamento para casa", 150000, "2026-10-08", "Casa"));
}
if (cenario === "um-mes") {
  despesas.splice(
    0,
    despesas.length,
    d(
      "u1",
      "Seguro do carro e inspeção anual obrigatória do veículo",
      45000,
      "2026-10-12",
      "Manutenção do automóvel e despesas relacionadas",
    ),
    d("u2", "Continente", 8300, "2026-10-20", "Alimentação"),
  );
  receitas.splice(0, receitas.length);
}
useDespesasStore.setState({ carregado: true, erro: false, itens: [...historico, ...despesas] });
useReceitasStore.setState({ carregado: true, erro: false, itens: [...receitasHist, ...receitas] });
useDespesasFixasStore.setState({ carregado: true, erro: false, itens: fixas });
const pagos = (meses: string[]) => Object.fromEntries(meses.map((m) => [m, true as const]));
const parcelas: Parcela[] =
  vazio || cenario === "um-mes"
    ? []
    : [
        {
          id: "p1",
          descricao: "Telemóvel",
          total: 60000,
          numParcelas: 6,
          primeiroMes: "2026-07",
          categoria: "Compras",
          cartao: CARTAO,
          autoDebit: true,
          pagoPorMes: pagos(["2026-07", "2026-08", "2026-09"]),
        },
        {
          id: "p2",
          descricao: "Portátil de trabalho com um nome bastante comprido para testar",
          total: 120000,
          numParcelas: 12,
          primeiroMes: "2026-05",
          categoria: "Compras",
          cartao: CARTAO,
          autoDebit: true,
          pagoPorMes: pagos(["2026-05", "2026-06", "2026-07"]),
        },
        {
          id: "p3",
          descricao: "Colchão",
          total: 50000,
          numParcelas: 5,
          primeiroMes: "2026-09",
          categoria: "Casa",
          cartao: null,
          autoDebit: false,
          pagoPorMes: pagos(["2026-09"]),
        },
        {
          id: "p4",
          descricao: "Fones",
          total: 9000,
          numParcelas: 3,
          primeiroMes: "2026-06",
          categoria: "Compras",
          cartao: CARTAO,
          autoDebit: true,
          pagoPorMes: pagos(["2026-06", "2026-07", "2026-08"]),
        },
      ];
useParcelasStore.setState({ carregado: true, erro: false, itens: parcelas });
useTransferenciasStore.setState({ carregado: true, erro: false, itens: [] });
useEventosStore.setState({
  carregado: true,
  erro: false,
  itens: vazio
    ? []
    : [
        { id: "e1", titulo: "Consulta dentista", data: "2026-10-29", valor: 6000 },
        { id: "e2", titulo: "Aniversário da mãe", data: "2026-10-30" },
        {
          id: "e3",
          titulo: "IMI",
          data: "2026-10-31",
          valor: 31200,
          descricao: "Primeira prestação",
        },
      ],
});
useFundosStore.setState({
  carregado: true,
  erro: false,
  itens: vazio
    ? []
    : [
        { id: "fu1", nome: "Fundo de emergência", alvo: 500000, atual: 310000 },
        {
          id: "fu2",
          nome: "Férias no Japão em abril (voos + alojamento)",
          alvo: 450000,
          atual: 90000,
          prazo: "2027-04-01",
        },
      ],
});
useVeiculoStore.setState({
  carregado: true,
  erro: false,
  dados: vazio
    ? { cargas: [], despesas: [], despesasFixas: [], quilometragem: [] }
    : {
        cargas: [
          {
            id: "c1",
            data: "2026-10-20",
            kwh: 32,
            precoKwh: 24,
            custo: 768,
            local: "Casa",
            contaCartao: CARTAO,
          },
          {
            id: "c2",
            data: "2026-10-12",
            kwh: 40,
            precoKwh: 31,
            custo: 1240,
            local: "Casa",
            contaCartao: CARTAO,
          },
        ],
        despesas: [
          {
            id: "dv1",
            data: "2026-10-08",
            valor: 8900,
            categoria: "Manutenção",
            contaCartao: CARTAO,
          },
        ],
        despesasFixas: [
          {
            id: "fv1",
            descricao: "Seguro",
            valor: 4500,
            categoria: "Seguro",
            contaCartao: CARTAO,
            pagoPorMes: {},
          },
        ],
        quilometragem: [
          { id: "k1", data: "2026-10-01", km: 320 },
          { id: "k2", data: "2026-10-20", km: 410 },
        ],
      },
});
const sem = (fat: number) => ({
  fat,
  port: 1200,
  alu: 26000,
  recF: 0,
  extra: 0,
  gorj: 500,
  recP: 2400,
  horas: 42,
  viag: 86,
  pct: 6,
});
useTvdeStore.setState({
  carregado: true,
  erro: false,
  dados: vazio
    ? TVDE_VAZIO
    : {
        ...TVDE_VAZIO,
        semanas: { "33": sem(61000), "34": sem(58500), "35": sem(72300), "36": sem(45200) },
      },
});

const SESSAO = { uid: "preview", email: "preview@local" };
function forcarSessao() {
  const s = useAuthStore.getState();
  if (s.status !== "autenticado" || s.sessao?.uid !== SESSAO.uid) {
    useAuthStore.setState({ status: "autenticado", sessao: SESSAO });
  }
}
if (cenario !== "login") {
  forcarSessao();
  useAuthStore.subscribe(forcarSessao);
} else {
  useAuthStore.setState({ status: "deslogado", sessao: null });
}
for (const store of [
  useCfgStore,
  useReceitasStore,
  useDespesasStore,
  useDespesasFixasStore,
  useTransferenciasStore,
  useParcelasStore,
  useVeiculoStore,
  useEventosStore,
  useFundosStore,
] as unknown as {
  subscribe: (f: (s: { erro: boolean }) => void) => void;
  setState: (p: { erro: boolean; carregado: boolean }) => void;
}[]) {
  store.subscribe((s) => {
    if (s.erro) store.setState({ erro: false, carregado: true });
  });
}
createRoot(document.getElementById("root")!).render(<App />);
