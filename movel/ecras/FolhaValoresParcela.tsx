// «Valores por mês» (P5c): porte de `pages/FolhaValoresParcela.tsx`. Serviços como a Klarna às vezes
// cobram parcelas DESIGUAIS e a divisão automática do total nunca acerta nesses casos. Aqui acerta-se
// o valor de cada mês, um de cada vez: mês em aberto, o pagamento lê o valor acertado; mês já pago,
// o lançamento dele corrige-se no mesmo pacote; pago sem lançamento (débito direto, cobrado na
// fatura) só muda o cálculo da parcela. A soma dos meses que não bate com o total é só um AVISO: a
// Klarna pode cobrar um total um pouco diferente, e cada mês grava-se sozinho. A parcela vem sempre
// fresca da conta, por isso o valor guardado aparece logo.
import { useState } from "react";
import { Keyboard, Pressable, Text, View } from "react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useDespesasStore } from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import type { Cents, Id, YearMonth } from "@partilhado/types";
import {
  podeGuardarValor,
  quadroDeValores,
  type AvisoMesPago,
} from "@partilhado/utils/cartoes-e-parcelas/quadroValoresParcela";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { hojeIso, rotuloMes } from "@partilhado/utils/lancamentos/calculos";
import { estiloVidro, numeros } from "../componentes/base";
import Botao from "../componentes/Botao";
import CampoMoeda from "../componentes/CampoMoeda";
import { VALOR_DISCRETO } from "../componentes/KpiCard";
import LinhaDetalhe from "../componentes/LinhaDetalhe";
import PainelFlutuante from "../componentes/PainelFlutuante";
import { MSG_SEM_SESSAO } from "../registo/registarLancamento";
import {
  definirValor,
  MSG_PARCELA_JA_NAO_EXISTE,
  usarValorAutomatico,
} from "../registo/registarParcelas";
import { alvo, espaco, letra, peso, raio, useTema } from "../tema";
import Texto from "../componentes/Texto";
import { useAlturaDoCampo } from "../componentes/useLetraGrande";

const NOTA_DO_MES_PAGO: Record<AvisoMesPago, string> = {
  espelho: "Já pago. Ajustar aqui também corrige o lançamento em Despesas.",
  debitoDireto:
    "Já pago via débito direto. Ajustar aqui só muda o cálculo da parcela, não a fatura do cartão.",
  semEspelho:
    "Já pago, sem lançamento ligado em Despesas. Ajustar aqui só muda o cálculo da parcela.",
};

export default function FolhaValoresParcela({
  aberta,
  parcelaId,
  aoVoltar,
  aoFechar,
  aoFicarFechada,
}: {
  aberta: boolean;
  parcelaId: Id | null;
  aoVoltar?: () => void;
  aoFechar: () => void;
  aoFicarFechada?: () => void;
}) {
  const tema = useTema();
  const alturaDoCampo = useAlturaDoCampo();
  const uid = useAuthStore((s) => s.sessao?.uid);
  const cfg = useCfgStore((s) => s.cfg);
  const moeda = cfg.currency;
  const discreto = cfg.modoDiscreto;
  const mesRef = useMesVisivelStore((s) => s.mes);
  const parcelas = useParcelasStore((s) => s.itens);
  const despesas = useDespesasStore((s) => s.itens);
  // Rascunho por mês: só existe enquanto se escreve. Sem entrada, o campo mostra o que vale hoje.
  const [rascunho, setRascunho] = useState<Partial<Record<YearMonth, Cents | null>>>({});
  const [ocupado, setOcupado] = useState<YearMonth | null>(null);
  const [abertaAntes, setAbertaAntes] = useState(false);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    if (aberta) {
      setRascunho({});
      setOcupado(null);
    }
  }

  const p = parcelas.find((x) => x.id === parcelaId);
  const quadro = p ? quadroDeValores(p, despesas, mesRef, hojeIso()) : null;
  const dinheiro = (c: Cents) => (discreto ? VALOR_DISCRETO : formatMoney(c, moeda));

  function esquecerRascunho(mes: YearMonth) {
    setRascunho((r) => Object.fromEntries(Object.entries(r).filter(([m]) => m !== mes)));
  }

  /** Corre uma gravação de UM mês: sem sessão ou sem parcela diz-se; um segundo toque no mesmo mês
   *  enquanto grava é ignorado. A parcela, os lançamentos e a moeda são os da conta NESTE instante
   *  (não os do último desenho): o lançamento que se corrige tem de ser o que existe agora. */
  async function gravarMes(
    mes: YearMonth,
    escrever: (
      u: string,
      atual: NonNullable<typeof p>,
      despesasAgora: typeof despesas,
      moedaAgora: typeof moeda,
    ) => ReturnType<typeof definirValor>,
  ) {
    if (ocupado !== null) return;
    if (!uid) {
      mostrarToast(MSG_SEM_SESSAO);
      return;
    }
    const atual = useParcelasStore.getState().itens.find((x) => x.id === parcelaId);
    if (!atual) {
      mostrarToast(MSG_PARCELA_JA_NAO_EXISTE);
      return;
    }
    setOcupado(mes);
    const r = await escrever(
      uid,
      atual,
      useDespesasStore.getState().itens,
      useCfgStore.getState().cfg.currency,
    );
    setOcupado(null);
    if (r.estado === "invalido" || r.estado === "recusado") mostrarToast(r.erro);
    else {
      if (r.estado === "guardado") mostrarToast(MSG_PENDENTE);
      esquecerRascunho(mes);
    }
  }

  return (
    <PainelFlutuante
      aberta={aberta}
      aoVoltar={aoVoltar}
      aoFechar={aoFechar}
      aoFicarFechada={aoFicarFechada}
      titulo={p ? `Valores por mês · ${p.descricao}` : "Valores por mês"}
      tamanho="grande"
    >
      {p && quadro ? (
        // O teclado numérico não tem tecla de concluir: um toque no espaço livre fecha-o.
        <Pressable
          accessible={false}
          onPress={Keyboard.dismiss}
          style={{ gap: espaco.bloco, paddingBottom: espaco.margem }}
        >
          <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
            Quando o serviço cobra parcelas diferentes umas das outras, ajuste aqui o valor de cada
            mês antes de o pagar: a despesa sai com o valor certo.
          </Texto>

          <View style={{ gap: espaco.medio }}>
            {quadro.meses.map((m) => {
              const rotulo = rotuloMes(m.mes);
              const emEdicao = m.mes in rascunho ? (rascunho[m.mes] ?? null) : m.atual;
              const podeSalvar = podeGuardarValor(emEdicao, m.atual) && ocupado === null;
              return (
                <View
                  key={m.mes}
                  style={{
                    gap: espaco.rotulo,
                    backgroundColor: tema.superficie2,
                    borderRadius: raio.pequeno,
                    paddingHorizontal: espaco.bloco,
                    paddingVertical: espaco.medio,
                  }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: espaco.medio,
                    }}
                  >
                    <Text
                      style={{
                        color: tema.texto,
                        fontSize: letra.corpo,
                        fontWeight: peso.forte,
                        textTransform: "capitalize",
                      }}
                    >
                      {rotulo}
                    </Text>
                    {m.ajustado && (
                      <View
                        style={{
                          paddingHorizontal: espaco.selo,
                          paddingVertical: espaco.fino,
                          borderRadius: raio.capsula,
                          backgroundColor: tema.suaveAmarelo,
                        }}
                      >
                        <Texto
                          style={{
                            color: tema.amarelo,
                            fontSize: letra.micro,
                            fontWeight: peso.forte,
                          }}
                        >
                          ajustado
                        </Texto>
                      </View>
                    )}
                  </View>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: espaco.medio }}>
                    <View
                      style={{
                        flex: 1,
                        minHeight: alvo,
                        justifyContent: "center",
                        paddingHorizontal: espaco.bloco,
                        borderWidth: 1,
                        borderRadius: raio.pequeno,
                        borderColor: tema.contorno,
                        backgroundColor: tema.superficie,
                      }}
                    >
                      <CampoMoeda
                        valor={emEdicao}
                        aoMudar={(v) => setRascunho((r) => ({ ...r, [m.mes]: v }))}
                        accessibilityLabel={`Valor de ${rotulo}`}
                        disabled={ocupado !== null}
                        zeroVisivel
                        estilo={{ fontSize: letra.titulo, ...numeros, ...alturaDoCampo }}
                      />
                    </View>
                    <Botao
                      variante="fantasma"
                      tamanho="pequeno"
                      desativado={!podeSalvar}
                      accessibilityLabel={`Guardar ${rotulo}`}
                      aoTocar={() => {
                        if (emEdicao === null) return;
                        void gravarMes(m.mes, (u, atual, d, mo) =>
                          definirValor(u, atual, m.mes, emEdicao, d, mo),
                        );
                      }}
                    >
                      Guardar
                    </Botao>
                  </View>
                  {m.aviso !== null && (
                    <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
                      {NOTA_DO_MES_PAGO[m.aviso]}
                    </Texto>
                  )}
                  {m.ajustado && (
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: espaco.medio,
                      }}
                    >
                      <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
                        {`Automático: ${dinheiro(m.automatico)}`}
                      </Texto>
                      <Botao
                        variante="fantasma"
                        tamanho="pequeno"
                        desativado={ocupado !== null}
                        accessibilityLabel={`Usar valor automático em ${rotulo}`}
                        aoTocar={() =>
                          void gravarMes(m.mes, (u, atual, d) =>
                            usarValorAutomatico(u, atual, m.mes, d),
                          )
                        }
                      >
                        Usar valor automático
                      </Botao>
                    </View>
                  )}
                </View>
              );
            })}
          </View>

          <View
            style={[
              estiloVidro(tema),
              { paddingHorizontal: espaco.margem, paddingVertical: espaco.fino },
            ]}
          >
            <LinhaDetalhe rotulo="Total da compra" valor={dinheiro(quadro.total)} primeira />
            <LinhaDetalhe rotulo="Soma dos meses" valor={dinheiro(quadro.soma)} />
          </View>
          {quadro.diferenca !== 0 && (
            <Texto style={{ color: tema.amarelo, fontSize: letra.rotulo }}>
              {`A soma dos meses está ${dinheiro(Math.abs(quadro.diferenca))} ${quadro.diferenca > 0 ? "acima" : "abaixo"} do total da compra. Confira se algum valor foi digitado errado.`}
            </Texto>
          )}
        </Pressable>
      ) : null}
    </PainelFlutuante>
  );
}
