// A folha de uma semana do TVDE (P8e), a mesma para registar e editar: porte do `FormSemana` de
// `pages/Tvde.tsx`, com os campos pela ordem e os textos da web (os sete campos de euros, Horas,
// Viagens e % frota). Um só primário («Guardar semana»); ao editar, «Apagar semana» (perigo) no fim:
// não pergunta por cima da folha, pede ao ecrã (`aoPedirApagar`), que fecha esta folha e só depois
// de ela sair faz a pergunta (um alerta por cima de uma folha aberta falha no iOS). O que a folha
// é (registar ou editar a semana `n`) fixa-se ao abrir, e a semana a registar é uma que NÃO existe
// na conta nesse instante.
//
// A recarga própria traz a SUGESTÃO das cargas do veículo dessa semana, só numa semana nova ou num
// campo em falta numa semana antiga (nunca substitui um valor guardado, nem um 0); com o veículo
// por carregar não há sugestão e o campo começa vazio, com uma nota curta. O `teste` da semana
// mantém-se (não há controlo para o mudar, como na web). Quem valida e grava é
// `registo/registarTvde.ts`. Horas, viagens e % frota só aceitam um número escrito normalmente.
import { useRef, useState } from "react";
import { Keyboard, Pressable, Text, View } from "react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useTvdeStore } from "@partilhado/stores/tvdeStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import {
  CAMPOS_DINHEIRO_SEMANA,
  valoresIniciaisDaSemana,
  type CamposSemana,
} from "@partilhado/utils/tvde-e-veiculo/montarSemanaTvde";
import { recargaPropriaDaSemana, rotuloDaSemana } from "@partilhado/utils/tvde-e-veiculo/tvde";
import { eurTvde } from "@partilhado/utils/tvde-e-veiculo/textosTvde";
import Botao from "../../componentes/Botao";
import BottomSheet from "../../componentes/BottomSheet";
import CampoTexto from "../../componentes/CampoTexto";
import { useGravacaoDaFolha } from "../../componentes/useGravacaoDaFolha";
import { useLetraGrande } from "../../componentes/useLetraGrande";
import { guardarSemana } from "../../registo/registarTvde";
import { espaco, letra, useTema } from "../../tema";
import AvisoGuardado from "../planeamento/AvisoGuardado";
import CampoEuros from "./CampoEuros";

export const NOTA_RECEITA_REGISTADA = "A receita já registada não muda: desfaça e registe de novo.";

const camposVazios = (): CamposSemana => ({
  valores: { fat: null, port: null, alu: null, recF: null, extra: null, gorj: null, recP: null },
  horas: "",
  viag: "",
  pct: "",
  teste: false,
});

export default function FolhaSemana({
  aberta,
  n,
  aoFechar,
  aoPedirApagar,
}: {
  aberta: boolean;
  /** A semana a registar ou editar. Fixa-se ao abrir. */
  n: number;
  aoFechar: () => void;
  /** «Apagar semana»: o ecrã faz a pergunta e apaga depois de esta folha sair. */
  aoPedirApagar: (n: number) => void;
}) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  const dados = useTvdeStore((s) => s.dados);
  const cargas = useVeiculoStore((s) => s.dados.cargas);
  const veiculoPronto = useVeiculoStore((s) => s.carregado && !s.erro);
  const discreto = useCfgStore((s) => s.cfg.modoDiscreto);
  const { erro, salvando, guardadoNoTelemovel, recomecar, gravarAgora } =
    useGravacaoDaFolha(aoFechar);
  const [campos, setCampos] = useState<CamposSemana>(camposVazios);
  const [inicial, setInicial] = useState<CamposSemana>(camposVazios);
  const [semanaAtual, setSemanaAtual] = useState(0);
  const [modo, setModo] = useState<"criar" | "editar">("criar");
  const [recargaAuto, setRecargaAuto] = useState<number | null>(null);
  // A sugestão só entra numa semana nova ou num `recP` em falta: só então importa se as cargas
  // do veículo faltam. Numa semana com `recP` guardado a nota seria um aviso sem efeito.
  const [usaSugestao, setUsaSugestao] = useState(true);
  const apagarDepois = useRef<number | null>(null);

  // Recomeça ao abrir ("ajustar estado durante o render", como as outras folhas).
  const [abertaAntes, setAbertaAntes] = useState(false);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    if (aberta) {
      const existente = dados.semanas[String(n)];
      const auto = veiculoPronto
        ? recargaPropriaDaSemana(cargas, dados.cfg.inicioSemana1, n)
        : null;
      const doRegisto = valoresIniciaisDaSemana(existente, dados.cfg, auto);
      recomecar();
      setSemanaAtual(n);
      setModo(existente ? "editar" : "criar");
      setRecargaAuto(auto);
      setUsaSugestao((existente?.recP ?? null) === null);
      setUsaSugestao((existente?.recP ?? null) === null);
      setCampos(doRegisto);
      setInicial(doRegisto);
    }
  }

  // Editar uma semana já registada nas finanças não muda a receita registada (pergunta 38).
  const lancada = modo === "editar" && Boolean(dados.lancamentos[String(semanaAtual)]);
  const sujo = JSON.stringify(campos) !== JSON.stringify(inicial);
  const mudar = (parte: Partial<CamposSemana>) => setCampos((c) => ({ ...c, ...parte }));

  function guardar() {
    void gravarAgora((uid, avisar) => guardarSemana(uid, semanaAtual, modo, campos, avisar));
  }

  function pedirApagar() {
    if (modo !== "editar" || salvando) return;
    apagarDepois.current = semanaAtual;
    aoFechar();
  }

  /** A nota ao lado da recarga própria: a sugestão (escondida no modo discreto) ou o aviso de que
   *  o veículo ainda não chegou. */
  function dicaDe(k: string): string | undefined {
    if (k !== "recP") return undefined;
    if (recargaAuto === null) return usaSugestao ? " · cargas do veículo por carregar" : undefined;
    return recargaAuto > 0 && !discreto
      ? ` · cargas da semana: ${eurTvde(recargaAuto)}`
      : undefined;
  }

  const tresCampos = (
    <View
      style={{
        flexDirection: letraGrande ? "column" : "row",
        gap: espaco.medio,
      }}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <CampoTexto
          rotulo="Horas"
          value={campos.horas}
          onChangeText={(horas) => mudar({ horas })}
          editable={!salvando}
          keyboardType="decimal-pad"
        />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <CampoTexto
          rotulo="Viagens"
          value={campos.viag}
          onChangeText={(viag) => mudar({ viag })}
          editable={!salvando}
          keyboardType="number-pad"
        />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <CampoTexto
          rotulo="% frota"
          value={campos.pct}
          onChangeText={(pct) => mudar({ pct })}
          editable={!salvando}
          keyboardType="decimal-pad"
        />
      </View>
    </View>
  );

  return (
    <BottomSheet
      aberta={aberta}
      aoFechar={aoFechar}
      titulo={`Semana ${semanaAtual} · ${rotuloDaSemana(dados.cfg.inicioSemana1, semanaAtual)}`}
      tamanho="grande"
      temAlteracoes={aberta && sujo && !salvando && !guardadoNoTelemovel}
      aoFicarFechada={() => {
        const semana = apagarDepois.current;
        apagarDepois.current = null;
        if (semana !== null) aoPedirApagar(semana);
      }}
    >
      {guardadoNoTelemovel ? (
        <AvisoGuardado aoConcluir={aoFechar} />
      ) : (
        // O teclado numérico não tem tecla de concluir: um toque no espaço livre fecha-o.
        <Pressable
          accessible={false}
          onPress={Keyboard.dismiss}
          style={{ gap: espaco.margem, paddingBottom: espaco.margem }}
        >
          {CAMPOS_DINHEIRO_SEMANA.map(([k, nome]) => (
            <CampoEuros
              key={k}
              rotulo={nome}
              dica={dicaDe(k)}
              valor={campos.valores[k]}
              aoMudar={(v) => setCampos((c) => ({ ...c, valores: { ...c.valores, [k]: v } }))}
              desativado={salvando}
            />
          ))}
          {tresCampos}
          {lancada ? (
            <Text style={{ color: tema.textoSuave, fontSize: letra.rotulo, textAlign: "center" }}>
              {NOTA_RECEITA_REGISTADA}
            </Text>
          ) : null}
          {erro !== null ? (
            <Text
              accessibilityRole="alert"
              style={{ color: tema.vermelho, fontSize: letra.corpo, textAlign: "center" }}
            >
              {erro}
            </Text>
          ) : null}
          <Botao variante="primario" tamanho="grande" carregando={salvando} aoTocar={guardar}>
            Guardar semana
          </Botao>
          {modo === "editar" ? (
            <Botao variante="perigo" tamanho="pequeno" desativado={salvando} aoTocar={pedirApagar}>
              Apagar semana
            </Botao>
          ) : null}
        </Pressable>
      )}
    </BottomSheet>
  );
}
