import { useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { Check, ChevronDown } from "lucide-react-native";
import { espaco, letra, raio, useTema } from "../tema";
import BottomSheet from "./BottomSheet";
import Toque from "./Toque";

/** Acima disto a lista já não cabe numa folha que só ajusta a altura (essa não rola). */
export const OPCOES_PARA_FOLHA_GRANDE = 8;

/** Seletor do app, no lugar de um menu do sistema (porte de `src/components/Seletor.tsx`): um
 *  gatilho com o valor atual e a lista completa numa folha, cada opção uma linha de 44.
 *  Serve para qualquer lista de textos (cartões, categorias, moedas, ações de importação).
 *  `SeletorCategoria` é este componente com o círculo da categoria à frente. */
export default function Seletor({
  rotulo,
  valor,
  opcoes,
  aoMudar,
  rotuloOpcao,
  rotuloVazio,
  semEscolha,
  renderIcone,
  aviso,
  desativado = false,
  variante = "campo",
  invalido = false,
}: {
  /** Título da folha e nome acessível do gatilho. */
  rotulo: string;
  valor: string;
  opcoes: string[];
  aoMudar: (valor: string) => void;
  /** Quando o texto mostrado difere do valor guardado («credit», «Crédito»). */
  rotuloOpcao?: (valor: string) => string;
  /** Quando definido, a lista ganha uma opção que limpa a escolha (valor ""). */
  rotuloVazio?: string;
  /** Desenho à esquerda de cada opção (o círculo da categoria, por exemplo). */
  renderIcone?: (valor: string, tamanho: number) => ReactNode;
  /** O que o gatilho diz enquanto não há escolha, SEM acrescentar à lista uma opção que a limpe
   *  (o «Escolher conta…» do TVDE: a web não deixa voltar a não escolher). `rotuloVazio` manda. */
  semEscolha?: string;
  /** Texto mostrado na folha quando não há nenhuma opção. */
  aviso?: string;
  desativado?: boolean;
  /** «campo»: rótulo em cima e largura toda. «inline»: compacto, sem rótulo visível (quem
   *  embute já mostra o nome ao lado). */
  variante?: "campo" | "inline";
  /** Campo com erro. Como na web (`aria-invalid` sem estilo próprio), não muda o desenho: o
   *  vermelho é só para apagar. Chega ao leitor de ecrã como dica. */
  invalido?: boolean;
}) {
  const tema = useTema();
  const [aberta, setAberta] = useState(false);
  const texto = (v: string) => (rotuloOpcao ? rotuloOpcao(v) : v);
  const inline = variante === "inline";
  const textoVazio = rotuloVazio ?? semEscolha;

  function escolher(v: string) {
    aoMudar(v);
    setAberta(false);
  }

  function opcao(v: string, nome: string, icone: ReactNode) {
    const ativa = v === valor;
    return (
      <Toque
        resposta="fundo"
        key={v || "__vazio"}
        accessibilityRole="button"
        accessibilityLabel={nome}
        accessibilityState={{ selected: ativa }}
        onPress={() => escolher(v)}
        style={{
          minHeight: 44,
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingHorizontal: 12,
          paddingVertical: 7,
          borderRadius: raio.pequeno,
          backgroundColor: ativa ? tema.superficie2 : "transparent",
        }}
      >
        {icone}
        <Text
          style={{
            flex: 1,
            color: ativa ? tema.destaqueTexto : tema.texto,
            fontSize: letra.titulo,
          }}
        >
          {nome}
        </Text>
        {ativa && <Check size={16} color={tema.destaqueTexto} />}
      </Toque>
    );
  }

  return (
    <View style={inline ? undefined : { flex: 1, gap: 6, minWidth: 0 }}>
      {!inline && (
        <Text style={{ color: tema.textoSuave, fontSize: letra.corpo }} accessible={false}>
          {rotulo}
        </Text>
      )}
      <Toque
        resposta="encolher"
        accessibilityRole="button"
        // O rótulo diz de que campo é; sozinho o gatilho anunciaria só o valor.
        accessibilityLabel={
          valor ? `${rotulo}, ${texto(valor)}` : `${rotulo}, ${textoVazio ?? "Escolher"}`
        }
        accessibilityState={{ disabled: desativado, expanded: aberta }}
        accessibilityHint={invalido ? "Escolha uma opção" : undefined}
        disabled={desativado}
        onPress={() => setAberta(true)}
        style={{
          minHeight: inline ? 36 : 44,
          flexDirection: "row",
          alignItems: "center",
          gap: inline ? 6 : 10,
          paddingHorizontal: inline ? 10 : 12,
          paddingVertical: inline ? 7 : 8,
          borderRadius: raio.pequeno,
          borderWidth: 1,
          borderColor: tema.contorno,
          backgroundColor: tema.superficie2,
          opacity: desativado ? 0.5 : 1,
          alignSelf: inline ? "flex-start" : "stretch",
        }}
        // O gatilho inline desenha 36 mas mantém o alvo de 44.
        hitSlop={inline ? { top: 4, bottom: 4 } : undefined}
      >
        {valor ? (
          <>
            {renderIcone?.(valor, 26)}
            <Text
              numberOfLines={1}
              style={{
                flexShrink: 1,
                flex: inline ? undefined : 1,
                color: tema.texto,
                fontSize: inline ? letra.corpo : letra.titulo,
                fontWeight: "600",
              }}
            >
              {texto(valor)}
            </Text>
          </>
        ) : (
          <Text
            style={{
              flex: inline ? undefined : 1,
              color: tema.textoSuave,
              fontSize: inline ? letra.corpo : letra.titulo,
              fontWeight: "600",
            }}
          >
            {textoVazio ?? "Escolher…"}
          </Text>
        )}
        <ChevronDown size={16} color={tema.textoSuave} />
      </Toque>

      <BottomSheet
        aberta={aberta}
        aoFechar={() => setAberta(false)}
        titulo={rotulo}
        tamanho={opcoes.length > OPCOES_PARA_FOLHA_GRANDE ? "grande" : "conteudo"}
      >
        <View style={{ gap: 2, paddingBottom: espaco.medio }}>
          {rotuloVazio !== undefined &&
            opcao(
              "",
              rotuloVazio,
              renderIcone ? (
                <View
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 15,
                    borderWidth: 1,
                    borderStyle: "dashed",
                    borderColor: tema.contorno,
                  }}
                />
              ) : null,
            )}
          {opcoes.map((o) => opcao(o, texto(o), renderIcone?.(o, 30)))}
          {opcoes.length === 0 && aviso ? (
            <Text
              style={{
                color: tema.textoSuave,
                fontSize: letra.corpo,
                paddingHorizontal: 12,
                paddingBottom: espaco.bloco,
              }}
            >
              {aviso}
            </Text>
          ) : null}
        </View>
      </BottomSheet>
    </View>
  );
}
