// A folha «Rever antes de importar» (porte da folha de `ConfirmacaoImportacao`): o último passo
// antes de gravar. Separa as duas coisas que se confundiam: as linhas do extrato que NÃO entram
// (ficam de fora, nada lhes acontece) e os lançamentos JÁ REGISTADOS que vão ser apagados (os
// escolhidos, com confirmação, na folha de duplicatas). Os textos são os da web. Se algum domínio
// da conta tem erro, o aviso aparece antes do botão. Um só primário: «Importar N». Só na nativa:
// havendo desmarcados, escolhe-se se ficam guardados para rever depois (`importacao/pendentesImportacao.ts`).
import { Text, View } from "react-native";
import { ROTULO_DECISAO } from "@partilhado/pages/importar/rotulos";
import type {
  ConfigConta,
  DecisaoLinha,
  ExistenteParaDedup,
  LinhaAnalisada,
} from "@partilhado/types";
import { nomeAtualDoMetodo } from "@partilhado/utils/cartoes-e-parcelas/instituicoes";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import type { PagamentoPrevisto } from "@partilhado/utils/importacao/confirmacaoImportacao";
import { rotuloMes } from "@partilhado/utils/lancamentos/calculos";
import Botao from "../componentes/Botao";
import PainelFlutuante from "../componentes/PainelFlutuante";
import Segmentado from "../componentes/Segmentado";
import { desmarcadosParaGuardar } from "../importacao/pendentesImportacao";
import { numeros } from "../componentes/base";
import { VALOR_DISCRETO } from "../componentes/KpiCard";
import { espaco, letra, useTema, peso, icones } from "../tema";
import { ICONE_DECISAO } from "./iconesImportacao";
import { MSG_DOMINIO_COM_ERRO } from "./textosImportacao";
import Texto from "../componentes/Texto";

// Acima disto a folha deixa de caber ao seu conteúdo (sem rolagem o «Importar N» sairia do ecrã) e
// passa a `grande`, que rola.
export const PAGAMENTOS_NA_FOLHA_CURTA = 2;

export type EscolhaDesmarcados = "guardar" | "nao";
const OPCOES_DESMARCADOS = [
  { valor: "guardar", rotulo: "Guardar para rever" },
  { valor: "nao", rotulo: "Não registar" },
] as const;

const ORDEM_DECISOES: DecisaoLinha[] = [
  "auto_classificada",
  "nova",
  "duplicata_provavel",
  "revisao",
];

export default function FolhaConfirmacaoImportacao({
  aberta,
  linhas,
  existentesAApagar,
  dominioComErro,
  pagamentos = [],
  cfg,
  discreto = false,
  enviando,
  erro,
  desmarcados,
  aoEscolherDesmarcados,
  aoFechar,
  aoImportar,
}: {
  aberta: boolean;
  linhas: LinhaAnalisada[];
  existentesAApagar: ExistenteParaDedup[];
  dominioComErro: boolean;
  /** Os pagamentos de fatura que entram, com o que cada um deixa por pagar. */
  pagamentos?: PagamentoPrevisto[];
  cfg?: ConfigConta;
  discreto?: boolean;
  enviando: boolean;
  /** Porque a última tentativa não saiu (a folha fica aberta para repetir ou voltar). */
  erro: string | null;
  /** O que fazer aos desmarcados (só conta se houver algum que valha guardar). */
  desmarcados: EscolhaDesmarcados;
  aoEscolherDesmarcados: (v: EscolhaDesmarcados) => void;
  aoFechar: () => void;
  aoImportar: () => void;
}) {
  const tema = useTema();
  const marcadas = linhas.filter((l) => l.acao === "import");
  const totalImportar = marcadas.length;
  const porDecisao = ORDEM_DECISOES.map((d) => ({
    decisao: d,
    n: marcadas.filter((l) => l.decisao === d).length,
  })).filter((g) => g.n > 0);
  const deFora = linhas.length - totalImportar;
  const aGuardar = desmarcadosParaGuardar(linhas).length;
  // A frase segue a escolha: com Guardar para rever, esses não contam como de fora.
  const guardados = desmarcados === "guardar" ? aGuardar : 0;
  const semDestino = deFora - guardados;
  // O mesmo registo pode bater em mais do que uma linha (uma transferência vale pelos dois sinais):
  // conta-se uma vez.
  const apagar = new Set(existentesAApagar.map((e) => `${e.origem}:${e.id}:${e.mes ?? ""}`)).size;
  const temFixas = existentesAApagar.some((e) => e.origem === "despesaFixa");
  const dinheiro = (v: number) =>
    discreto ? VALOR_DISCRETO : formatMoney(v, cfg?.currency ?? "EUR");

  return (
    <PainelFlutuante
      tituloFixo
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Rever antes de importar"
      tamanho={pagamentos.length > PAGAMENTOS_NA_FOLHA_CURTA ? "grande" : "conteudo"}
    >
      <View style={{ gap: espaco.margem, paddingBottom: espaco.medio }}>
        <View style={{ gap: espaco.medio }}>
          <Texto
            accessibilityRole="header"
            style={{ color: tema.texto, fontSize: letra.cabecalho, fontWeight: peso.medio }}
          >
            {`${totalImportar} ${totalImportar === 1 ? "lançamento entra" : "lançamentos entram"}`}
          </Texto>
          {porDecisao.map(({ decisao, n }) => {
            const Icone = ICONE_DECISAO[decisao];
            return (
              <View
                key={decisao}
                accessible
                accessibilityLabel={`${ROTULO_DECISAO[decisao]}: ${n}`}
                style={{ flexDirection: "row", alignItems: "center", gap: espaco.rotulo }}
              >
                <Icone size={icones.pequeno} color={tema.textoSuave} />
                <Texto style={{ flex: 1, color: tema.textoSuave, fontSize: letra.corpo }}>
                  {ROTULO_DECISAO[decisao]}
                </Texto>
                <Text style={{ color: tema.texto, fontSize: letra.corpo, ...numeros }}>{n}</Text>
              </View>
            );
          })}
          {guardados > 0 ? (
            <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
              {`${guardados} ${guardados === 1 ? "fica guardado" : "ficam guardados"} para rever depois.`}
            </Texto>
          ) : null}
          {semDestino > 0 ? (
            <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
              {`${semDestino} ${semDestino === 1 ? "fica" : "ficam"} de fora (não ${semDestino === 1 ? "será importado" : "serão importados"}).`}
            </Texto>
          ) : null}
          {apagar > 0 ? (
            <Texto style={{ color: tema.texto, fontSize: letra.corpo }}>
              {`${apagar === 1 ? "1 lançamento existente será apagado." : `${apagar} lançamentos existentes serão apagados.`}${temFixas ? " Nas despesas fixas, o mês volta a ficar a pagar." : ""}`}
            </Texto>
          ) : null}
        </View>
        {aGuardar > 0 ? (
          <View style={{ gap: espaco.medio }}>
            <Texto
              accessibilityRole="header"
              style={{ color: tema.texto, fontSize: letra.corpo, fontWeight: peso.medio }}
            >
              {`${aGuardar} ${aGuardar === 1 ? "desmarcado" : "desmarcados"}`}
            </Texto>
            <Segmentado
              rotulo="Desmarcados"
              opcoes={OPCOES_DESMARCADOS}
              valor={desmarcados}
              aoMudar={aoEscolherDesmarcados}
            />
          </View>
        ) : null}
        {pagamentos.length > 0 ? (
          <View style={{ gap: espaco.medio }}>
            <Texto
              accessibilityRole="header"
              style={{ color: tema.texto, fontSize: letra.corpo, fontWeight: peso.medio }}
            >
              {pagamentos.length === 1 ? "Pagamento de fatura" : "Pagamentos de fatura"}
            </Texto>
            {pagamentos.map((p) => {
              const cartao = cfg ? nomeAtualDoMetodo(cfg, p.cartao) : p.cartao;
              const resto =
                p.porPagarDepois === 0
                  ? "Fica paga"
                  : `Fica por pagar ${dinheiro(p.porPagarDepois)}`;
              return (
                <View
                  key={p.linhaId}
                  accessible
                  accessibilityLabel={`${cartao}, ${rotuloMes(p.mes)}: ${dinheiro(p.valor)}. ${resto}`}
                  style={{ gap: espaco.fino }}
                >
                  <View style={{ flexDirection: "row", gap: espaco.medio }}>
                    <Text style={{ flex: 1, color: tema.texto, fontSize: letra.corpo }}>
                      {`${cartao} · ${rotuloMes(p.mes)}`}
                    </Text>
                    <Text style={{ color: tema.texto, fontSize: letra.corpo, ...numeros }}>
                      {dinheiro(p.valor)}
                    </Text>
                  </View>
                  <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo, ...numeros }}>
                    {resto}
                  </Texto>
                </View>
              );
            })}
          </View>
        ) : null}
        {dominioComErro ? (
          <Texto accessibilityRole="alert" style={{ color: tema.amarelo, fontSize: letra.corpo }}>
            {MSG_DOMINIO_COM_ERRO}
          </Texto>
        ) : null}
        {erro !== null ? (
          <Texto accessibilityRole="alert" style={{ color: tema.amarelo, fontSize: letra.corpo }}>
            {erro}
          </Texto>
        ) : null}
        <View style={{ gap: espaco.medio }}>
          <Botao variante="primario" tamanho="grande" carregando={enviando} aoTocar={aoImportar}>
            {enviando ? "Aguarde…" : `Importar ${totalImportar}`}
          </Botao>
          <Botao variante="neutro" tamanho="pequeno" desativado={enviando} aoTocar={aoFechar}>
            Voltar à revisão
          </Botao>
        </View>
      </View>
    </PainelFlutuante>
  );
}
