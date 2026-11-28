// Aba Metas (P7b leitura, P7d escrita): porte da aba da web (`pages/Planejamento.tsx`). A meta de
// poupança do mês, os fundos e o resumo dos últimos 12 meses. Os números vêm de `calcularMetaMensal`,
// `taxaPoupanca`, `totalFundos` e `poupancaMeses` e os textos de `textosPlaneamento` (nada de cálculo
// novo aqui). Desde a P7d: o «+» ao lado do título dos fundos abre a folha de registar, cada fundo
// tem «Contribuir» e apagar (que pergunta primeiro). Quem grava são as folhas e `registo/`.
import { createElement, useMemo, useState } from "react";
import { Text, View } from "react-native";
import { Check, Plus, Target, X, XCircle } from "lucide-react-native";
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
import BarraCresce from "../../componentes/BarraCresce";
import EstadoVazio from "../../componentes/EstadoVazio";
import { EsqueletoLista, EsqueletoRegiao } from "../../componentes/Esqueleto";
import { useLetraGrande } from "../../componentes/useLetraGrande";
import Botao from "../../componentes/Botao";
import { Kpis } from "../../componentes/QuadroResumo";
import { excluirFundo } from "../../registo/acoesFundos";
import { useContribuicaoEmCurso } from "../../registo/registarFundos";
import { espaco, letra, raio, useTema, peso, icones, altura } from "../../tema";
import FolhaContribuir from "./FolhaContribuir";
import FolhaFundo from "./FolhaFundo";
import ResumoAnual from "./ResumoAnual";
import TextoDinheiro from "./TextoDinheiro";
import Texto from "../../componentes/Texto";
import { adaptarAoIdioma } from "../../idioma/idioma";

/** A barra de progresso: terracota (é progresso rumo a uma meta, não alarme); verde só quando a
 *  meta foi atingida. */
function Barra({ pct, verde = false }: { pct: number; verde?: boolean }) {
  const tema = useTema();
  return (
    <View
      style={{
        height: altura.barra,
        borderRadius: raio.capsula,
        backgroundColor: tema.superficie2,
        overflow: "hidden",
      }}
    >
      <BarraCresce
        testID="barra-progresso"
        pct={pct}
        style={{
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
  // Letra muito grande: o que está ao lado do nome passa para baixo dele (o nome não se corta).
  const letraGrande = useLetraGrande();
  const linhaAoLado = {
    flexDirection: letraGrande ? "column" : "row",
    alignItems: letraGrande ? "flex-start" : "center",
  } as const;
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
  // Uma folha de cada vez; a de contribuir fixa o fundo ao abrir.
  const [folhaFundo, setFolhaFundo] = useState(false);
  const [folhaContribuir, setFolhaContribuir] = useState<{ aberta: boolean; id: string | null }>({
    aberta: false,
    id: null,
  });
  // Uma contribuição por acabar desliga TODOS os «Contribuir» (um só pedido por toque).
  const contribuicaoEmCurso = useContribuicaoEmCurso();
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
        {
          flexDirection: letraGrande ? "column" : "row",
          justifyContent: "space-between",
          gap: letraGrande ? espaco.fino : espaco.bloco,
        },
        forte && {
          borderTopWidth: 1,
          borderTopColor: tema.separador,
          paddingTop: espaco.rotulo,
        },
      ]}
    >
      <Texto
        style={{
          color: forte ? tema.texto : tema.textoSuave,
          fontSize: letra.corpo,
          fontWeight: forte ? peso.forte : peso.normal,
        }}
      >
        {rotulo}
      </Texto>
      <TextoDinheiro
        montar={(f) => f(valor)}
        style={{
          color: cor,
          fontSize: letra.corpo,
          fontWeight: forte ? peso.forte : peso.normal,
          ...numeros,
        }}
      />
    </View>
  );

  return (
    <>
      {erroDados && <AvisoDados mensagem="Alguns dados não sincronizaram" />}
      <Kpis pagina="metas" kpis={kpis} />

      <View style={[estiloVidro(tema), { padding: espaco.margem, gap: espaco.bloco }]}>
        <View style={{ ...linhaAoLado, justifyContent: "space-between", gap: espaco.bloco }}>
          <Texto
            accessibilityRole="header"
            style={{
              ...(letraGrande ? {} : { flex: 1 }),
              color: tema.texto,
              fontSize: letra.cabecalho,
              fontWeight: peso.forte,
              textTransform: "capitalize",
            }}
          >
            {tituloDaMeta(mes)}
          </Texto>
          <View
            accessible
            accessibilityLabel={selo.texto}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: espaco.pequeno,
              backgroundColor: selo.ok ? tema.suaveVerde : tema.suaveVermelho,
              borderRadius: raio.capsula,
              paddingHorizontal: espaco.selo,
              paddingVertical: espaco.pequeno,
            }}
          >
            {selo.icone && (
              <View testID={`icone-${selo.icone}`}>
                {createElement(selo.icone === "atingido" ? Check : XCircle, {
                  size: icones.pequeno,
                  color: selo.ok ? tema.verde : tema.vermelho,
                })}
              </View>
            )}
            <Texto
              style={{
                color: selo.ok ? tema.verde : tema.vermelho,
                fontSize: letra.micro,
                fontWeight: peso.forte,
              }}
            >
              {selo.texto}
            </Texto>
          </View>
        </View>
        <View>
          <TextoDinheiro
            testID="saldo-meta"
            montar={(f) => f(meta.saldo)}
            style={{
              color: corSaldo,
              fontSize: letra.valorTexto,
              fontWeight: peso.forte,
              ...numeros,
            }}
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
        <View style={{ gap: espaco.rotulo }}>
          {linhaValor("Receitas", meta.receitas, tema.verde)}
          {linhaValor("Despesas", meta.despesas, tema.vermelho)}
          {linhaValor("Saldo", meta.saldo, corSaldo, true)}
        </View>
      </View>

      <View style={[estiloVidro(tema), { padding: espaco.margem, gap: espaco.medio }]}>
        <View style={{ ...linhaAoLado, gap: espaco.medio }}>
          <View style={letraGrande ? undefined : { flex: 1 }}>
            <TextoDinheiro
              accessibilityRole="header"
              montar={(f) => tituloDosFundos(totais, fundos.length, f)}
              style={{
                color: tema.texto,
                fontSize: letra.cabecalho,
                fontWeight: peso.medio,
                letterSpacing: -0.25,
              }}
            />
          </View>
          <Botao
            variante="secundario"
            tamanho="pequeno"
            soIcone
            accessibilityLabel={adaptarAoIdioma("Registar fundo")}
            aoTocar={() => setFolhaFundo(true)}
          >
            <Plus size={icones.medio} color={tema.texto} />
          </Botao>
        </View>
        {fundosErro && fundos.length > 0 && <AvisoDados />}
        {fundosErro && fundos.length === 0 ? (
          <AvisoDados />
        ) : !fundosCarregados ? (
          <EsqueletoRegiao rotulo="fundos">
            <EsqueletoLista linhas={2} />
          </EsqueletoRegiao>
        ) : fundos.length === 0 ? (
          <EstadoVazio Icone={Target} mensagem={TEXTO_SEM_FUNDOS} sub="Toque em + para registar." />
        ) : (
          fundos.map((f, i) => {
            const p = progressoDoFundo(f, hoje);
            return (
              <View
                key={f.id}
                testID="fundo"
                style={{
                  gap: espaco.medio,
                  paddingVertical: espaco.bloco,
                  borderTopWidth: i === 0 ? 0 : 1,
                  borderTopColor: tema.separador,
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: espaco.medio }}>
                  <Text
                    numberOfLines={letraGrande ? undefined : 1}
                    style={{
                      flexShrink: 1,
                      ...(letraGrande ? {} : { flex: 1 }),
                      color: tema.texto,
                      fontSize: letra.titulo,
                      fontWeight: peso.forte,
                    }}
                  >
                    {f.nome}
                  </Text>
                  <Botao
                    variante="perigo"
                    tamanho="pequeno"
                    soIcone
                    accessibilityLabel={adaptarAoIdioma("Apagar fundo")}
                    aoTocar={() => void excluirFundo(f.id, f.nome)}
                  >
                    <X size={icones.pequeno} color={tema.vermelho} />
                  </Botao>
                </View>
                <Barra pct={p.pct} />
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "baseline",
                    flexWrap: "wrap",
                    gap: espaco.fino,
                  }}
                >
                  <TextoDinheiro
                    montar={(fm) => fm(f.atual)}
                    style={{
                      color: tema.texto,
                      fontSize: letra.titulo,
                      fontWeight: peso.forte,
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
                      paddingVertical: espaco.fino,
                    }}
                  >
                    {`${p.pct}%`}
                  </Text>
                </View>
                {p.atingido ? (
                  <Texto
                    style={{ color: tema.verde, fontSize: letra.rotulo, fontWeight: peso.medio }}
                  >
                    Meta atingida!
                  </Texto>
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
                <Botao
                  variante="neutro"
                  tamanho="pequeno"
                  desativado={contribuicaoEmCurso}
                  aoTocar={() => setFolhaContribuir({ aberta: true, id: f.id })}
                >
                  Contribuir
                </Botao>
              </View>
            );
          })
        )}
      </View>

      <ResumoAnual meses={12} titulo="Últimos 12 meses" />

      <FolhaFundo aberta={folhaFundo} aoFechar={() => setFolhaFundo(false)} />
      <FolhaContribuir
        aberta={folhaContribuir.aberta}
        fundoId={folhaContribuir.id}
        aoFechar={() => setFolhaContribuir((c) => ({ ...c, aberta: false }))}
      />
    </>
  );
}
