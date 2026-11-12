// A folha «Veículo» das Definições (P9a), porte de `pages/definicoes/FolhaVeiculo.tsx` sem a cor e
// o ícone (P9b): o interruptor do módulo e o tipo de veículo. Desligado, o Veículo sai da
// navegação e do registo rápido; nada se apaga.
//
// Diferença para a web, de propósito: com o módulo desligado a web ESCONDE o tipo de veículo; aqui
// fica visível e desligado. A folha tem a altura do conteúdo e não rola; mudar a altura com a
// folha aberta é frágil na folha nativa, e assim o tamanho nunca muda. Com letra muito grande o
// conteúdo já não cabe (a folha de conteúdo não rola e o tipo ficava fora de alcance, visto no
// simulador): passa a `grande`, que rola.
import { Text, View } from "react-native";
import { useLetraGrande } from "../../componentes/useLetraGrande";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import type { TipoVeiculo } from "@partilhado/types";
import { TIPOS_VEICULO, rotuloTipoVeiculo } from "@partilhado/constants/veiculoPadrao";
import BottomSheet from "../../componentes/BottomSheet";
import LinhaDefinicao from "../../componentes/LinhaDefinicao";
import LinhaInterruptor from "../../componentes/LinhaInterruptor";
import Seletor from "../../componentes/Seletor";
import { alternarModuloVeiculo, mudarTipoVeiculo } from "../../registo/registarDefinicoes";
import { espaco, letra, useTema } from "../../tema";
import { useAlteracao } from "./useAlteracao";

export default function FolhaVeiculo({
  aberta,
  aoFechar,
}: {
  aberta: boolean;
  aoFechar: () => void;
}) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  const cfg = useCfgStore((s) => s.cfg);
  const modulo = useAlteracao();
  const tipo = useAlteracao();
  const nota = { color: tema.textoSuave, fontSize: letra.corpo } as const;

  return (
    <BottomSheet
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Veículo"
      tamanho={letraGrande ? "grande" : "conteudo"}
    >
      <View style={{ gap: espaco.bloco, paddingBottom: espaco.margem }}>
        <LinhaInterruptor
          titulo="Módulo Veículo"
          ligado={cfg.showVeiculo}
          desativado={modulo.emCurso}
          aoAlternar={() => void modulo.alterar((uid) => alternarModuloVeiculo(uid))}
        />
        <Text style={nota}>
          Desligado, o Veículo sai da navegação e do registo rápido. Nada é apagado: voltar a ligar
          devolve tudo como estava.
        </Text>
        <Text style={nota}>
          A motorização decide o que o registo de abastecimento pergunta: elétrico só kWh, combustão
          só litros, híbrido os dois (um abastecimento de cada vez).
        </Text>
        <LinhaDefinicao
          titulo="Tipo de veículo"
          controlo={
            <Seletor
              variante="inline"
              rotulo="Tipo de veículo"
              valor={cfg.tipoVeiculo}
              opcoes={TIPOS_VEICULO.map((t) => t.valor)}
              rotuloOpcao={(v) => rotuloTipoVeiculo(v as TipoVeiculo)}
              aoMudar={(v) => void tipo.alterar((uid) => mudarTipoVeiculo(uid, v))}
              desativado={tipo.emCurso || !cfg.showVeiculo}
            />
          }
        />
      </View>
    </BottomSheet>
  );
}
