// O cabeçalho da app (porte de `layout/Header.tsx`): o perfil à esquerda (ou «Voltar» nas
// sub-páginas), o seletor de mês ao centro nos ecrãs que navegam por mês, e o sino à direita. O
// olho do modo discreto ainda não está montado aqui: o modo discreto liga-se e desliga-se em
// Definições › Geral (P9a, grava a configuração) e já se respeita nos valores.
import { View } from "react-native";
import { ChevronLeft } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { ROTAS_COM_MES, ROTAS_SUBPAGINA } from "../navegacao/abas";
import { alvo, espaco, letra, useTema, peso, icones } from "../tema";
import BotaoPerfil from "./BotaoPerfil";
import SeletorMes from "./SeletorMes";
import SinoNotificacoes from "./SinoNotificacoes";
import { ESCALA_MAXIMA_CROMO } from "./useLetraGrande";
import Toque from "./Toque";
import Texto from "./Texto";
import { adaptarAoIdioma } from "../idioma/idioma";

/** Altura do cabeçalho abaixo da zona segura (`--cabecalho-alt`: 44). */
export const ALTURA_CABECALHO = 44;

export default function CabecalhoApp({
  rota,
  aoVoltar,
  irPara,
}: {
  /** Nome da rota atual em `app/(conta)/(abas)/`. */
  rota: string;
  aoVoltar: () => void;
  irPara: (rota: string, params?: Record<string, string>) => void;
}) {
  const tema = useTema();
  const { top } = useSafeAreaInsets();
  const mes = useMesVisivelStore((s) => s.mes);
  const setMes = useMesVisivelStore((s) => s.setMes);
  const subpagina = ROTAS_SUBPAGINA.includes(rota);

  return (
    <View
      style={{
        height: ALTURA_CABECALHO + top,
        paddingTop: top,
        paddingHorizontal: espaco.margem,
        flexDirection: "row",
        alignItems: "center",
      }}
    >
      {/* Três colunas: as pontas dividem o que sobra, e o meio fica no meio. */}
      <View style={{ flex: 1, flexDirection: "row", alignItems: "center" }}>
        {subpagina ? (
          <Toque
            resposta="encolher"
            accessibilityRole="button"
            accessibilityLabel={adaptarAoIdioma("Voltar")}
            onPress={aoVoltar}
            style={{
              minHeight: alvo,
              flexDirection: "row",
              alignItems: "center",
              marginLeft: -espaco.medio,
            }}
          >
            <ChevronLeft size={icones.grande} color={tema.destaqueTexto} />
            <Texto
              // O cabeçalho tem altura fixa: a letra não cresce sem limite (senão o «Voltar» corta).
              maxFontSizeMultiplier={ESCALA_MAXIMA_CROMO}
              style={{ color: tema.destaqueTexto, fontSize: letra.titulo, fontWeight: peso.leve }}
            >
              Voltar
            </Texto>
          </Toque>
        ) : (
          <BotaoPerfil />
        )}
      </View>
      {ROTAS_COM_MES.includes(rota) ? <SeletorMes mes={mes} aoMudar={setMes} compacto /> : null}
      <View
        style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "flex-end" }}
      >
        <SinoNotificacoes irPara={irPara} rota={rota} />
      </View>
    </View>
  );
}
