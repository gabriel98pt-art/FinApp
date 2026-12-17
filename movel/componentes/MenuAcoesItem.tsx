import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { espaco, letra, raio, useTema, peso, icones, alvo } from "../tema";
import PainelFlutuante from "./PainelFlutuante";
import Toque from "./Toque";
import Texto from "./Texto";
import { vibrarLeve } from "./vibrar";

/** Um passo seguinte de uma ação: aparece DENTRO da mesma folha, no lugar da lista, com a seta de
 *  voltar ao menu. Serve para formulários (Renomear…): abrir uma segunda folha obrigava a fechar o
 *  menu e a ver tudo descer e subir. */
export interface PassoAcao {
  /** O título que substitui o do menu enquanto o passo está no ecrã. */
  titulo: string;
  /** O corpo do passo. `aoFechar` fecha a folha toda; `aoAlterar(true)` barra o fecho por arrasto
   *  e pergunta «Descartar alterações?» (texto mexido por gravar). */
  corpo: (p: { aoFechar: () => void; aoAlterar: (alterado: boolean) => void }) => ReactNode;
}

/** Uma ação do menu: ou corre `aoTocar` depois de a folha sair, ou mostra um `passo` na mesma folha. */
export type AcaoItem = {
  rotulo: string;
  Icone: LucideIcon;
  /** Ação destrutiva (Apagar, Remover): o vermelho do app, que é só para isto. */
  tom?: "perigo";
} & ({ aoTocar: () => void; passo?: undefined } | { passo: PassoAcao; aoTocar?: undefined });

/** Menu único de ações por item de lista (porte de `src/components/MenuAcoesItem.tsx`): Editar,
 *  Marcar como pago, Apagar… a lista varia por tipo, quem chama decide. É uma folha com uma linha
 *  de 44 por ação. A ação corre só depois de a folha sair de vez: abrir logo um alerta de
 *  confirmação (Apagar) por cima da folha que ainda está a fechar falha no iOS. Uma ação com `passo`
 *  não fecha o menu: o passo aparece na mesma folha. */
export default function MenuAcoesItem({
  aberta,
  aoFechar,
  titulo,
  acoes,
}: {
  aberta: boolean;
  aoFechar: () => void;
  /** Nome do menu: normalmente a descrição do item. */
  titulo: string;
  acoes: AcaoItem[];
}) {
  const tema = useTema();
  const pendente = useRef<(() => void) | null>(null);
  // O passo mostrado (pelo rótulo da ação) e se tem texto por gravar.
  const [passoRotulo, setPassoRotulo] = useState<string | null>(null);
  const [alterado, setAlterado] = useState(false);
  // A folha não encolhe depois de crescer (do menu para um passo mais alto, ou ao voltar): a altura
  // nativa ajusta-se ao conteúdo e ver a folha a saltar a cada passo seria pior do que um espaço vazio.
  const [alturaMax, setAlturaMax] = useState(0);
  // O título do passo fixa-se ao escolhê-lo: o nome que ele mostra pode mudar ao gravar (Renomear)
  // e o título não pode saltar durante a saída.
  const [passoTitulo, setPassoTitulo] = useState("");
  const passo = acoes.find((a) => a.rotulo === passoRotulo)?.passo ?? null;

  // Um toque leve confirma que o menu abriu (só ao abrir, não ao fechar).
  // Abrir de novo recomeça limpo: uma ação pendente de uma abertura que não chegou a fechar (reaberta
  // a meio da saída) nunca corre por cima do menu.
  useEffect(() => {
    if (!aberta) return;
    vibrarLeve();
    pendente.current = null;
  }, [aberta]);
  // O mesmo para o que se vê (passo, altura): ao abrir de novo parte da lista ("ajustar estado
  // durante o render", como as outras folhas).
  const [abertaAntes, setAbertaAntes] = useState(aberta);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    if (aberta) {
      setPassoRotulo(null);
      setAlterado(false);
      setAlturaMax(0);
    }
  }

  function escolher(acao: AcaoItem) {
    if (acao.passo) {
      setPassoRotulo(acao.rotulo);
      setPassoTitulo(acao.passo.titulo);
      return;
    }
    pendente.current = acao.aoTocar ?? null;
    aoFechar();
  }

  function aoFicarFechada() {
    setPassoRotulo(null);
    setAlterado(false);
    setAlturaMax(0);
    const acao = pendente.current;
    pendente.current = null;
    acao?.();
  }

  return (
    <PainelFlutuante
      aberta={aberta}
      aoFechar={aoFechar}
      titulo={passo ? passoTitulo : titulo}
      aoVoltar={passo ? () => setPassoRotulo(null) : undefined}
      rotuloVoltar="Voltar ao menu"
      temAlteracoes={passo !== null && alterado}
      aoFicarFechada={aoFicarFechada}
    >
      <View
        style={{ minHeight: alturaMax }}
        onLayout={(e) => setAlturaMax((a) => Math.max(a, e.nativeEvent.layout.height))}
      >
        {passo ? (
          passo.corpo({ aoFechar, aoAlterar: setAlterado })
        ) : (
          <View style={{ gap: espaco.fino, paddingBottom: espaco.medio }}>
            {acoes.map((acao, i) => {
              const perigo = acao.tom === "perigo";
              const cor = perigo ? tema.vermelho : tema.texto;
              // Um fio fino separa a ação destrutiva das outras (só antes da primeira, e nunca no topo).
              const separar = perigo && i > 0 && acoes[i - 1]?.tom !== "perigo";
              return (
                <Fragment key={acao.rotulo}>
                  {separar && (
                    <View
                      testID="separador-perigo"
                      style={{
                        height: 1,
                        marginVertical: espaco.pequeno,
                        backgroundColor: tema.separador,
                      }}
                    />
                  )}
                  <Toque
                    resposta="fundo"
                    accessibilityRole="button"
                    onPress={() => escolher(acao)}
                    style={{
                      minHeight: alvo,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: espaco.bloco,
                      paddingHorizontal: espaco.bloco,
                      borderRadius: raio.pequeno,
                    }}
                  >
                    <acao.Icone size={icones.medio} color={cor} />
                    <Texto style={{ color: cor, fontSize: letra.corpo, fontWeight: peso.medio }}>
                      {acao.rotulo}
                    </Texto>
                  </Toque>
                </Fragment>
              );
            })}
          </View>
        )}
      </View>
    </PainelFlutuante>
  );
}
