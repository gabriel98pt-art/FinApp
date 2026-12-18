import { ChevronRight, TriangleAlert } from "lucide-react-native";
import { avisoDeOrcamento } from "@partilhado/utils/planeamento/avisoOrcamento";
import type { StatusOrcamento } from "@partilhado/utils/planeamento/orcamento";
import { alvo, letra, raio, useTema, peso, icones, espaco } from "../../tema";
import Texto from "../../componentes/Texto";
import Toque from "../../componentes/Toque";

/** Linha discreta, sem cartão, que resume o orçamento por categoria no Início (porte de
 *  `components/AvisoOrcamento.tsx`). Some quando nada está perto do teto. Sempre amarela: o
 *  vermelho é só para apagar. O detalhe é o Planeamento. */
export default function AvisoOrcamento({
  status,
  aoAbrir,
}: {
  status: StatusOrcamento[];
  aoAbrir: () => void;
}) {
  const tema = useTema();
  const aviso = avisoDeOrcamento(status);
  if (!aviso) return null;
  return (
    <Toque
      resposta="fundo"
      accessibilityRole="button"
      accessibilityLabel={`${aviso.texto}: ${aviso.nomes}`}
      onPress={aoAbrir}
      style={{
        minHeight: alvo,
        flexDirection: "row",
        alignItems: "center",
        gap: espaco.bloco,
        paddingHorizontal: espaco.pequeno,
        borderRadius: raio.pequeno,
      }}
    >
      <TriangleAlert size={icones.pequeno} color={tema.amarelo} />
      <Texto
        literal
        numberOfLines={1}
        style={{ flex: 1, color: tema.textoSuave, fontSize: letra.corpo }}
      >
        <Texto literal style={{ color: tema.amarelo, fontWeight: peso.medio }}>
          {aviso.texto}
        </Texto>
        {` · ${aviso.nomes}`}
      </Texto>
      <ChevronRight size={icones.pequeno} color={tema.textoSuave} />
    </Toque>
  );
}
