import { useState, type ReactNode } from "react";
import { View } from "react-native";
import { Pencil, Trash2 } from "lucide-react-native";
import { letra, espaco, useTema, peso, altura } from "../tema";
import { numeros } from "./base";
import MenuAcoesItem, { type AcaoItem } from "./MenuAcoesItem";
import { useLetraGrande } from "./useLetraGrande";
import Toque from "./Toque";
import Texto from "./Texto";
import { adaptarAoIdioma } from "../idioma/idioma";

type PropsComuns = {
  nome: string;
  /** Quase sempre texto, mas aceita um ícone embutido (o do débito automático em «dia N»). */
  detalhe: ReactNode;
  valor?: string;
  extra?: ReactNode;
  /** Fio fino por cima: para todos os itens menos o 1.º. */
  fio?: boolean;
  /** O que o leitor de ecrã diz da linha, quando o nome e o valor não chegam (o detalhe também). */
  rotuloLido?: string;
};

/** Ou a linha só se lê (sem handlers), ou abre o menu e os DOIS handlers são obrigatórios: assim
 *  nenhum ecrã com menu fica sem Editar ou sem Apagar por esquecimento. */
type Props = PropsComuns &
  (
    | {
        somenteLeitura: true;
        /** O `extra` é um botão (marcar como paga): fica fora do bloco lido da linha, que então
         *  não o inclui, para o leitor de ecrã o poder focar e tocar. */
        extraTocavel?: boolean;
        edicaoDireta?: never;
        aoEditar?: never;
        aoExcluir?: never;
        acaoExtra?: never;
      }
    | {
        somenteLeitura?: false;
        extraTocavel?: never;
        /** Quando `true`, tocar na linha abre direto o cartão de edição (sem menu intermédio). */
        edicaoDireta?: boolean;
        aoEditar: () => void;
        aoExcluir: () => void;
        /** Uma ação a mais no menu, ENTRE Editar e Apagar (ex.: «Registar receita»). */
        acaoExtra?: AcaoItem;
      }
  );

/** Item de lista com o menu único de ações (porte de `src/components/ItemComMenu.tsx`): a linha
 *  inteira abre Editar e Apagar numa folha, em vez de ir direto ao formulário. `extra` fica FORA
 *  da área tocável: é para o selo Pago ou Pendente das fixas, um controlo já dedicado.
 *  Sem irmãos seletores como no CSS, o fio entre itens pede-se com `fio` (todos menos o 1.º).
 *
 *  `somenteLeitura` (P8a): a linha só se lê. Não é tocável, não abre menu nenhum e o leitor de
 *  ecrã diz `rotuloLido` (a linha inteira, com o selo `extra` incluído) ou, sem ele, o nome e o
 *  valor. Com `extraTocavel` (P8c, as fixas do Veículo) o `extra` é um botão e fica fora do bloco
 *  lido. `rotuloLido` também vale na linha com menu (o nome acessível do botão da linha). */
export default function ItemComMenu(props: Props) {
  const { nome, detalhe, valor, extra, fio = false } = props;
  const tema = useTema();
  const letraGrande = useLetraGrande();
  const [menuAberto, setMenuAberto] = useState(false);
  const texto = (
    <>
      <View style={letraGrande ? { gap: espaco.fino } : { flex: 1, gap: espaco.fino }}>
        <Texto literal style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.leve }}>
          {nome}
        </Texto>
        {typeof detalhe === "string" ? (
          <Texto literal style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
            {detalhe}
          </Texto>
        ) : (
          <View style={{ flexDirection: "row", alignItems: "center", gap: espaco.pequeno }}>
            {detalhe}
          </View>
        )}
      </View>
      {valor !== undefined && (
        <Texto
          literal
          style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.medio, ...numeros }}
        >
          {valor}
        </Texto>
      )}
    </>
  );
  // Com letra muito grande o valor fica por baixo do nome, que assim não parte a meio da palavra, e o
  // `extra` (o selo das fixas) por baixo de tudo, em vez de lhe roubar a largura.
  const estiloContentor = {
    flexDirection: letraGrande ? "column" : "row",
    alignItems: letraGrande ? "flex-start" : "center",
    gap: letraGrande ? espaco.fino : espaco.bloco,
    minHeight: altura.linhaLista,
  } as const;
  const estiloLinha = {
    ...(letraGrande ? { alignSelf: "stretch" as const } : { flex: 1 }),
    minHeight: altura.linhaLista,
    flexDirection: letraGrande ? "column" : "row",
    alignItems: letraGrande ? "flex-start" : "center",
    justifyContent: letraGrande ? "center" : "space-between",
    gap: letraGrande ? espaco.fino : espaco.bloco,
  } as const;

  const rotulo = props.rotuloLido ?? (valor !== undefined ? `${nome}, ${valor}` : nome);

  if (props.somenteLeitura) {
    const tocavel = props.extraTocavel === true;
    return (
      <View
        accessible={!tocavel}
        accessibilityLabel={tocavel ? undefined : rotulo}
        style={{
          ...estiloContentor,
          borderTopWidth: fio ? 1 : 0,
          borderTopColor: tema.separador,
        }}
      >
        <View
          accessible={tocavel}
          accessibilityLabel={tocavel ? rotulo : undefined}
          style={estiloLinha}
        >
          {texto}
        </View>
        {extra}
      </View>
    );
  }

  const direto = props.edicaoDireta === true;

  return (
    <View
      style={{
        ...estiloContentor,
        borderTopWidth: fio ? 1 : 0,
        borderTopColor: tema.separador,
      }}
    >
      <Toque
        resposta="fundo"
        accessibilityRole="button"
        accessibilityLabel={rotulo}
        accessibilityHint={adaptarAoIdioma(direto ? "Abre a edição" : "Abre as ações")}
        onPress={() => (direto ? props.aoEditar() : setMenuAberto(true))}
        style={estiloLinha}
      >
        {texto}
      </Toque>
      {extra}
      {!direto && (
        <MenuAcoesItem
          aberta={menuAberto}
          aoFechar={() => setMenuAberto(false)}
          titulo={nome}
          acoes={[
            { rotulo: "Editar", Icone: Pencil, aoTocar: props.aoEditar },
            ...(props.acaoExtra ? [props.acaoExtra] : []),
            { rotulo: "Apagar", Icone: Trash2, aoTocar: props.aoExcluir, tom: "perigo" },
          ]}
        />
      )}
    </View>
  );
}
