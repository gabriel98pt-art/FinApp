// A folha «Opções do veículo» das Definições (P9a e P9b; redesenhada a 01/12/2026, lote A1): a
// motorização (3 linhas com visto, grava ao tocar), a cor do Veículo e o ícone das despesas. O
// interruptor do módulo ficou nas Definições e a folha só se abre com ele ligado. A altura nunca
// muda com o estado (mudá-la com a folha aberta é frágil na folha nativa); com letra muito grande
// o conteúdo já não cabe numa folha que não rola e passa a `grande`, que rola.
import { useState } from "react";
import { View } from "react-native";
import { Check } from "lucide-react-native";
import { useLetraGrande } from "../../componentes/useLetraGrande";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { TIPOS_VEICULO } from "@partilhado/constants/veiculoPadrao";
import {
  corDaCategoriaVisual,
  iconeDaCategoria,
} from "@partilhado/utils/interface/categoriaVisual";
import EcraSobreposto from "../../componentes/EcraSobreposto";
import LinhaDefinicao from "../../componentes/LinhaDefinicao";
import SeletorCor from "../../componentes/SeletorCor";
import SeletorIcone from "../../componentes/SeletorIcone";
import Texto from "../../componentes/Texto";
import Toque from "../../componentes/Toque";
import { useIdioma } from "../../idioma/idioma";
import { mudarTipoVeiculo } from "../../registo/registarDefinicoes";
import { escolherCor, escolherIconeVeiculo } from "../../registo/registarPersonalizacao";
import { alvo, espaco, icones, letra, useTema } from "../../tema";
import SecaoDefinicoes from "./SecaoDefinicoes";
import { useAlteracao } from "./useAlteracao";

export default function FolhaVeiculo({
  aberta,
  aoFechar,
}: {
  aberta: boolean;
  aoFechar: () => void;
}) {
  const tema = useTema();
  const { adaptar } = useIdioma();
  const letraGrande = useLetraGrande();
  const cfg = useCfgStore((s) => s.cfg);
  const tipo = useAlteracao();
  const cor = useAlteracao();
  const icone = useAlteracao();
  const [corAberta, setCorAberta] = useState(false);
  const [iconeAberto, setIconeAberto] = useState(false);
  // Se outro aparelho desligar o módulo com a folha aberta, as opções ficam à vista e apagadas.
  const desligado = !cfg.showVeiculo;

  return (
    <EcraSobreposto
      tituloFixo
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Opções do veículo"
      tamanho={letraGrande ? "grande" : "conteudo"}
    >
      <View style={{ gap: espaco.secao }}>
        <SecaoDefinicoes
          titulo="Motorização"
          fundo="superficie2"
          rodape="Decide o que o abastecimento pergunta: kWh, litros ou os dois."
        >
          {TIPOS_VEICULO.map((t) => {
            const ativa = cfg.tipoVeiculo === t.valor;
            const inativa = tipo.emCurso || desligado;
            return (
              <Toque
                key={t.valor}
                resposta="fundo"
                accessibilityRole="radio"
                accessibilityLabel={adaptar(t.rotulo)}
                accessibilityState={{ checked: ativa, disabled: inativa }}
                disabled={inativa}
                // Tocar na atual não grava o mesmo valor outra vez.
                onPress={() => {
                  if (!ativa) void tipo.alterar((uid) => mudarTipoVeiculo(uid, t.valor));
                }}
                style={{
                  minHeight: alvo,
                  flexDirection: "row",
                  alignItems: "center",
                  gap: espaco.bloco,
                  paddingVertical: espaco.medio,
                  opacity: inativa ? 0.5 : 1,
                }}
              >
                <Texto
                  style={{
                    flex: 1,
                    color: ativa ? tema.destaqueTexto : tema.texto,
                    fontSize: letra.titulo,
                  }}
                >
                  {t.rotulo}
                </Texto>
                {ativa ? <Check size={icones.pequeno} color={tema.destaqueTexto} /> : null}
              </Toque>
            );
          })}
        </SecaoDefinicoes>

        <SecaoDefinicoes fundo="superficie2">
          <LinhaDefinicao
            titulo="Cor do Veículo"
            valor={cfg.categoriaCor?.["Veículo"] ? "Personalizada" : "Padrão"}
            desativado={cor.emCurso || desligado}
            aoTocar={() => setCorAberta(true)}
          />
          {/* Só o ícone das despesas do veículo: o do abastecimento é fixo (tomada ou bomba). */}
          <LinhaDefinicao
            titulo="Ícone das despesas"
            valor={iconeDaCategoria(cfg, "Veículo") ? "Escolhido" : "Padrão"}
            desativado={icone.emCurso || desligado}
            aoTocar={() => setIconeAberto(true)}
          />
        </SecaoDefinicoes>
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
    </EcraSobreposto>
  );
}
