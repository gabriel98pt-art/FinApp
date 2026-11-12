// Aba Metas (P7b, SÓ LEITURA): porte da aba da web (`pages/Planejamento.tsx`). A meta de poupança do
// mês, os fundos e o resumo dos últimos 12 meses. Os números vêm de `calcularMetaMensal`,
// `taxaPoupanca`, `totalFundos` e `poupancaMeses` e os textos de `textosPlaneamento` (nada de cálculo
// novo aqui). Registar fundo, contribuir e apagar chegam na P7d: aqui não há nenhum botão.
import { createElement, useMemo } from "react";
import { Text, View } from "react-native";
import { Check, Target, XCircle } from "lucide-react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useFundosStore } from "@partilhado/stores/fundosStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
} from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { hojeIso, mesAtual, mesesRecentes } from "@partilhado/utils/lancamentos/calculos";
import {
  calcularMetaMensal,
  poupancaMeses,
  taxaPoupanca,
  totalFundos,
} from "@partilhado/utils/planeamento/metas";
import {
  TEXTO_SEM_FUNDOS,
  kpisDasMetas,
  progressoDoFundo,
  seloDaMeta,
  subDaMeta,
  textoDaProjecao,
  textoEmFalta,
  tituloDaMeta,
  tituloDosFundos,
} from "@partilhado/utils/planeamento/textosPlaneamento";
import AvisoDados from "../../componentes/AvisoDados";
import { estiloVidro, numeros } from "../../componentes/base";
import EstadoVazio from "../../componentes/EstadoVazio";
import { EsqueletoLista, EsqueletoRegiao } from "../../componentes/Esqueleto";
import { Kpis } from "../../componentes/QuadroResumo";
import { espaco, letra, raio, useTema } from "../../tema";
import ResumoAnual from "./ResumoAnual";
import TextoDinheiro from "./TextoDinheiro";

/** A barra de progresso: terracota (é progresso rumo a uma meta, não alarme); verde só quando a
 *  meta foi atingida. */
function Barra({ pct, verde = false }: { pct: number; verde?: boolean }) {
  const tema = useTema();
  return (
    <View
      style={{
        height: 9,
        borderRadius: raio.capsula,
        backgroundColor: tema.superficie2,
        overflow: "hidden",
      }}
    >
      <View
        testID="barra-progresso"
        style={{
          width: `${pct}%`,
          height: "100%",
          borderRadius: raio.capsula,
          backgroundColor: verde ? tema.verde : tema.destaque,
        }}
      />
    </View>
  );
}

export default function SecaoMetas() {
  const tema = useTema();
  const cfg = useCfgStore((s) => s.cfg);
  const moeda = cfg.currency;
  const receitas = useReceitasStore((s) => s.itens);
  const despesas = useDespesasStore((s) => s.itens);
  const fixas = useDespesasFixasStore((s) => s.itens);
  const veiculo = useVeiculoStore((s) => s.dados);
  const fundos = useFundosStore((s) => s.itens);
  const fundosCarregados = useFundosStore((s) => s.carregado);
  const fundosErro = useFundosStore((s) => s.erro);
  const mes = useMesVisivelStore((s) => s.mes);
  // A taxa, a meta e o poupado somam estes quatro domínios: um deles em erro dá um total incompleto.
  const erroDados = [
    useReceitasStore((s) => s.erro),
    useDespesasStore((s) => s.erro),
    useDespesasFixasStore((s) => s.erro),
    useVeiculoStore((s) => s.erro),
  ].some(Boolean);

  const real = mesAtual();
  const hoje = hojeIso();
  const meta = useMemo(
    () =>
      calcularMetaMensal(
        receitas,
        despesas,
        fixas,
        veiculo,
        mes,
        real,
        Number(hoje.slice(8, 10)),
        cfg.metaPoupanca,
        hoje,
      ),
    [receitas, despesas, fixas, veiculo, mes, real, cfg.metaPoupanca, hoje],
  );
  const poupado12m = useMemo(
    () => poupancaMeses(receitas, despesas, fixas, veiculo, mesesRecentes(12, real), real, hoje),
    [receitas, despesas, fixas, veiculo, real, hoje],
  );
  const totais = totalFundos(fundos);
  const taxa = taxaPoupanca(meta.receitas, meta.saldo);
  const kpis = kpisDasMetas({ meta: meta.meta, taxa, fundosAtual: totais.atual, poupado12m }, (c) =>
    formatMoney(c, moeda),
  );
  const selo = seloDaMeta(meta, mes, real);
  const corSaldo = meta.atingiu ? tema.verde : tema.vermelho;
  const linhaValor = (rotulo: string, valor: number, cor: string, forte = false) => (
    <View
      style={[
        { flexDirection: "row", justifyContent: "space-between", gap: espaco.bloco },
        forte && {
          borderTopWidth: 1,
          borderTopColor: tema.separador,
          paddingTop: 6,
        },
      ]}
    >
      <Text
        style={{
          color: forte ? tema.texto : tema.textoSuave,
          fontSize: letra.corpo,
          fontWeight: forte ? "700" : "400",
        }}
      >
        {rotulo}
      </Text>
      <TextoDinheiro
        montar={(f) => f(valor)}
        style={{ color: cor, fontSize: letra.corpo, fontWeight: forte ? "700" : "400", ...numeros }}
      />
    </View>
  );

  return (
    <>
      {erroDados && <AvisoDados mensagem="Alguns dados não sincronizaram" />}
      <Kpis pagina="metas" kpis={kpis} />

      <View style={[estiloVidro(tema), { padding: 16, gap: 12 }]}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
          }}
        >
          <Text
            accessibilityRole="header"
            style={{
              flex: 1,
              color: tema.texto,
              fontSize: letra.titulo,
              fontWeight: "700",
              textTransform: "capitalize",
            }}
          >
            {tituloDaMeta(mes)}
          </Text>
          <View
            accessible
            accessibilityLabel={selo.texto}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              backgroundColor: selo.ok ? tema.suaveVerde : tema.suaveVermelho,
              borderRadius: raio.capsula,
              paddingHorizontal: 10,
              paddingVertical: 4,
            }}
          >
            {selo.icone && (
              <View testID={`icone-${selo.icone}`}>
                {createElement(selo.icone === "atingido" ? Check : XCircle, {
                  size: 13,
                  color: selo.ok ? tema.verde : tema.vermelho,
                })}
              </View>
            )}
            <Text
              style={{
                color: selo.ok ? tema.verde : tema.vermelho,
                fontSize: letra.micro,
                fontWeight: "700",
              }}
            >
              {selo.texto}
            </Text>
          </View>
        </View>
        <View>
          <TextoDinheiro
            testID="saldo-meta"
            montar={(f) => f(meta.saldo)}
            style={{ color: corSaldo, fontSize: letra.valorTexto, fontWeight: "800", ...numeros }}
          />
          <TextoDinheiro
            montar={(f) => subDaMeta(meta, f)}
            style={{
              color: tema.textoSuave,
              fontSize: letra.rotulo,
              marginTop: espaco.pequeno,
              marginBottom: espaco.medio,
            }}
          />
          <Barra pct={meta.pct} verde={meta.atingiu} />
        </View>
        <View style={{ gap: 6 }}>
          {linhaValor("Receitas", meta.receitas, tema.verde)}
          {linhaValor("Despesas", meta.despesas, tema.vermelho)}
          {linhaValor("Saldo", meta.saldo, corSaldo, true)}
        </View>
      </View>

      <View style={[estiloVidro(tema), { padding: 16, gap: espaco.medio }]}>
        <TextoDinheiro
          accessibilityRole="header"
          montar={(f) => tituloDosFundos(totais, fundos.length, f)}
          style={{
            color: tema.texto,
            fontSize: letra.cabecalho,
            fontWeight: "600",
            letterSpacing: -0.25,
          }}
        />
        {fundosErro && fundos.length > 0 && <AvisoDados />}
        {fundosErro && fundos.length === 0 ? (
          <AvisoDados />
        ) : !fundosCarregados ? (
          <EsqueletoRegiao rotulo="fundos">
            <EsqueletoLista linhas={2} />
          </EsqueletoRegiao>
        ) : fundos.length === 0 ? (
          <EstadoVazio Icone={Target} mensagem={TEXTO_SEM_FUNDOS} />
        ) : (
          fundos.map((f, i) => {
            const p = progressoDoFundo(f, hoje);
            return (
              <View
                key={f.id}
                testID="fundo"
                style={{
                  gap: espaco.medio,
                  paddingVertical: 14,
                  borderTopWidth: i === 0 ? 0 : 1,
                  borderTopColor: tema.separador,
                }}
              >
                <Text
                  numberOfLines={1}
                  style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: "700" }}
                >
                  {f.nome}
                </Text>
                <Barra pct={p.pct} />
                <View style={{ flexDirection: "row", alignItems: "baseline", gap: 2 }}>
                  <TextoDinheiro
                    montar={(fm) => fm(f.atual)}
                    style={{
                      color: tema.texto,
                      fontSize: letra.titulo,
                      fontWeight: "800",
                      ...numeros,
                    }}
                  />
                  <TextoDinheiro
                    montar={(fm) => ` / ${fm(f.alvo)}`}
                    style={{ color: tema.textoSuave, fontSize: letra.rotulo, ...numeros }}
                  />
                  <View style={{ flex: 1 }} />
                  <Text
                    style={{
                      color: tema.textoSuave,
                      fontSize: letra.micro,
                      backgroundColor: tema.superficie2,
                      borderRadius: raio.capsula,
                      overflow: "hidden",
                      paddingHorizontal: espaco.medio,
                      paddingVertical: 2,
                    }}
                  >
                    {`${p.pct}%`}
                  </Text>
                </View>
                {p.atingido ? (
                  <Text style={{ color: tema.verde, fontSize: letra.rotulo, fontWeight: "600" }}>
                    Meta atingida!
                  </Text>
                ) : (
                  <TextoDinheiro
                    montar={(fm) => textoEmFalta(p, fm)}
                    style={{ color: tema.textoSuave, fontSize: letra.rotulo }}
                  />
                )}
                {p.projecaoMensal !== null && (
                  <TextoDinheiro
                    montar={(fm) => textoDaProjecao(p, fm) ?? ""}
                    style={{ color: tema.textoSuave, fontSize: letra.rotulo }}
                  />
                )}
              </View>
            );
          })
        )}
      </View>

      <ResumoAnual meses={12} titulo="Últimos 12 meses" />
    </>
  );
}
