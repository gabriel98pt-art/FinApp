import { useState, type ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { Pencil, Trash2 } from "lucide-react-native";
import { letra, espaco, useTema } from "../tema";
import { numeros } from "./base";
import MenuAcoesItem from "./MenuAcoesItem";

/** Item de lista com o menu único de ações (porte de `src/components/ItemComMenu.tsx`): a linha
 *  inteira abre Editar e Apagar numa folha, em vez de ir direto ao formulário. `extra` fica FORA
 *  da área tocável: é para o selo Pago ou Pendente das fixas, um controlo já dedicado.
 *  Sem irmãos seletores como no CSS, o fio entre itens pede-se com `fio` (todos menos o 1.º). */
export default function ItemComMenu({
  nome,
  detalhe,
  valor,
  aoEditar,
  aoExcluir,
  extra,
  fio = false,
}: {
  nome: string;
  /** Quase sempre texto, mas aceita um ícone embutido (o do débito automático em «dia N»). */
  detalhe: ReactNode;
  valor?: string;
  aoEditar: () => void;
  aoExcluir: () => void;
  extra?: ReactNode;
  /** Fio fino por cima: para todos os itens menos o primeiro. */
  fio?: boolean;
}) {
  const tema = useTema();
  const [menuAberto, setMenuAberto] = useState(false);

  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        minHeight: 54,
        borderTopWidth: fio ? 1 : 0,
        borderTopColor: tema.separador,
      }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={valor !== undefined ? `${nome}, ${valor}` : nome}
        accessibilityHint="Abre as ações"
        onPress={() => setMenuAberto(true)}
        style={{
          flex: 1,
          minHeight: 54,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <View style={{ flex: 1, gap: 1 }}>
          <Text style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: "500" }}>
            {nome}
          </Text>
          {typeof detalhe === "string" ? (
            <Text style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>{detalhe}</Text>
          ) : (
            <View style={{ flexDirection: "row", alignItems: "center", gap: espaco.pequeno }}>
              {detalhe}
            </View>
          )}
        </View>
        {valor !== undefined && (
          <Text
            style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: "600", ...numeros }}
          >
            {valor}
          </Text>
        )}
      </Pressable>
      {extra}
      <MenuAcoesItem
        aberta={menuAberto}
        aoFechar={() => setMenuAberto(false)}
        titulo={nome}
        acoes={[
          { rotulo: "Editar", Icone: Pencil, aoTocar: aoEditar },
          { rotulo: "Apagar", Icone: Trash2, aoTocar: aoExcluir, tom: "perigo" },
        ]}
      />
    </View>
  );
}
