// A folha «Tema» das Definições (lote B5 da remodelação de 01/12/2026, ver
// `docs/planos/remodelacao-definicoes-temas-copiloto.md`): uma linha por tema, com uma mini-interface
// no aspeto do tema NO MODO EM USO (claro ou escuro), o nome e o visto no atual. Tocar aplica o
// tema logo e a folha fica aberta: a app atrás é a pré-visualização ao vivo. A escolha é só do
// aparelho (`temaEscolhido.ts`), nunca da conta. Seleção ao mudar vibra (regra 10 do DESIGN.md).
import { View } from "react-native";
import { Check } from "lucide-react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import BottomSheet from "../../componentes/BottomSheet";
import Texto from "../../componentes/Texto";
import Toque from "../../componentes/Toque";
import { useLetraGrande } from "../../componentes/useLetraGrande";
import { vibrarSelecao } from "../../componentes/vibrar";
import { useIdioma } from "../../idioma/idioma";
import {
  altura,
  espaco,
  icones,
  letra,
  peso,
  raio,
  temaBase,
  temaComCores,
  useModoTema,
  useTema,
} from "../../tema";
import { OPCOES_TEMA_CORES, useTemaEscolhidoStore, type NomeTema } from "../../temaEscolhido";
import SecaoDefinicoes from "./SecaoDefinicoes";

const LARGURA_MINI = 64;
const ALTURA_MINI = 40;
const LARGURA_PILULA = 24;

/** A mini-interface de um tema: fundo com a mancha, um cartão de vidro, uma pílula no acento e um
 *  número em verde. Desenhada com as cores do próprio tema (não as do tema em uso). Só desenho: fica
 *  fora do leitor de ecrã, o nome e o estado da linha bastam. */
function MiniTema({ nome }: { nome: NomeTema }) {
  const modo = useModoTema();
  const coresApp = useCfgStore((s) => s.cfg.coresApp);
  // O Terracota veste as cores da conta, por isso a miniatura mostra-as também (`useTema` faz o mesmo).
  const base = temaBase(modo, nome);
  const t = nome === "terracota" ? temaComCores(base, modo, coresApp) : base;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: LARGURA_MINI,
        height: ALTURA_MINI,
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
          top: -ALTURA_MINI / 3,
          left: -ALTURA_MINI / 3,
          width: ALTURA_MINI,
          height: ALTURA_MINI,
          borderRadius: raio.capsula,
          backgroundColor: t.fundoMesh[0],
        }}
      />
      <View
        style={{
          width: LARGURA_MINI - espaco.margem,
          paddingVertical: espaco.pequeno,
          paddingHorizontal: espaco.rotulo,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          borderRadius: raio.interno,
          backgroundColor: t.vidroSolido,
          borderWidth: 1,
          borderColor: t.vidroContorno,
        }}
      >
        <View
          style={{
            width: LARGURA_PILULA,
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
    </View>
  );
}

export default function FolhaTema({ aberta, aoFechar }: { aberta: boolean; aoFechar: () => void }) {
  const tema = useTema();
  const { adaptar } = useIdioma();
  const letraGrande = useLetraGrande();
  const atual = useTemaEscolhidoStore((s) => s.tema);
  const definirTema = useTemaEscolhidoStore((s) => s.definirTema);

  return (
    <BottomSheet
      tituloFixo
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Tema"
      tamanho={letraGrande ? "grande" : "conteudo"}
    >
      <View accessibilityRole="radiogroup" accessibilityLabel={adaptar("Tema")}>
        <SecaoDefinicoes fundo="superficie2">
          {OPCOES_TEMA_CORES.map(({ valor, rotulo }) => {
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
                style={{
                  minHeight: altura.linhaLista,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: espaco.bloco,
                  paddingVertical: espaco.medio,
                }}
              >
                <MiniTema nome={valor} />
                <Texto
                  style={{
                    flex: 1,
                    color: ativo ? tema.destaqueTexto : tema.texto,
                    fontSize: letra.titulo,
                  }}
                >
                  {rotulo}
                </Texto>
                {ativo ? <Check size={icones.pequeno} color={tema.destaqueTexto} /> : null}
              </Toque>
            );
          })}
        </SecaoDefinicoes>
      </View>
    </BottomSheet>
  );
}
