import { useEffect, useRef, type ReactNode } from "react";
import { View, type StyleProp, type ViewStyle } from "react-native";
import { CloudOff, Inbox } from "lucide-react-native";
import { irPara } from "../navegacao/irPara";
import { useCaixaDeSaida } from "../sessao/useCaixaDeSaida";
import { useEstadoSync, useSyncEstadoStore } from "../sessao/syncEstado";
import { espaco, letra, raio, useTema, peso, icones } from "../tema";
import Botao from "./Botao";
import { comOpacidade } from "./base";
import { vibrarAviso } from "./vibrar";
import Texto from "./Texto";

/** A moldura amarela dos avisos: nunca vermelho, e não bloqueia nada. */
function Aviso({ icone, children }: { icone: ReactNode; children: ReactNode }) {
  const tema = useTema();
  return (
    <View
      accessibilityRole="alert"
      style={{
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: espaco.medio,
        paddingVertical: espaco.medio,
        paddingHorizontal: espaco.bloco,
        borderRadius: raio.pequeno,
        borderWidth: 1,
        borderColor: comOpacidade(tema.amarelo, 0.3),
        backgroundColor: comOpacidade(tema.amarelo, 0.14),
      }}
    >
      {icone}
      {children}
    </View>
  );
}

/** Os avisos globais, sempre acima do conteúdo (porte de `layout/FaixaErroSync`, mais a caixa de
 *  saída da P2b):
 *  - sincronização: erro da subscrição pede «Tentar novamente»; sem ligação só avisa que os dados
 *    são os do último acesso (voltam a atualizar sozinhos com a rede);
 *  - caixa de saída: quantos registos faltam enviar e, se o servidor recusou algum, quantos, com
 *    «Ver» para a Caixa de saída (onde se tenta de novo ou se descarta). */
export default function FaixaSync({ style }: { style?: StyleProp<ViewStyle> }) {
  const tema = useTema();
  const estado = useEstadoSync();
  const tentarNovamente = useSyncEstadoStore((s) => s.tentarNovamente);
  const { pendentes, quarentena } = useCaixaDeSaida();
  const recusados = quarentena.length;
  // Vibra quando um registo é recusado AGORA (a quarentena sobe); ao abrir a app com recusados
  // antigos não vibra, porque o valor inicial é o que já lá estava.
  const recusadosAntes = useRef(recusados);
  useEffect(() => {
    if (recusados > recusadosAntes.current) vibrarAviso();
    recusadosAntes.current = recusados;
  }, [recusados]);
  const sincronizacao = estado === "erro" || estado === "offline";
  if (!sincronizacao && pendentes === 0 && recusados === 0) return null;

  const texto = {
    flex: 1,
    color: tema.texto,
    fontSize: letra.corpo,
    fontWeight: peso.medio,
  } as const;
  return (
    <View style={[{ gap: espaco.medio }, style]}>
      {sincronizacao && (
        <Aviso icone={<CloudOff size={icones.pequeno} color={tema.amarelo} />}>
          <Texto style={texto}>
            {estado === "erro"
              ? "Não foi possível sincronizar."
              : "Sem ligação. Os dados são os do último acesso."}
          </Texto>
          {estado === "erro" && (
            <Botao variante="neutro" tamanho="pequeno" aoTocar={tentarNovamente}>
              Tentar novamente
            </Botao>
          )}
        </Aviso>
      )}
      {(pendentes > 0 || recusados > 0) && (
        <Aviso icone={<Inbox size={icones.pequeno} color={tema.amarelo} />}>
          <View style={{ flex: 1, gap: espaco.fino }}>
            {pendentes > 0 && (
              <Texto style={{ ...texto, flex: 0 }}>
                {pendentes === 1 ? "1 registo por enviar" : `${pendentes} registos por enviar`}
              </Texto>
            )}
            {recusados > 0 && (
              <Texto style={{ ...texto, flex: 0 }}>
                {recusados === 1
                  ? "1 registo recusado pelo servidor"
                  : `${recusados} registos recusados pelo servidor`}
              </Texto>
            )}
          </View>
          <Botao variante="neutro" tamanho="pequeno" aoTocar={() => irPara("caixa")}>
            Ver
          </Botao>
        </Aviso>
      )}
    </View>
  );
}
