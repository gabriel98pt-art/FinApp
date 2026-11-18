import { adaptarAoIdioma } from "../../idioma/idioma";
import { useState } from "react";
import { View } from "react-native";
import { Plus, Trash2 } from "lucide-react-native";
import { mostrarToast } from "@partilhado/stores/toastStore";
import Botao, { type VarianteBotao } from "../../componentes/Botao";
import { confirmarAcao } from "../../componentes/ConfirmarAcao";
import { espaco, useTema } from "../../tema";

const VARIANTES: VarianteBotao[] = ["primario", "secundario", "neutro", "fantasma", "perigo"];

export default function SeccaoBotoes() {
  const tema = useTema();
  const [a, setA] = useState(false);
  return (
    <View style={{ gap: espaco.bloco }}>
      {(["normal", "pequeno"] as const).map((tamanho) => (
        <View key={tamanho} style={{ flexDirection: "row", flexWrap: "wrap", gap: espaco.medio }}>
          {VARIANTES.map((v) => (
            <Botao
              key={v}
              variante={v}
              tamanho={tamanho}
              aoTocar={() => mostrarToast(`${v} ${tamanho}`)}
            >
              {v}
            </Botao>
          ))}
        </View>
      ))}
      <Botao variante="primario" tamanho="grande" aoTocar={() => mostrarToast("Guardado")}>
        Guardar
      </Botao>
      <View style={{ flexDirection: "row", gap: espaco.medio }}>
        <Botao variante="secundario" desativado>
          Desativado
        </Botao>
        <Botao
          variante="primario"
          carregando={a}
          aoTocar={() => {
            setA(true);
            setTimeout(() => setA(false), 1500);
          }}
        >
          Carregar
        </Botao>
        <Botao variante="secundario" soIcone accessibilityLabel="Registar">
          <Plus size={18} color={tema.destaqueTexto} />
        </Botao>
        <Botao variante="perigo" soIcone tamanho="pequeno" accessibilityLabel="Apagar">
          <Trash2 size={16} color={tema.vermelho} />
        </Botao>
      </View>
      <Botao
        variante="perigo"
        aoTocar={() => {
          void confirmarAcao(
            adaptarAoIdioma("Apagar este lançamento?\nNão dá para desfazer depois."),
          ).then((ok) => mostrarToast(ok ? "Apagado" : "Cancelado"));
        }}
      >
        Confirmar apagar
      </Botao>
    </View>
  );
}
