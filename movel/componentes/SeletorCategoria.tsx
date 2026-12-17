import { View } from "react-native";
import { Check } from "lucide-react-native";
import { alvo, espaco, icones, letra, peso, raio, useTema } from "../tema";
import CategoriaBolha from "./CategoriaBolha";
import Seletor from "./Seletor";
import Texto from "./Texto";
import Toque from "./Toque";
import { useLetraGrande } from "./useLetraGrande";

/** Grelha direta de categorias (2 colunas, ou 1 com letra muito grande), para escolher com um só
 *  toque dentro de um painel já aberto (passo «Categoria» do menu da despesa e revisão do Wallet). */
export function GrelhaCategorias({
  valor,
  opcoes,
  aoEscolher,
  aviso = "Nenhuma categoria ainda. Crie em Definições.",
}: {
  valor: string;
  opcoes: string[];
  aoEscolher: (categoria: string) => void;
  aviso?: string;
}) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  const emGrelha = !letraGrande;

  if (opcoes.length === 0) {
    return (
      <Texto
        style={{
          color: tema.textoSuave,
          fontSize: letra.corpo,
          paddingHorizontal: espaco.bloco,
          paddingBottom: espaco.bloco,
        }}
      >
        {aviso}
      </Texto>
    );
  }

  return (
    <View
      style={
        emGrelha
          ? {
              flexDirection: "row",
              flexWrap: "wrap",
              marginHorizontal: -espaco.fino,
              paddingBottom: espaco.medio,
            }
          : { gap: espaco.fino, paddingBottom: espaco.medio }
      }
    >
      {opcoes.map((cat) => {
        const ativa = cat === valor;
        const botao = (
          <Toque
            resposta="fundo"
            key={emGrelha ? undefined : cat}
            accessibilityRole="button"
            accessibilityLabel={cat}
            accessibilityState={{ selected: ativa }}
            onPress={() => aoEscolher(cat)}
            style={{
              minHeight: alvo,
              flexDirection: "row",
              alignItems: "center",
              gap: emGrelha ? espaco.medio : espaco.bloco,
              paddingHorizontal: emGrelha ? espaco.medio : espaco.bloco,
              paddingVertical: espaco.medio,
              borderRadius: raio.pequeno,
              borderWidth: emGrelha ? 1 : 0,
              borderColor: ativa ? tema.destaque : tema.contorno,
              backgroundColor: ativa ? tema.superficie2 : "transparent",
            }}
          >
            <CategoriaBolha categoria={cat} tamanho={emGrelha ? 24 : 30} />
            <Texto
              literal
              numberOfLines={emGrelha ? 1 : undefined}
              style={{
                flex: 1,
                color: ativa ? tema.destaqueTexto : tema.texto,
                fontSize: emGrelha ? letra.corpo : letra.titulo,
                fontWeight: ativa ? peso.medio : peso.normal,
              }}
            >
              {cat}
            </Texto>
            {!emGrelha && ativa && <Check size={icones.pequeno} color={tema.destaqueTexto} />}
          </Toque>
        );
        if (!emGrelha) return botao;
        return (
          <View key={cat} style={{ width: "50%", padding: espaco.fino }}>
            {botao}
          </View>
        );
      })}
    </View>
  );
}

/** Seletor de categoria (porte de `src/components/SeletorCategoria.tsx`): o `Seletor` com o
 *  círculo colorido e o ícone à frente de cada nome. Serve para qualquer lista de nomes
 *  (categorias de despesa, do veículo e fontes de receita): a aparência vem da configuração. */
export default function SeletorCategoria({
  rotulo = "Categoria",
  rotuloVisivel,
  valor,
  opcoes,
  aoMudar,
  rotuloVazio,
  aviso = "Nenhuma categoria ainda. Crie em Definições.",
  variante,
  desativado,
}: {
  rotulo?: string;
  rotuloVisivel?: string;
  valor: string;
  opcoes: string[];
  aoMudar: (valor: string) => void;
  /** Quando definido, a lista ganha uma opção que limpa a escolha (valor ""). */
  rotuloVazio?: string;
  /** O que a lista diz quando está vazia (as fontes de receita não são «categorias»). */
  aviso?: string;
  variante?: "campo" | "inline" | "linha";
  desativado?: boolean;
}) {
  return (
    <Seletor
      rotulo={rotulo}
      rotuloVisivel={rotuloVisivel}
      valor={valor}
      opcoes={opcoes}
      aoMudar={aoMudar}
      rotuloVazio={rotuloVazio}
      variante={variante}
      desativado={desativado}
      colunas={2}
      renderIcone={(c, tamanho) => <CategoriaBolha categoria={c} tamanho={tamanho} />}
      aviso={aviso}
    />
  );
}
