// A folha «Tema» das Definições (lotes B5 e T3, ver `docs/planos/temas-12-modo-fixo.md`): duas secções,
// «Claros» e «Escuros», cada uma numa grelha de 3 colunas (2 com letra grande), com a mini-interface
// de cada tema (no aspeto do próprio tema, que é claro ou escuro) e o nome por baixo. O escolhido leva
// um aro e um visto (nunca só a cor). Tocar aplica o tema logo e a folha fica aberta: a app atrás é a
// pré-visualização ao vivo. A escolha é só do aparelho (`temaEscolhido.ts`), nunca da conta.
// Seleção ao mudar vibra (regra 10 do DESIGN.md).
import { View } from "react-native";
import { Check } from "lucide-react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import EcraSobreposto from "../../componentes/EcraSobreposto";
import Texto from "../../componentes/Texto";
import Toque from "../../componentes/Toque";
import { useLetraGrande } from "../../componentes/useLetraGrande";
import { vibrarSelecao } from "../../componentes/vibrar";
import { useIdioma } from "../../idioma/idioma";
import { alvo, espaco, icones, letra, peso, raio, temaComCoresDaConta, useTema } from "../../tema";
import { OPCOES_TEMA_CORES, useTemaEscolhidoStore, type NomeTema } from "../../temaEscolhido";

const PROPORCAO_MINI = 104 / 72;
const ARO = 2;
const LADO_VISTO = 20;

/** A mini-interface de um tema: fundo com 2 manchas nos cantos, um cartão de vidro com uma pílula no
 *  acento, o «12» em verde e um traço de texto suave. Desenhada com as cores do próprio tema (não as do
 *  tema em uso). Só desenho: fica fora do leitor de ecrã, o nome e o estado do radio bastam. */
function MiniTema({ nome, escolhido }: { nome: NomeTema; escolhido: boolean }) {
  const tema = useTema();
  const coresApp = useCfgStore((s) => s.cfg.coresApp);
  // Os dois Terracota vestem as cores da conta, por isso a miniatura mostra-as também (`useTema` faz o mesmo).
  const t = temaComCoresDaConta(nome, coresApp);
  // O aro e o visto usam o acento gráfico do tema em uso (igual ao destaque, mais escuro só onde o
  // destaque não dá 3:1 contra a folha).
  const aro = tema.acentoGrafico;
  return (
    <View
      testID={`mini:${nome}`}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: "100%",
        aspectRatio: PROPORCAO_MINI,
        borderRadius: raio.pequeno + ARO,
        borderWidth: ARO,
        borderColor: escolhido ? aro : "transparent",
        padding: 0,
      }}
    >
      <View
        style={{
          flex: 1,
          borderRadius: raio.pequeno,
          backgroundColor: t.fundo,
          borderWidth: 1,
          borderColor: t.contorno,
          overflow: "hidden",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <View
          style={{
            position: "absolute",
            top: -espaco.margem,
            left: -espaco.margem,
            width: "55%",
            aspectRatio: 1,
            borderRadius: raio.capsula,
            backgroundColor: t.fundoMesh[0],
          }}
        />
        <View
          style={{
            position: "absolute",
            bottom: -espaco.margem,
            right: -espaco.margem,
            width: "55%",
            aspectRatio: 1,
            borderRadius: raio.capsula,
            backgroundColor: t.fundoMesh[2],
          }}
        />
        <View
          style={{
            width: "74%",
            gap: espaco.pequeno,
            paddingVertical: espaco.rotulo,
            paddingHorizontal: espaco.rotulo,
            borderRadius: raio.interno,
            backgroundColor: t.vidroSolido,
            borderWidth: 1,
            borderColor: t.vidroContorno,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <View
              style={{
                width: "50%",
                height: espaco.medio,
                borderRadius: raio.capsula,
                backgroundColor: t.destaque,
              }}
            />
            <Texto
              literal
              allowFontScaling={false}
              style={{ color: t.verde, fontSize: letra.micro, fontWeight: peso.forte }}
            >
              12
            </Texto>
          </View>
          <View
            style={{
              width: "70%",
              height: espaco.pequeno,
              borderRadius: raio.capsula,
              backgroundColor: t.textoSuave,
            }}
          />
        </View>
        <View
          style={{
            marginTop: espaco.pequeno,
            width: "66%",
            paddingVertical: espaco.fino,
            paddingHorizontal: espaco.rotulo,
            borderRadius: raio.capsula,
            backgroundColor: t.vidroSolido,
            borderWidth: 1,
            borderColor: t.contorno,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <View
            style={{
              width: "34%",
              height: 5,
              borderRadius: raio.capsula,
              backgroundColor: t.abaAtiva,
            }}
          />
          <View
            style={{
              width: 7,
              height: 7,
              borderRadius: raio.capsula,
              backgroundColor: t.destaque,
            }}
          />
          <View
            style={{
              width: "22%",
              height: 4,
              borderRadius: raio.capsula,
              backgroundColor: t.textoSuave,
            }}
          />
        </View>
      </View>
      {escolhido ? (
        <View
          testID={`visto:${nome}`}
          style={{
            position: "absolute",
            top: -espaco.rotulo,
            right: -espaco.rotulo,
            width: LADO_VISTO,
            height: LADO_VISTO,
            borderRadius: raio.capsula,
            backgroundColor: aro,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Check size={icones.pequeno} color={tema.sobreDestaque} />
        </View>
      ) : null}
    </View>
  );
}

/** Uma secção («Claros» ou «Escuros»): o título e a grelha. As duas têm 6 temas, por isso a última
 *  linha nunca fica a meio (3 colunas: 2 linhas; letra grande, 2 colunas: 3 linhas). */
function SecaoTemas({
  titulo,
  modo,
  colunas,
}: {
  titulo: string;
  modo: "claro" | "escuro";
  colunas: 2 | 3;
}) {
  const tema = useTema();
  const { adaptar } = useIdioma();
  const atual = useTemaEscolhidoStore((s) => s.tema);
  const definirTema = useTemaEscolhidoStore((s) => s.definirTema);
  return (
    <View style={{ gap: espaco.medio }}>
      <Texto
        accessibilityRole="header"
        style={{
          color: tema.textoSuave,
          fontSize: letra.rotulo,
          fontWeight: peso.forte,
          paddingHorizontal: espaco.pequeno,
        }}
      >
        {titulo}
      </Texto>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          justifyContent: "space-between",
          rowGap: espaco.bloco,
        }}
      >
        {OPCOES_TEMA_CORES.filter((o) => o.modo === modo).map(({ valor, rotulo }) => {
          const ativo = atual === valor;
          return (
            <Toque
              key={valor}
              resposta="fundo"
              accessibilityRole="radio"
              accessibilityLabel={adaptar(rotulo)}
              accessibilityState={{ checked: ativo }}
              // Tocar no atual não repete a escolha nem vibra.
              onPress={() => {
                if (ativo) return;
                definirTema(valor);
                vibrarSelecao();
              }}
              style={{ width: colunas === 3 ? "31%" : "47%", gap: espaco.rotulo, minHeight: alvo }}
            >
              <MiniTema nome={valor} escolhido={ativo} />
              <Texto
                numberOfLines={2}
                style={{
                  color: ativo ? tema.destaqueTexto : tema.texto,
                  fontSize: letra.rotulo,
                  fontWeight: ativo ? peso.forte : peso.normal,
                  textAlign: "center",
                }}
              >
                {rotulo}
              </Texto>
            </Toque>
          );
        })}
      </View>
    </View>
  );
}

export default function FolhaTema({ aberta, aoFechar }: { aberta: boolean; aoFechar: () => void }) {
  const { adaptar } = useIdioma();
  const colunas = useLetraGrande() ? 2 : 3;
  return (
    <EcraSobreposto
      tituloFixo
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Tema"
      // Sempre a folha que rola: 2 cabeçalhos e 4 linhas de miniaturas cortavam os Escuros num iPhone
      // pequeno, e uma folha «conteudo» não rola.
      tamanho="grande"
    >
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={adaptar("Tema")}
        style={{ gap: espaco.secao }}
      >
        <SecaoTemas titulo="Claros" modo="claro" colunas={colunas} />
        <SecaoTemas titulo="Escuros" modo="escuro" colunas={colunas} />
      </View>
    </EcraSobreposto>
  );
}
