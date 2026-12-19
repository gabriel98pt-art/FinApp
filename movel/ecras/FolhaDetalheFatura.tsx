// O detalhe de uma linha de fatura do Extrato: o estado, o total por categoria e as compras que ela
// cobra. Num pagamento já feito, corrige-se a data ou o valor; num automático, «Não foi debitado».
import { useState } from "react";
import { View } from "react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import type { Cents, IsoDate } from "@partilhado/types";
import { calcularFatura, pagamentosDaFatura } from "@partilhado/utils/cartoes-e-parcelas/fatura";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { rotuloMes } from "@partilhado/utils/lancamentos/calculos";
import { comprasDaFatura, type LinhaDeFatura } from "@partilhado/utils/lancamentos/contagemCartoes";
import type { DadosDeCaixa } from "@partilhado/utils/lancamentos/resumoMensal";
import { numeros } from "../componentes/base";
import Botao from "../componentes/Botao";
import { VALOR_DISCRETO } from "../componentes/KpiCard";
import PainelFlutuante from "../componentes/PainelFlutuante";
import Texto from "../componentes/Texto";
import { irPara } from "../navegacao/irPara";
import { naoFoiDebitado } from "../registo/acoesContagem";
import {
  corrigirPagamento,
  lerConta,
  MSG_SEM_SINCRONIZAR,
  type ResultadoFatura,
} from "../registo/registarFaturas";
import { espaco, letra, peso, useTema } from "../tema";
import { CorpoCorrigirPagamento } from "./FolhasDeFatura";

export interface FaturaEmDetalhe {
  linha: LinhaDeFatura;
  /** `true` num pagamento feito; `false` no que está por pagar. */
  paga: boolean;
}

const diaMes = (data: string) => `${data.slice(8, 10)}/${data.slice(5, 7)}`;

export default function FolhaDetalheFatura({
  detalhe,
  caixa,
  hoje,
  aoFechar,
}: {
  detalhe: FaturaEmDetalhe | null;
  caixa: DadosDeCaixa;
  hoje: IsoDate;
  aoFechar: () => void;
}) {
  const tema = useTema();
  const uid = useAuthStore((s) => s.sessao?.uid);
  const moeda = useCfgStore((s) => s.cfg.currency);
  const discreto = useCfgStore((s) => s.cfg.modoDiscreto);
  const [aCorrigir, setACorrigir] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  // O conteúdo fica até o painel sair.
  const [ultimo, setUltimo] = useState(detalhe);
  if (detalhe && detalhe !== ultimo) {
    setUltimo(detalhe);
    setACorrigir(false);
  }
  const d = detalhe ?? ultimo;
  const dinheiro = (c: Cents) => (discreto ? VALOR_DISCRETO : formatMoney(c, moeda));
  if (!d) return null;
  const { linha, paga } = d;
  const [cartao, mes, pagamentoId] = linha.refId.split("|");
  const mesDaFatura = linha.faturaMes!;
  const estado = paga
    ? `Pago em ${diaMes(linha.data)}${linha.debitoDireto ? " · automático" : ""}`
    : `${linha.data < hoje ? "Em atraso desde" : "A pagar até"} ${diaMes(linha.data)}`;

  async function gravarCorrecao(novo: { data: IsoDate; valor: Cents | null }) {
    const conta = lerConta();
    if (!uid || !conta) return void mostrarToast(MSG_SEM_SINCRONIZAR);
    const vista = {
      cartao,
      mes: mes as typeof mesDaFatura,
      devido: calcularFatura(cartao, mesDaFatura, conta.dados, conta.cfg).devido,
      pagamentos: pagamentosDaFatura(conta.cfg.faturasPagas?.[cartao]?.[mesDaFatura]),
    };
    setOcupado(true);
    const r: ResultadoFatura = await corrigirPagamento(uid, vista, pagamentoId, novo);
    setOcupado(false);
    if (r.estado === "recusado") mostrarToast(r.erro);
    else aoFechar();
  }

  const linhaValor = (chave: string, rotulo: string, valor: Cents) => (
    <View key={chave} style={{ flexDirection: "row", gap: espaco.bloco }}>
      <Texto literal style={{ flex: 1, color: tema.textoSuave, fontSize: letra.corpo }}>
        {rotulo}
      </Texto>
      <Texto literal style={{ color: tema.texto, fontSize: letra.corpo, ...numeros }}>
        {dinheiro(valor)}
      </Texto>
    </View>
  );

  return (
    <PainelFlutuante
      tamanho="grande"
      aberta={detalhe !== null}
      aoFechar={aoFechar}
      titulo={aCorrigir ? "Corrigir pagamento" : linha.titulo}
      aoVoltar={aCorrigir ? () => setACorrigir(false) : undefined}
    >
      {aCorrigir ? (
        <CorpoCorrigirPagamento
          valorInicial={linha.valor}
          dataInicial={linha.data}
          ocupado={ocupado}
          aoGuardar={(novo) => void gravarCorrecao(novo)}
        />
      ) : (
        <View style={{ gap: espaco.margem, paddingBottom: espaco.margem }}>
          <Texto literal style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
            {`${estado} · fatura de ${rotuloMes(mesDaFatura)}`}
          </Texto>
          <Texto
            literal
            style={{
              color: tema.texto,
              fontSize: letra.cabecalho,
              fontWeight: peso.medio,
              ...numeros,
            }}
          >
            {dinheiro(linha.valor)}
          </Texto>
          <View style={{ gap: espaco.pequeno }}>
            {linha.partes.map((p) => linhaValor(p.categoria, p.categoria, p.valor))}
          </View>
          <View style={{ gap: espaco.pequeno }}>
            <Texto style={{ color: tema.texto, fontSize: letra.corpo, fontWeight: peso.medio }}>
              Compras da fatura
            </Texto>
            {comprasDaFatura(caixa, cartao, mesDaFatura).map((c, i) =>
              linhaValor(
                `${c.titulo}-${i}`,
                [c.data ? diaMes(c.data) : "", c.titulo, c.categoria].filter(Boolean).join(" · "),
                c.valor,
              ),
            )}
          </View>
          {paga && linha.debitoDireto && (
            <Botao
              variante="neutro"
              aoTocar={() => {
                aoFechar();
                void naoFoiDebitado(linha.titulo, {
                  tipo: "fatura",
                  cartao,
                  mes: mesDaFatura,
                  pagamentoId,
                });
              }}
            >
              Não foi debitado
            </Botao>
          )}
          {paga && (
            <Botao variante="neutro" aoTocar={() => setACorrigir(true)}>
              Corrigir data ou valor
            </Botao>
          )}
          <Botao
            variante="fantasma"
            aoTocar={() => {
              aoFechar();
              irPara("cartoes");
            }}
          >
            Abrir cartões
          </Botao>
        </View>
      )}
    </PainelFlutuante>
  );
}
