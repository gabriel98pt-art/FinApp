// A folha «Cor do botão flutuante» (P9b), porte de `pages/definicoes/FolhaCorBotao.tsx`: a cor de
// Despesa, Receita e Veículo. Não é um campo novo: estes três nomes entram no mesmo `categoriaCor`
// das categorias (a do Veículo é a mesma de «Veículo › Cor do Veículo»). O texto é o da web, mesmo
// que o botão seja sempre preto ou creme e a cor só apareça no menu Novo lançamento e no registo
// rápido (pergunta 46 em `docs/planos/perguntas-ao-gabriel.md`: não se corrige agora).
import { useState } from "react";
import { Text, View } from "react-native";
import { Palette } from "lucide-react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { PAGINAS_COR_BOTAO } from "@partilhado/utils/dados/montarDefinicoes";
import { corDaCategoriaVisual } from "@partilhado/utils/interface/categoriaVisual";
import Botao from "../../componentes/Botao";
import EcraSobreposto from "../../componentes/EcraSobreposto";
import SeletorCor from "../../componentes/SeletorCor";
import { useLetraGrande } from "../../componentes/useLetraGrande";
import { escolherCor } from "../../registo/registarPersonalizacao";
import { alvo, espaco, letra, useTema, peso, icones } from "../../tema";
import { useAlteracao } from "./useAlteracao";
import Texto from "../../componentes/Texto";

export default function FolhaCorBotao({
  aberta,
  aoFechar,
}: {
  aberta: boolean;
  aoFechar: () => void;
}) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  const cfg = useCfgStore((s) => s.cfg);
  const gravar = useAlteracao();
  const [corDe, setCorDe] = useState<string | null>(null);

  function escolher(cor: string | null) {
    if (!corDe) return;
    const alvoDaCor = corDe;
    setCorDe(null);
    void gravar.alterar((uid) => escolherCor(uid, alvoDaCor, cor));
  }

  return (
    <EcraSobreposto
      tituloFixo
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Cor do botão flutuante"
      tamanho={letraGrande ? "grande" : "conteudo"}
    >
      <View style={{ gap: espaco.medio, paddingBottom: espaco.margem }}>
        <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
          {/* A web diz «azul do app»; aqui o botão fica na cor de destaque (`tema.destaque`). */}O
          botão de registo rápido veste esta cor quando está na página. Nas outras fica na cor de
          destaque da app.
        </Texto>
        {PAGINAS_COR_BOTAO.map((nome) => (
          <View
            key={nome}
            style={{
              minHeight: alvo,
              flexDirection: "row",
              alignItems: "center",
              gap: espaco.bloco,
            }}
          >
            <View
              accessibilityElementsHidden
              importantForAccessibility="no-hide-descendants"
              style={{
                width: 30,
                height: 30,
                borderRadius: 15,
                backgroundColor: corDaCategoriaVisual(cfg, nome),
                borderWidth: 1,
                borderColor: tema.contorno,
              }}
            />
            <Text
              style={{ flex: 1, color: tema.texto, fontSize: letra.titulo, fontWeight: peso.medio }}
            >
              {nome}
            </Text>
            <Botao
              variante="neutro"
              tamanho="pequeno"
              soIcone
              style={{ alignSelf: "center" }}
              desativado={gravar.emCurso}
              accessibilityLabel={`Cor do botão em ${nome}`}
              aoTocar={() => setCorDe(nome)}
            >
              <Palette size={icones.pequeno} color={tema.texto} />
            </Botao>
          </View>
        ))}
      </View>

      <SeletorCor
        aberta={corDe !== null}
        aoFechar={() => setCorDe(null)}
        titulo={corDe ? `Cor do botão em ${corDe}` : "Cor"}
        valor={corDe ? (cfg.categoriaCor?.[corDe] ?? "") : ""}
        aoEscolher={escolher}
      />
    </EcraSobreposto>
  );
}
