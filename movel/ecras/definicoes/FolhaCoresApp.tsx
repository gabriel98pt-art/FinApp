// A folha «Editar cores» (P9c), porte de `components/PainelCoresApp.tsx`: os 5 acentos do app
// (destaque, positivo, negativo, alerta e roxo), POR TEMA, guardados em `cfg.coresApp`. A amostra
// e o resto do app mudam logo, porque `useTema` lê a mesma `cfg.coresApp` (a store local, sem esperar
// pelo servidor). Edita-se o tema que está em uso; para acertar o outro, troca-se de tema.
import { useState } from "react";
import { Text, View } from "react-native";
import { Palette } from "lucide-react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import type { TokenCorApp } from "@partilhado/types";
import { ROTULO_TOKEN, TOKENS_COR_APP } from "@partilhado/utils/dados/montarDefinicoes";
import Botao from "../../componentes/Botao";
import EcraSobreposto from "../../componentes/EcraSobreposto";
import SeletorCor from "../../componentes/SeletorCor";
import { useLetraGrande } from "../../componentes/useLetraGrande";
import { comOpacidade } from "../../componentes/base";
import { escolherCorApp } from "../../registo/registarPersonalizacao";
import {
  CAMPO_DO_TOKEN,
  alvo,
  coresEscolhidas,
  espaco,
  letra,
  peso,
  raio,
  terracotaDoModo,
  useModoTema,
  useTema,
  icones,
} from "../../tema";
import { useAlteracao } from "./useAlteracao";
import Texto from "../../componentes/Texto";

export default function FolhaCoresApp({
  aberta,
  aoFechar,
}: {
  aberta: boolean;
  aoFechar: () => void;
}) {
  const tema = useTema();
  const modo = useModoTema();
  const letraGrande = useLetraGrande();
  const coresApp = useCfgStore((s) => s.cfg.coresApp);
  const gravar = useAlteracao();
  const [editando, setEditando] = useState<TokenCorApp | null>(null);
  const escolhidas = coresEscolhidas(coresApp, modo);
  // As cores aparecem como texto sobre os dois fundos de cartão: é contra eles que se mede.
  const terracota = terracotaDoModo(modo);
  const fundos = [terracota.superficie, terracota.superficie2];

  /** Fechar a folha fecha também a grelha de cores que ela abre. */
  function fechar() {
    setEditando(null);
    aoFechar();
  }

  function escolher(cor: string | null) {
    if (!editando) return;
    const token = editando;
    setEditando(null);
    void gravar.alterar((uid) => escolherCorApp(uid, modo, token, cor));
  }

  return (
    <EcraSobreposto
      tituloFixo
      aberta={aberta}
      aoFechar={fechar}
      titulo="Editar cores"
      tamanho={letraGrande ? "grande" : "conteudo"}
    >
      <View style={{ gap: espaco.bloco, paddingBottom: espaco.margem }}>
        {/* Amostra só ilustrativa: lê o tema, por isso muda sozinha ao escolher. */}
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            alignItems: "center",
            gap: espaco.medio,
            paddingVertical: espaco.bloco,
            paddingHorizontal: espaco.bloco,
            borderRadius: raio.cartao,
            backgroundColor: tema.superficie2,
          }}
        >
          <Texto
            style={{
              backgroundColor: tema.destaque,
              color: tema.sobreDestaque,
              borderRadius: raio.capsula,
              overflow: "hidden",
              paddingVertical: espaco.pequeno,
              paddingHorizontal: espaco.bloco,
              fontSize: letra.corpo,
              fontWeight: peso.forte,
            }}
          >
            Selecionado
          </Texto>
          <Text style={{ color: tema.verde, fontSize: letra.corpo, fontWeight: peso.forte }}>
            + € 120,00
          </Text>
          <Text style={{ color: tema.vermelho, fontSize: letra.corpo, fontWeight: peso.forte }}>
            − € 80,00
          </Text>
          <Texto
            style={{
              color: tema.amarelo,
              borderWidth: 1,
              borderColor: comOpacidade(tema.amarelo, 0.4),
              borderRadius: raio.capsula,
              overflow: "hidden",
              paddingVertical: espaco.pequeno,
              paddingHorizontal: espaco.selo,
              fontSize: letra.rotulo,
              fontWeight: peso.forte,
            }}
          >
            Atenção
          </Texto>
          <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: tema.roxo }} />
        </View>

        <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
          Vale para o tema {modo === "dark" ? "escuro" : "claro"}. Para acertar o outro, troque de
          tema e abra este painel de novo.
        </Texto>

        <View>
          {TOKENS_COR_APP.map((token) => (
            <View
              key={token}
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
                  backgroundColor: tema[CAMPO_DO_TOKEN[token]],
                  borderWidth: 1,
                  borderColor: tema.contorno,
                }}
              />
              <Texto
                style={{
                  flex: 1,
                  color: tema.texto,
                  fontSize: letra.corpo,
                  fontWeight: peso.medio,
                }}
              >
                {ROTULO_TOKEN[token]}
              </Texto>
              {escolhidas[token] !== undefined && (
                <Texto
                  style={{ color: tema.textoSuave, fontSize: letra.rotulo, fontWeight: peso.forte }}
                >
                  personalizada
                </Texto>
              )}
              <Botao
                variante="neutro"
                tamanho="pequeno"
                soIcone
                style={{ alignSelf: "center" }}
                desativado={gravar.emCurso}
                accessibilityLabel={`Cor de ${ROTULO_TOKEN[token]}`}
                aoTocar={() => setEditando(token)}
              >
                <Palette size={icones.pequeno} color={tema.texto} />
              </Botao>
            </View>
          ))}
        </View>
      </View>

      <SeletorCor
        aberta={editando !== null}
        aoFechar={() => setEditando(null)}
        titulo={editando ? `Cor de ${ROTULO_TOKEN[editando]}` : "Cor"}
        valor={editando ? (escolhidas[editando] ?? "") : ""}
        aoEscolher={escolher}
        corDeFundo={fundos}
      />
    </EcraSobreposto>
  );
}
