// Aba Orçamento (P7b leitura, P7c escrita): porte da aba da web (`pages/Planejamento.tsx` e
// `components/OrcamentoCard.tsx`). O previsto do mês contra os ganhos, os quatro cartões do plano do mês, o aviso de quando os tetos
// passam do total e o gasto contra o teto de cada categoria. Os números vêm de `statusOrcamentoMes`
// e os textos de `textosPlaneamento` (nada de cálculo novo aqui). Desde a P7c: o KPI «Total dos
// tetos» abre a folha do total, o «+» ao lado do título abre a de definir um teto e tocar numa
// linha abre a de editar (como a web). Quem grava são as folhas (`FolhaTeto`, `FolhaTotal`).
import { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { Plus } from "lucide-react-native";
import { useCaixa } from "@partilhado/hooks/useCaixa";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { corDaCategoriaVisual } from "@partilhado/utils/interface/categoriaVisual";
import { useDespesasStore, useReceitasStore } from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import {
  hojeIso,
  mesAtual,
  receitasNosTotais,
  totalDoMes,
} from "@partilhado/utils/lancamentos/calculos";
import { totalPrevistoDoMes } from "@partilhado/utils/lancamentos/resumoMensal";
import { statusOrcamentoMes } from "@partilhado/utils/planeamento/orcamento";
import {
  TEXTO_SEM_TETOS,
  avisoDoTotal,
  kpisDoOrcamento,
  leituraDaLinhaOrcamento,
  linhaDoOrcamento,
  resumoDoOrcamento,
} from "@partilhado/utils/planeamento/textosPlaneamento";
import AvisoDados from "../../componentes/AvisoDados";
import { numeros } from "../../componentes/base";
import BarraCresce from "../../componentes/BarraCresce";
import Botao from "../../componentes/Botao";
import CategoriaBolha from "../../componentes/CategoriaBolha";
import QuadroResumo, { Kpis, NotaDoQuadro } from "../../componentes/QuadroResumo";
import { useLetraGrande } from "../../componentes/useLetraGrande";
import { excluirTeto } from "../../registo/acoesOrcamento";
import { entrelinha, espaco, letra, raio, useTema, peso, icones, altura } from "../../tema";
import CartaoAnalise from "../analise/CartaoAnalise";
import { formatadoresDaAnalise } from "../analise/formatadores";
import FolhaTeto from "./FolhaTeto";
import FolhaTotal from "./FolhaTotal";
import TextoDinheiro from "./TextoDinheiro";
import Toque from "../../componentes/Toque";
import Texto from "../../componentes/Texto";
import { adaptarAoIdioma } from "../../idioma/idioma";

export default function SecaoOrcamento() {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  const cfg = useCfgStore((s) => s.cfg);
  const moeda = cfg.currency;
  const despesas = useDespesasStore((s) => s.itens);
  const receitas = useReceitasStore((s) => s.itens);
  const caixa = useCaixa();
  const mes = useMesVisivelStore((s) => s.mes);
  // Um total incompleto lê-se como um total certo: avisa quando um dos dois domínios não sincronizou.
  const erroDados = [useDespesasStore((s) => s.erro), useParcelasStore((s) => s.erro)].some(
    Boolean,
  );

  const mesReal = mesAtual();
  const hoje = hojeIso();
  const status = useMemo(
    () =>
      statusOrcamentoMes(despesas, caixa.parcelas ?? [], cfg.orcamentos, mes, mesReal, hoje, caixa),
    [despesas, caixa, cfg.orcamentos, mes, mesReal, hoje],
  );
  // Tudo o que o mês já pagou e ainda vai pagar, com ou sem teto na categoria.
  const previsto = useMemo(
    () => totalPrevistoDoMes(caixa, mes, mesReal, hoje),
    [caixa, mes, mesReal, hoje],
  );
  const ganhos = totalDoMes(receitasNosTotais(receitas), mes);
  const base = resumoDoOrcamento(status, cfg.orcamentoTotalMensal, mes);
  // Os KPIs medem o previsto do mês inteiro, não só o das categorias com teto.
  const resumo = {
    ...base,
    gastoTotal: previsto,
    restam: base.definido ? base.total - previsto : 0,
    pctUsado: base.definido ? Math.round((previsto / base.total) * 100) : 0,
  };
  // O primeiro KPI abre a folha do total, com «Definir» ou com o valor (como a web).
  const kpis = kpisDoOrcamento(resumo, (c) => formatMoney(c, moeda)).map((k) =>
    k.chave === "Total" ? { ...k, aoClicar: () => setFolhaTotal(true) } : k,
  );
  const { exato, lidoExato } = formatadoresDaAnalise(moeda, cfg.modoDiscreto);
  // Uma folha de cada vez; a do teto fixa a categoria ao abrir (`null` define um teto novo).
  const [folhaTeto, setFolhaTeto] = useState<{ aberta: boolean; categoria: string | null }>({
    aberta: false,
    categoria: null,
  });
  const [folhaTotal, setFolhaTotal] = useState(false);

  return (
    <>
      {erroDados && <AvisoDados mensagem="Alguns dados não sincronizaram" />}
      <QuadroResumo rotulo="Quanto da minha renda deste mês já está comprometida?">
        {(
          [
            ["Total previsto", previsto],
            ["Ganhos do mês", ganhos],
          ] as const
        ).map(([rotulo, valor]) => (
          <View
            key={rotulo}
            accessible
            accessibilityLabel={`${adaptarAoIdioma(rotulo)}, ${lidoExato(valor)}`}
            style={{
              flexDirection: letraGrande ? "column" : "row",
              justifyContent: "space-between",
              gap: espaco.pequeno,
              marginTop: espaco.medio,
            }}
          >
            <Texto style={{ color: tema.texto, fontSize: letra.corpo }}>{rotulo}</Texto>
            <Text
              style={{
                color: tema.texto,
                fontSize: letra.corpo,
                fontWeight: peso.forte,
                ...numeros,
              }}
            >
              {exato(valor)}
            </Text>
          </View>
        ))}
        {mes > mesReal && (
          <NotaDoQuadro>Os ganhos deste mês ainda podem estar incompletos.</NotaDoQuadro>
        )}
      </QuadroResumo>

      <View>
        {resumo.definido ? (
          <Kpis recolher pagina="planejamento" kpis={kpis} />
        ) : (
          // Sem total não há números a mostrar: um convite curto em vez de «Definir» e três traços.
          <QuadroResumo rotulo="Total dos tetos">
            <NotaDoQuadro>Quanto pretende gastar por mês</NotaDoQuadro>
            <View style={{ marginTop: espaco.bloco, alignItems: "flex-start" }}>
              <Botao variante="secundario" aoTocar={() => setFolhaTotal(true)}>
                Definir total
              </Botao>
            </View>
          </QuadroResumo>
        )}
        {/* Só quando há conflito: os tetos das categorias somam mais do que o total definido. */}
        {avisoDoTotal(resumo, exato) !== null && (
          <TextoDinheiro
            accessibilityRole="alert"
            montar={(f) => avisoDoTotal(resumo, f) ?? ""}
            style={{
              marginTop: espaco.medio,
              color: tema.vermelho,
              fontSize: letra.rotulo,
              fontWeight: peso.medio,
            }}
          />
        )}
      </View>

      <CartaoAnalise
        titulo="Orçamento por categoria"
        acao={
          // Só o «+», ao lado do título que já diz do que se trata.
          <Botao
            variante="secundario"
            tamanho="pequeno"
            soIcone
            accessibilityLabel={adaptarAoIdioma("Definir teto")}
            aoTocar={() => setFolhaTeto({ aberta: true, categoria: null })}
          >
            <Plus size={icones.medio} color={tema.texto} />
          </Botao>
        }
      >
        {status.length === 0 ? (
          <Texto
            style={{
              color: tema.textoSuave,
              fontSize: letra.corpo,
              lineHeight: entrelinha.corpo,
              paddingVertical: espaco.medio,
            }}
          >
            {TEXTO_SEM_TETOS}
          </Texto>
        ) : (
          <View style={{ marginTop: espaco.pequeno }}>
            {status.map((s) => {
              const linha = linhaDoOrcamento(s);
              const selo =
                linha.selo === "Estourou"
                  ? { fundo: tema.suaveVermelho, cor: tema.vermelho }
                  : { fundo: tema.suaveAmarelo, cor: tema.amarelo };
              return (
                <Toque
                  resposta="fundo"
                  key={s.categoria}
                  testID="linha-orcamento"
                  accessibilityRole="button"
                  accessibilityLabel={leituraDaLinhaOrcamento(s.categoria, s, lidoExato)}
                  onPress={() => setFolhaTeto({ aberta: true, categoria: s.categoria })}
                  style={{ gap: espaco.medio, paddingVertical: espaco.bloco }}
                >
                  {/* Com letra muito grande o gasto e o teto passam para baixo do nome: ao lado, o
                      nome ficava sem largura e a bolha tapava o valor. */}
                  <View
                    style={{
                      flexDirection: letraGrande ? "column" : "row",
                      alignItems: letraGrande ? "flex-start" : "center",
                      gap: letraGrande ? espaco.pequeno : espaco.bloco,
                    }}
                  >
                    <View
                      style={{
                        ...(letraGrande ? {} : { flex: 1 }),
                        flexDirection: "row",
                        alignItems: "center",
                        gap: espaco.bloco,
                      }}
                    >
                      <CategoriaBolha categoria={s.categoria} tamanho={24} />
                      <Text
                        numberOfLines={letraGrande ? undefined : 1}
                        style={{
                          flexShrink: 1,
                          color: tema.texto,
                          fontSize: letra.corpo,
                          fontWeight: peso.medio,
                        }}
                      >
                        {s.categoria}
                      </Text>
                    </View>
                    <View style={{ alignItems: letraGrande ? "flex-start" : "flex-end" }}>
                      <Texto style={{ color: tema.textoSuave, fontSize: letra.micro }}>
                        Previsto para o mês
                      </Texto>
                      <Text
                        style={{
                          color: tema.texto,
                          fontSize: letra.corpo,
                          fontWeight: peso.forte,
                          ...numeros,
                        }}
                      >
                        {exato(s.gasto)}
                        <Text style={{ color: tema.textoSuave, fontWeight: peso.leve }}>
                          {` / ${exato(s.teto)}`}
                        </Text>
                      </Text>
                    </View>
                  </View>
                  <View
                    style={{
                      height: altura.barra,
                      borderRadius: raio.capsula,
                      backgroundColor: tema.superficie2,
                      overflow: "hidden",
                    }}
                  >
                    <BarraCresce
                      testID="barra-orcamento"
                      pct={linha.larguraBarra}
                      style={{
                        height: "100%",
                        borderRadius: raio.capsula,
                        // Vermelho só quando estourou; senão a cor da categoria.
                        backgroundColor: linha.estourou
                          ? tema.vermelho
                          : corDaCategoriaVisual(cfg, s.categoria),
                      }}
                    />
                  </View>
                  {/* A % só aparece ao lado de um selo; sem ele a barra já diz o mesmo. */}
                  {linha.selo && (
                    <View
                      style={{
                        flexDirection: letraGrande ? "column" : "row",
                        alignItems: letraGrande ? "flex-start" : "center",
                        justifyContent: "space-between",
                        gap: espaco.medio,
                      }}
                    >
                      <Text style={{ color: tema.textoSuave, fontSize: letra.rotulo, ...numeros }}>
                        {linha.pct}
                      </Text>
                      <View
                        style={{
                          backgroundColor: selo.fundo,
                          borderRadius: raio.capsula,
                          paddingHorizontal: espaco.selo,
                          paddingVertical: espaco.pequeno,
                        }}
                      >
                        <Texto
                          style={{ color: selo.cor, fontSize: letra.micro, fontWeight: peso.forte }}
                        >
                          {linha.selo}
                        </Texto>
                      </View>
                    </View>
                  )}
                </Toque>
              );
            })}
          </View>
        )}
      </CartaoAnalise>

      <FolhaTeto
        aberta={folhaTeto.aberta}
        categoriaFixa={folhaTeto.categoria}
        aoFechar={() => setFolhaTeto((f) => ({ ...f, aberta: false }))}
        aoPedirApagar={(categoria) => void excluirTeto(categoria)}
      />
      <FolhaTotal aberta={folhaTotal} aoFechar={() => setFolhaTotal(false)} />
    </>
  );
}
