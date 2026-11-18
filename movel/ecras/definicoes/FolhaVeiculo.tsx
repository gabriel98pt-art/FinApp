// A folha «Veículo» das Definições (P9a e P9b), porte de `pages/definicoes/FolhaVeiculo.tsx`: o
// interruptor do módulo, o tipo de veículo, a cor do Veículo e o ícone das despesas. Desligado, o
// Veículo sai da navegação e do registo rápido; nada se apaga.
//
// Diferença para a web, de propósito: com o módulo desligado a web ESCONDE o tipo, a cor e o ícone;
// aqui ficam visíveis e desligados. A folha tem a altura do conteúdo e não rola; mudar a altura com a
// folha aberta é frágil na folha nativa, e assim o tamanho nunca muda. Com letra muito grande o
// conteúdo já não cabe (a folha de conteúdo não rola e o tipo ficava fora de alcance, visto no
// simulador): passa a `grande`, que rola.
import { useState } from "react";
import { View } from "react-native";
import { useLetraGrande } from "../../componentes/useLetraGrande";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import type { TipoVeiculo } from "@partilhado/types";
import { TIPOS_VEICULO, rotuloTipoVeiculo } from "@partilhado/constants/veiculoPadrao";
import {
  corDaCategoriaVisual,
  iconeDaCategoria,
} from "@partilhado/utils/interface/categoriaVisual";
import BottomSheet from "../../componentes/BottomSheet";
import LinhaDefinicao from "../../componentes/LinhaDefinicao";
import LinhaInterruptor from "../../componentes/LinhaInterruptor";
import Seletor from "../../componentes/Seletor";
import SeletorCor from "../../componentes/SeletorCor";
import SeletorIcone from "../../componentes/SeletorIcone";
import { alternarModuloVeiculo, mudarTipoVeiculo } from "../../registo/registarDefinicoes";
import { escolherCor, escolherIconeVeiculo } from "../../registo/registarPersonalizacao";
import { espaco, letra, useTema } from "../../tema";
import { useAlteracao } from "./useAlteracao";
import Texto from "../../componentes/Texto";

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
  const cor = useAlteracao();
  const icone = useAlteracao();
  const [corAberta, setCorAberta] = useState(false);
  const [iconeAberto, setIconeAberto] = useState(false);
  const nota = { color: tema.textoSuave, fontSize: letra.corpo } as const;

  return (
    <BottomSheet
      tituloFixo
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
        <Texto style={nota}>
          Desligado, o Veículo sai da navegação e do registo rápido. Nada é apagado: voltar a ligar
          devolve tudo como estava.
        </Texto>
        <Texto style={nota}>
          A motorização decide o que o registo de abastecimento pergunta: elétrico só kWh, combustão
          só litros, híbrido os dois (um abastecimento de cada vez).
        </Texto>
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
        <LinhaDefinicao
          titulo="Cor do Veículo"
          valor={cfg.categoriaCor?.["Veículo"] ? "Personalizada" : "Padrão"}
          desativado={cor.emCurso || !cfg.showVeiculo}
          aoTocar={() => setCorAberta(true)}
        />
        {/* Só o ícone das despesas do veículo: o do abastecimento é fixo (tomada ou bomba). */}
        <LinhaDefinicao
          titulo="Ícone das despesas"
          valor={iconeDaCategoria(cfg, "Veículo") ? "Escolhido" : "Padrão"}
          desativado={icone.emCurso || !cfg.showVeiculo}
          aoTocar={() => setIconeAberto(true)}
        />
      </View>

      <SeletorCor
        aberta={corAberta}
        aoFechar={() => setCorAberta(false)}
        titulo="Cor do Veículo"
        valor={corDaCategoriaVisual(cfg, "Veículo")}
        // Veículo é uma fatia do mesmo gráfico das despesas: avisa se a cor já é de uma categoria.
        coresEmUso={cfg.categoriasDespesa.map((c) => corDaCategoriaVisual(cfg, c))}
        aoEscolher={(c) => {
          setCorAberta(false);
          void cor.alterar((uid) => escolherCor(uid, "Veículo", c));
        }}
      />
      <SeletorIcone
        aberta={iconeAberto}
        aoFechar={() => setIconeAberto(false)}
        titulo="Ícone das despesas do veículo"
        valor={iconeDaCategoria(cfg, "Veículo")}
        aoEscolher={(i) => {
          setIconeAberto(false);
          void icone.alterar((uid) => escolherIconeVeiculo(uid, i));
        }}
      />
    </BottomSheet>
  );
}
