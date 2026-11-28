// Os locais de abastecimento da aba Abastecimentos (P8d): as pílulas, cada uma com um menu
// (Renomear, Apagar), e por baixo o campo «Nome (ex. Galp Matosinhos)» com «Registar». Porte do
// bloco «Locais de abastecimento» de `pages/Veiculo.tsx` (`ChipComMenu` e o formulário). Quem
// decide e grava são `registo/acoesVeiculo.ts` e `registo/registarVeiculo.ts`; aqui só se mostra e
// se pede. O campo só se esvazia quando o pedido seguiu: numa recusa o texto fica para corrigir.
import { useRef, useState } from "react";
import { Text, View } from "react-native";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react-native";
import Botao from "../../componentes/Botao";
import MenuAcoesItem from "../../componentes/MenuAcoesItem";
import { alvo, espaco, letra, raio, useTema, peso, icones } from "../../tema";
import CampoTexto from "../../componentes/CampoTexto";
import Toque from "../../componentes/Toque";
import Texto from "../../componentes/Texto";
import { adaptarAoIdioma } from "../../idioma/idioma";

/** Uma pílula de local: o nome e as reticências, tudo um botão de 44 que abre o menu. */
function PilulaLocal({
  nome,
  aoRenomear,
  aoApagar,
}: {
  nome: string;
  aoRenomear: () => void;
  aoApagar: () => void;
}) {
  const tema = useTema();
  const [menuAberto, setMenuAberto] = useState(false);
  return (
    <>
      <Toque
        resposta="fundo"
        accessibilityRole="button"
        accessibilityLabel={`Ações de ${nome}`}
        accessibilityHint={adaptarAoIdioma("Abre as ações")}
        onPress={() => setMenuAberto(true)}
        style={{
          minHeight: alvo,
          flexDirection: "row",
          alignItems: "center",
          gap: espaco.medio,
          paddingLeft: espaco.bloco,
          paddingRight: espaco.medio,
          borderRadius: raio.capsula,
          backgroundColor: tema.superficie2,
        }}
      >
        <Text style={{ color: tema.texto, fontSize: letra.corpo }}>{nome}</Text>
        <MoreHorizontal size={icones.pequeno} color={tema.textoSuave} />
      </Toque>
      <MenuAcoesItem
        aberta={menuAberto}
        aoFechar={() => setMenuAberto(false)}
        titulo={nome}
        acoes={[
          { rotulo: "Renomear", Icone: Pencil, aoTocar: aoRenomear },
          { rotulo: "Apagar", Icone: Trash2, aoTocar: aoApagar, tom: "perigo" },
        ]}
      />
    </>
  );
}

export default function BlocoLocais({
  locais,
  aoRenomear,
  aoApagar,
  aoRegistar,
}: {
  locais: string[];
  aoRenomear: (nome: string) => void;
  aoApagar: (nome: string) => void;
  /** Regista o local escrito; devolve `true` se o pedido seguiu (o campo esvazia-se). */
  aoRegistar: (nome: string) => Promise<boolean>;
}) {
  const tema = useTema();
  const [texto, setTexto] = useState("");
  const [registando, setRegistando] = useState(false);
  // Um segundo toque antes de o primeiro acabar não pede outra vez.
  const emCurso = useRef(false);

  async function registar() {
    if (emCurso.current) return;
    emCurso.current = true;
    setRegistando(true);
    try {
      if (await aoRegistar(texto)) setTexto("");
    } finally {
      emCurso.current = false;
      setRegistando(false);
    }
  }

  return (
    <View style={{ gap: espaco.medio }}>
      <Texto
        accessibilityRole="header"
        style={{ color: tema.textoSuave, fontSize: letra.rotulo, fontWeight: peso.medio }}
      >
        Locais de abastecimento
      </Texto>
      {locais.length > 0 && (
        <View
          testID="locais-veiculo"
          style={{ flexDirection: "row", flexWrap: "wrap", gap: espaco.medio }}
        >
          {locais.map((l) => (
            <PilulaLocal
              key={l}
              nome={l}
              aoRenomear={() => aoRenomear(l)}
              aoApagar={() => aoApagar(l)}
            />
          ))}
        </View>
      )}
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: espaco.medio }}>
        <CampoTexto
          rotulo="Nome do local de abastecimento"
          rotuloOculto
          placeholder="Nome (ex. Galp Matosinhos)"
          value={texto}
          onChangeText={setTexto}
          editable={!registando}
        />
        <Botao
          variante="neutro"
          tamanho="pequeno"
          carregando={registando}
          aoTocar={() => void registar()}
        >
          Registar
        </Botao>
      </View>
    </View>
  );
}
