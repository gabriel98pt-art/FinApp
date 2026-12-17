// A folha «Isto já parece existir» (porte de `ModalDuplicatas`): antes da confirmação, o que vem no
// extrato ao lado do que já está registado. A ação principal, «Importar mesmo assim», mantém os
// dois. Apagar o registo ANTIGO é secundário, linha a linha, com a confirmação DENTRO da própria
// folha (nem um alerta nem uma segunda folha por cima): a pontuação de duplicata é palpite, e
// apagar um lançamento verdadeiro é pior do que ficar com um repetido.
//
// Na nativa, um registo ligado a uma parcela, fatura ou despesa fixa (`podeApagarExistente`) pede uma
// confirmação mais forte (a web deixa apagar sem avisar). «Importar mesmo assim» só pede à tela para
// fechar a folha: quem abre a confirmação espera por `aoFicarFechada` (duas folhas nativas nunca
// ao mesmo tempo).
import { useState } from "react";
import { Text, View } from "react-native";
import { TriangleAlert } from "lucide-react-native";
import { descricaoExistente } from "@partilhado/pages/importar/rotulos";
import type { Currency, DespesaCorrente, LinhaAnalisada, Receita } from "@partilhado/types";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import {
  AVISO_EXISTENTE_LIGADO,
  AVISO_ESPELHO_DE_FIXA,
  AVISO_FIXA_POR_PAGAR,
  origemDoRegisto,
  podeApagarExistente,
} from "@partilhado/utils/importacao/confirmacaoImportacao";
import { numeros } from "../componentes/base";
import Botao from "../componentes/Botao";
import PainelFlutuante from "../componentes/PainelFlutuante";
import { VALOR_DISCRETO } from "../componentes/KpiCard";
import { espaco, letra, raio, useTema, icones } from "../tema";
import Texto from "../componentes/Texto";
import { adaptarAoIdioma } from "../idioma/idioma";

const dataCurta = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

export default function FolhaDuplicatas({
  aberta,
  suspeitas,
  marcadasParaApagar,
  moeda,
  discreto,
  despesas,
  receitas,
  enviando,
  aoFechar,
  aoFicarFechada,
  aoMarcarParaApagar,
  aoImportarMesmoAssim,
}: {
  aberta: boolean;
  suspeitas: LinhaAnalisada[];
  marcadasParaApagar: ReadonlySet<number>;
  moeda: Currency;
  discreto: boolean;
  despesas: DespesaCorrente[];
  receitas: Receita[];
  enviando: boolean;
  aoFechar: () => void;
  aoFicarFechada: () => void;
  aoMarcarParaApagar: (id: number, marcar: boolean) => void;
  aoImportarMesmoAssim: () => void;
}) {
  const tema = useTema();
  /** A linha cujo «Apagar o existente…» está à espera de confirmação (uma de cada vez). */
  const [aConfirmar, setAConfirmar] = useState<number | null>(null);
  const dinheiro = (v: number) => (discreto ? VALOR_DISCRETO : formatMoney(v, moeda));

  const fechar = () => {
    setAConfirmar(null);
    aoFechar();
  };

  return (
    <PainelFlutuante
      tituloFixo
      aberta={aberta}
      aoFechar={fechar}
      aoFicarFechada={aoFicarFechada}
      titulo="Isto já parece existir"
      tamanho="grande"
    >
      <View style={{ gap: espaco.margem, paddingBottom: espaco.margem }}>
        {suspeitas.map((l) => {
          const ex = l.duplicata.correspondencia;
          if (!ex) return null;
          const fixa = ex.origem === "despesaFixa";
          const marcada = marcadasParaApagar.has(l.id);
          const ligado = !podeApagarExistente(ex, despesas, receitas);
          // O espelho de uma fixa paga tem um aviso à parte: apagá-lo deixa a fixa «paga» sem lançamento.
          const espelhoDeFixa = origemDoRegisto(ex, despesas, receitas) === "fixa";
          const descricaoDoExistente =
            discreto && ex.origem === "carga"
              ? `Carga elétrica em ${ex.descricao}`
              : descricaoExistente(ex, moeda);
          return (
            <View
              key={l.id}
              style={{
                gap: espaco.medio,
                padding: espaco.bloco,
                borderRadius: raio.pequeno,
                backgroundColor: tema.superficie2,
              }}
            >
              {/* O porquê, por cima dos dois lados: diz onde olhar ao comparar. */}
              {l.duplicata.motivos.length > 0 ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: espaco.rotulo }}>
                  <TriangleAlert size={icones.pequeno} color={tema.amarelo} />
                  <Texto style={{ flex: 1, color: tema.amarelo, fontSize: letra.corpo }}>
                    {l.duplicata.motivos.join(", ")}
                  </Texto>
                </View>
              ) : null}
              <View style={{ gap: espaco.fino }}>
                <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
                  Novo no extrato
                </Texto>
                <Text style={{ color: tema.texto, fontSize: letra.titulo }}>{l.descricao}</Text>
                <Text style={{ color: tema.textoSuave, fontSize: letra.corpo, ...numeros }}>
                  {`${dataCurta(l.data)} · ${dinheiro(l.valor)}`}
                </Text>
              </View>
              <View style={{ gap: espaco.fino }}>
                <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
                  Já registado
                </Texto>
                <Text style={{ color: tema.texto, fontSize: letra.titulo }}>
                  {descricaoDoExistente}
                </Text>
                <Text style={{ color: tema.textoSuave, fontSize: letra.corpo, ...numeros }}>
                  {`${dataCurta(ex.data)} · ${dinheiro(Math.abs(ex.valor))}`}
                </Text>
              </View>

              <View style={{ gap: espaco.medio, alignItems: "flex-start" }}>
                {marcada ? (
                  // Já confirmado: diz-se o que vai acontecer, e dá para voltar atrás.
                  <>
                    <Texto style={{ color: tema.texto, fontSize: letra.corpo }}>
                      {fixa
                        ? "O mês desta despesa fixa vai voltar a ficar por pagar."
                        : "O lançamento já registado vai ser apagado."}
                    </Texto>
                    <Botao
                      variante="fantasma"
                      tamanho="pequeno"
                      aoTocar={() => aoMarcarParaApagar(l.id, false)}
                    >
                      Manter o existente
                    </Botao>
                  </>
                ) : aConfirmar === l.id ? (
                  <View
                    accessibilityRole="alert"
                    accessibilityLabel={adaptarAoIdioma("Confirmar eliminação")}
                    style={{ gap: espaco.medio, alignSelf: "stretch" }}
                  >
                    <Texto style={{ color: tema.texto, fontSize: letra.corpo }}>
                      {ligado
                        ? espelhoDeFixa
                          ? AVISO_ESPELHO_DE_FIXA
                          : AVISO_EXISTENTE_LIGADO
                        : fixa
                          ? AVISO_FIXA_POR_PAGAR
                          : "Isto apaga o lançamento que já está registado. Não dá para desfazer só por aqui."}
                    </Texto>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: espaco.medio }}>
                      <Botao
                        variante="perigo"
                        tamanho="pequeno"
                        aoTocar={() => {
                          aoMarcarParaApagar(l.id, true);
                          setAConfirmar(null);
                        }}
                      >
                        {ligado
                          ? "Apagar mesmo assim"
                          : fixa
                            ? "Sim, desmarcar o mês"
                            : "Sim, apagar o existente"}
                      </Botao>
                      <Botao
                        variante="neutro"
                        tamanho="pequeno"
                        aoTocar={() => setAConfirmar(null)}
                      >
                        Cancelar
                      </Botao>
                    </View>
                  </View>
                ) : (
                  <Botao variante="perigo" tamanho="pequeno" aoTocar={() => setAConfirmar(l.id)}>
                    {fixa ? "Desmarcar o mês pago…" : "Apagar o existente…"}
                  </Botao>
                )}
              </View>
            </View>
          );
        })}
        <Botao
          variante="primario"
          tamanho="grande"
          desativado={enviando}
          aoTocar={() => {
            setAConfirmar(null);
            aoImportarMesmoAssim();
          }}
        >
          Importar mesmo assim
        </Botao>
      </View>
    </PainelFlutuante>
  );
}
