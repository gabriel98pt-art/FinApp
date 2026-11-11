// Cartões (P5a, SÓ LEITURA): porte da lista «Cartões e contas» e da folha de cada conta de
// `pages/Cartoes.tsx`. Por mês: o que falta pagar de cada cartão de crédito (com o fecho e o
// vencimento) e o saldo de hoje de cada conta de débito. Os números vêm de `linhasDosCartoes`
// (só junta `calcularFatura`, `resumosDasContas` e `pagamentosDaFatura`, como a página).
// Sem Pagar, Ajustar, Reabrir, Remover nem Ajustar saldo: a escrita das faturas é a P5d, e o
// ecrã não grava nada. Por baixo da lista, as abas Transações e Parcelas (P5b, também só de
// leitura); as transferências são a P5e.
import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ChevronDown, ChevronUp, CreditCard, Landmark } from "lucide-react-native";
import { useCartoesVistaStore } from "@partilhado/stores/cartoesVistaStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import type { Currency } from "@partilhado/types";
import type { DadosContas } from "@partilhado/utils/cartoes-e-parcelas/contas";
import { cicloDaFatura, montarDadosFatura } from "@partilhado/utils/cartoes-e-parcelas/fatura";
import { nomeAtualDoMetodo } from "@partilhado/utils/cartoes-e-parcelas/instituicoes";
import {
  linhasDosCartoes,
  type LinhaCartao,
} from "@partilhado/utils/cartoes-e-parcelas/quadroCartoes";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { hojeIso, rotuloMes, somarMeses } from "@partilhado/utils/lancamentos/calculos";
import AvisoDados from "../componentes/AvisoDados";
import { estiloVidro, numeros } from "../componentes/base";
import Botao from "../componentes/Botao";
import BottomSheet from "../componentes/BottomSheet";
import EstadoVazio from "../componentes/EstadoVazio";
import { VALOR_DISCRETO } from "../componentes/KpiCard";
import Pagina from "../componentes/Pagina";
import { alvo, altura, espaco, letra, peso, raio, useTema, type Tema } from "../tema";
import Segmentado from "../componentes/Segmentado";
import CabecalhoSecao from "./CabecalhoSecao";
import SecaoParcelas from "./SecaoParcelas";
import SecaoTransacoes from "./SecaoTransacoes";

type Aba = "transacoes" | "parcelas";
const ABAS = [
  { valor: "transacoes", rotulo: "Transações" },
  { valor: "parcelas", rotulo: "Parcelas" },
] as const;

/** «dd/mm» de uma data ISO. Um pagamento do formato antigo pode vir sem data: fica vazio (a web
 *  desenha só «/» nesse caso; aqui não se desenha lixo). */
const ddmm = (iso: string) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : "");

/** «dd/mm · de onde saiu», sem separadores a mais quando falta uma das partes. */
const textoDoPagamento = (data: string, de: string) => [ddmm(data), de].filter(Boolean).join(" · ");

/** O selo Pago, Parcial ou A pagar (verde só no pago; amarelo nos outros, como as fixas). */
function Selo({ texto, pago, tema }: { texto: string; pago: boolean; tema: Tema }) {
  return (
    <View
      accessible
      accessibilityLabel={`Estado da fatura: ${texto}`}
      style={{
        paddingHorizontal: espaco.selo,
        paddingVertical: espaco.pequeno,
        borderRadius: raio.capsula,
        backgroundColor: pago ? tema.suaveVerde : tema.suaveAmarelo,
      }}
    >
      <Text
        style={{
          fontSize: letra.micro,
          fontWeight: peso.forte,
          color: pago ? tema.verde : tema.amarelo,
        }}
      >
        {texto}
      </Text>
    </View>
  );
}

function LinhaDaLista({
  linha,
  moeda,
  discreto,
  primeira,
  aoAbrir,
}: {
  linha: LinhaCartao;
  moeda: Currency;
  discreto: boolean;
  primeira: boolean;
  aoAbrir: () => void;
}) {
  const tema = useTema();
  const credito = linha.tipo === "credit";
  const sub = credito
    ? `Fatura${linha.diaFecho ? ` · fecha dia ${linha.diaFecho}` : ""}${linha.diaVencimento ? ` · vence dia ${linha.diaVencimento}` : ""}`
    : "Saldo de hoje";
  const valor = discreto ? VALOR_DISCRETO : formatMoney(linha.valor, moeda);
  const estado = linha.estado === "Pago" ? "pago" : "a pagar";
  const Icone = credito ? CreditCard : Landmark;
  return (
    <Pressable
      onPress={aoAbrir}
      accessibilityRole="button"
      accessibilityLabel={`${linha.nome}, ${sub}, ${discreto ? "valor oculto" : valor}${credito ? `, ${estado}` : ""}`}
      style={{
        minHeight: altura.linhaLista,
        flexDirection: "row",
        alignItems: "center",
        gap: espaco.bloco,
        borderTopWidth: primeira ? 0 : 1,
        borderTopColor: tema.separador,
      }}
    >
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{
          width: 34,
          height: 34,
          borderRadius: raio.pequeno,
          backgroundColor: tema.superficie2,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Icone size={16} color={tema.textoSuave} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text
          numberOfLines={1}
          style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.medio }}
        >
          {linha.nome}
        </Text>
        <Text numberOfLines={1} style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
          {sub}
        </Text>
      </View>
      <View style={{ alignItems: "flex-end", gap: 2 }}>
        <Text
          numberOfLines={1}
          style={{
            // O vermelho é só do saldo negativo de uma conta de débito.
            color: !credito && linha.saldoAtual < 0 ? tema.vermelho : tema.texto,
            fontSize: letra.titulo,
            fontWeight: peso.medio,
            ...numeros,
          }}
        >
          {valor}
        </Text>
        {credito && <Text style={{ color: tema.textoSuave, fontSize: letra.micro }}>{estado}</Text>}
      </View>
    </Pressable>
  );
}

export default function EcraCartoes({ recuo = 0 }: { recuo?: number }) {
  const tema = useTema();
  const cfg = useCfgStore((s) => s.cfg);
  const cfgCarregada = useCfgStore((s) => s.carregado);
  const moeda = cfg.currency;
  const discreto = cfg.modoDiscreto;
  const despesas = useDespesasStore((s) => s.itens);
  const despesasFixas = useDespesasFixasStore((s) => s.itens);
  const transferencias = useTransferenciasStore((s) => s.itens);
  const receitas = useReceitasStore((s) => s.itens);
  const parcelas = useParcelasStore((s) => s.itens);
  const veiculo = useVeiculoStore((s) => s.dados);
  // As faturas e o saldo saem destes seis domínios: se um não sincroniza, os números podem estar
  // curtos e o aviso diz-o (em vez de os deixar passar por certos).
  const erroValores = [
    useDespesasStore((s) => s.erro),
    useDespesasFixasStore((s) => s.erro),
    useParcelasStore((s) => s.erro),
    useVeiculoStore((s) => s.erro),
    useReceitasStore((s) => s.erro),
    useTransferenciasStore((s) => s.erro),
  ].some(Boolean);
  const mes = useMesVisivelStore((s) => s.mes);
  const hoje = hojeIso();
  const escondidas = useCartoesVistaStore((s) => s.contasEscondidas);
  const alternarContas = useCartoesVistaStore((s) => s.alternarContas);

  // A conta aberta guarda-se à parte do estado da folha: ao fechar, o conteúdo fica até ela sair.
  const [contaAberta, setContaAberta] = useState<string | null>(null);
  const [folhaAberta, setFolhaAberta] = useState(false);
  const [aba, setAba] = useState<Aba>("transacoes");

  const linhas = useMemo(() => {
    const dados = montarDadosFatura({
      despesas,
      despesasFixas,
      transferencias,
      parcelas,
      veiculo,
      receitas,
    });
    const dadosContas: DadosContas = {
      receitas,
      despesasCorrentes: despesas,
      despesasFixas,
      despesasFixasVeiculo: veiculo.despesasFixas,
      transferencias,
      cargas: veiculo.cargas,
      despesasVeiculo: veiculo.despesas,
      parcelas,
    };
    return linhasDosCartoes({ cfg, dados, dadosContas, mes, hoje });
  }, [cfg, despesas, despesasFixas, transferencias, receitas, parcelas, veiculo, mes, hoje]);

  const aberta = linhas.find((l) => l.id === contaAberta) ?? null;
  const dinheiro = (c: number) => (discreto ? VALOR_DISCRETO : formatMoney(c, moeda));

  const linhaDetalhe = (rotulo: string, valor: string, primeira = false) => (
    <View
      key={rotulo}
      accessible
      accessibilityLabel={`${rotulo}: ${valor === VALOR_DISCRETO ? "valor oculto" : valor}`}
      style={{
        minHeight: alvo,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: espaco.bloco,
        borderTopWidth: primeira ? 0 : 1,
        borderTopColor: tema.separador,
      }}
    >
      <Text style={{ flex: 1, color: tema.textoSuave, fontSize: letra.corpo }}>{rotulo}</Text>
      <Text
        style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.medio, ...numeros }}
      >
        {valor}
      </Text>
    </View>
  );

  const fatura = aberta?.fatura ?? null;
  const paga = aberta?.estado === "Pago";

  return (
    <Pagina titulo="Cartões" style={{ paddingBottom: recuo }}>
      {erroValores && (
        <AvisoDados mensagem="Alguns valores não sincronizaram. Os dados podem estar desatualizados." />
      )}

      {cfgCarregada && cfg.contasCartoes.length === 0 ? (
        <EstadoVazio
          Icone={CreditCard}
          mensagem="Nenhuma conta ou cartão"
          sub="Crie a primeira em Definições → Contas e cartões."
        />
      ) : (
        <>
          <View style={{ gap: espaco.bloco }}>
            <CabecalhoSecao
              titulo={`Cartões e contas${escondidas ? ` · ${linhas.length} escondidos` : ""}`}
            >
              <Botao variante="neutro" tamanho="pequeno" aoTocar={alternarContas}>
                <Text style={{ color: tema.texto, fontSize: letra.corpo, fontWeight: peso.medio }}>
                  {escondidas ? "Mostrar" : "Esconder"}
                </Text>
                {escondidas ? (
                  <ChevronDown size={15} color={tema.texto} />
                ) : (
                  <ChevronUp size={15} color={tema.texto} />
                )}
              </Botao>
            </CabecalhoSecao>
            {!escondidas && (
              <View
                style={[estiloVidro(tema), { paddingHorizontal: espaco.lista, paddingVertical: 2 }]}
              >
                {linhas.map((l, i) => (
                  <LinhaDaLista
                    key={l.id}
                    linha={l}
                    moeda={moeda}
                    discreto={discreto}
                    primeira={i === 0}
                    aoAbrir={() => {
                      setContaAberta(l.id);
                      setFolhaAberta(true);
                    }}
                  />
                ))}
              </View>
            )}
          </View>
          <Segmentado rotulo="Transações e parcelas" opcoes={ABAS} valor={aba} aoMudar={setAba} />
          {aba === "transacoes" ? (
            <SecaoTransacoes aoVerParcelas={() => setAba("parcelas")} />
          ) : (
            <SecaoParcelas />
          )}
        </>
      )}

      <BottomSheet
        aberta={folhaAberta}
        aoFechar={() => setFolhaAberta(false)}
        titulo={aberta ? aberta.nome : ""}
        // A lista de pagamentos pode crescer: o crédito rola. O débito cabe sempre.
        tamanho={aberta?.tipo === "credit" ? "grande" : "conteudo"}
      >
        {aberta && (
          <View style={{ gap: espaco.bloco, paddingBottom: espaco.secao }}>
            <View>
              {linhaDetalhe("Tipo", aberta.tipo === "credit" ? "Crédito" : "Débito", true)}
              {/* A fatura do mês cobra o ciclo JÁ FECHADO do mês anterior; o que se gasta agora é
                  a fatura do mês seguinte, na linha de baixo. */}
              {linhaDetalhe(
                aberta.tipo === "credit" ? `Fatura de ${rotuloMes(mes)}` : "Saldo atual",
                dinheiro(aberta.tipo === "credit" ? (fatura?.devido ?? 0) : aberta.saldoAtual),
              )}
              {aberta.tipo === "credit" &&
                linhaDetalhe(
                  `Fatura de ${rotuloMes(somarMeses(mes, 1))}${aberta.seguinteEmFormacao ? " (em formação)" : ""}`,
                  dinheiro(aberta.faturaSeguinte?.devido ?? 0),
                )}
              {linhaDetalhe(`Despesas em ${rotuloMes(mes)}`, String(aberta.despesasMes))}
              {linhaDetalhe(`Receitas em ${rotuloMes(mes)}`, String(aberta.receitasMes))}
            </View>

            {fatura && (
              <View
                style={{
                  gap: espaco.bloco,
                  padding: espaco.bloco,
                  borderRadius: raio.cartao,
                  backgroundColor: tema.superficie2,
                }}
              >
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    gap: espaco.medio,
                  }}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
                      {`Compras de ${rotuloMes(cicloDaFatura(fatura.mes))}`}
                    </Text>
                    {fatura.overrideManual !== null && (
                      <Text style={{ color: tema.amarelo, fontSize: letra.rotulo }}>
                        valor manual
                      </Text>
                    )}
                  </View>
                  {aberta.estado && <Selo texto={aberta.estado} pago={paga} tema={tema} />}
                </View>

                <View style={{ flexDirection: "row", gap: espaco.medio }}>
                  {(
                    [
                      ["Total", fatura.devido, tema.texto],
                      ["Pago", fatura.pago, tema.verde],
                      [
                        "Falta pagar",
                        fatura.restante,
                        fatura.restante > 0 ? tema.amarelo : tema.verde,
                      ],
                    ] as const
                  ).map(([rotulo, valor, cor]) => (
                    <View
                      key={rotulo}
                      accessible
                      accessibilityLabel={`${rotulo}: ${discreto ? "valor oculto" : dinheiro(valor)}`}
                      style={{ flex: 1, gap: 2 }}
                    >
                      <Text
                        style={{
                          color: tema.textoSuave,
                          fontSize: letra.rotulo,
                          fontWeight: peso.medio,
                        }}
                      >
                        {rotulo}
                      </Text>
                      <Text
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        style={{
                          color: cor,
                          fontSize: letra.titulo,
                          fontWeight: peso.extra,
                          ...numeros,
                        }}
                      >
                        {dinheiro(valor)}
                      </Text>
                    </View>
                  ))}
                </View>

                {fatura.pago > 0 && (
                  <View style={{ gap: espaco.pequeno }}>
                    {aberta.pagamentos.map((p) => (
                      <View
                        key={p.id}
                        accessible
                        accessibilityLabel={[
                          ddmm(p.data),
                          p.de ? nomeAtualDoMetodo(cfg, p.de) : "",
                          discreto ? "valor oculto" : dinheiro(p.valor),
                        ]
                          .filter(Boolean)
                          .join(", ")}
                        style={{
                          minHeight: altura.linhaCompacta,
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: espaco.bloco,
                        }}
                      >
                        <Text
                          numberOfLines={1}
                          style={{ flex: 1, color: tema.textoSuave, fontSize: letra.corpo }}
                        >
                          {textoDoPagamento(p.data, p.de ? nomeAtualDoMetodo(cfg, p.de) : "")}
                        </Text>
                        <Text style={{ color: tema.texto, fontSize: letra.corpo, ...numeros }}>
                          {dinheiro(p.valor)}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}
          </View>
        )}
      </BottomSheet>
    </Pagina>
  );
}
