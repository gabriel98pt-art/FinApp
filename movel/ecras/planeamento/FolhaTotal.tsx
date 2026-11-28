// A folha do total planeado por mês (P7c): porte de `components/FolhaOrcamentoTotal.tsx`. Só o
// total se edita aqui; os tetos de cada categoria edita-se tocando na linha, no ecrã (a lista desta
// folha é só leitura: responde a «já reparti tudo?»). Vazio ou 0 apaga o total, negativo recusa.
// «Restante para alocar» NÃO é o «Restam» do ecrã: aquele é o plano ainda por GASTAR, este é o
// plano ainda por DISTRIBUIR pelos tetos. Um só primário, «Guardar».
//
// Modo discreto: o valor que se escreve mostra-se sempre (a folha existe para editar um valor); os
// euros que só se leem (os tetos repartidos, a soma e o restante) escondem-se com `••••`.
import { useEffect, useRef, useState } from "react";
import { Keyboard, Pressable, Text, View } from "react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useDespesasStore } from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import type { Cents } from "@partilhado/types";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import { hojeIso, mesAtual } from "@partilhado/utils/lancamentos/calculos";
import { restanteParaAlocar } from "@partilhado/utils/planeamento/montarOrcamento";
import { statusOrcamentoMes } from "@partilhado/utils/planeamento/orcamento";
import Botao from "../../componentes/Botao";
import BottomSheet from "../../componentes/BottomSheet";
import CampoMoeda from "../../componentes/CampoMoeda";
import CategoriaBolha from "../../componentes/CategoriaBolha";
import { numeros } from "../../componentes/base";
import { MSG_SEM_SESSAO } from "../../registo/registarLancamento";
import { guardarTotal } from "../../registo/registarOrcamento";
import { alvo, entrelinha, espaco, letra, raio, useTema, peso } from "../../tema";
import { formatadoresDaAnalise } from "../analise/formatadores";
import AvisoGuardado from "./AvisoGuardado";
import Texto from "../../componentes/Texto";
import { adaptarAoIdioma } from "../../idioma/idioma";

export default function FolhaTotal({
  aberta,
  aoFechar,
}: {
  aberta: boolean;
  aoFechar: () => void;
}) {
  const tema = useTema();
  const uid = useAuthStore((s) => s.sessao?.uid);
  const cfg = useCfgStore((s) => s.cfg);
  const despesas = useDespesasStore((s) => s.itens);
  const parcelas = useParcelasStore((s) => s.itens);
  const mes = useMesVisivelStore((s) => s.mes);
  const { exato, lidoExato } = formatadoresDaAnalise(cfg.currency, cfg.modoDiscreto);

  const [valor, setValor] = useState<Cents | null>(null);
  const [inicial, setInicial] = useState<Cents | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [guardadoNoTelemovel, setGuardadoNoTelemovel] = useState(false);
  // Cada abertura é uma geração (ver `FolhaTeto`).
  const [geracao, setGeracao] = useState(0);
  const geracaoAtual = useRef(0);
  const emCurso = useRef(false);
  useEffect(() => {
    geracaoAtual.current = geracao;
    emCurso.current = false;
  }, [geracao]);

  const [abertaAntes, setAbertaAntes] = useState(false);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    if (aberta) {
      const atual = cfg.orcamentoTotalMensal ?? null;
      setGeracao((g) => g + 1);
      setValor(atual);
      setInicial(atual);
      setErro(null);
      setSalvando(false);
      setGuardadoNoTelemovel(false);
    }
  }

  const status = statusOrcamentoMes(despesas, parcelas, cfg.orcamentos, mes, mesAtual(), hojeIso());
  const somaTetos = status.reduce((s, c) => s + c.teto, 0);
  const resto = restanteParaAlocar(valor, somaTetos);

  async function guardar() {
    if (emCurso.current) return;
    if (!uid) {
      mostrarToast(MSG_SEM_SESSAO);
      return;
    }
    emCurso.current = true;
    const minha = geracaoAtual.current;
    setSalvando(true);
    setErro(null);
    const avisar = (mensagem: string) => {
      if (geracaoAtual.current === minha && mensagem === MSG_PENDENTE) {
        setGuardadoNoTelemovel(true);
        return;
      }
      mostrarToast(mensagem);
      if (geracaoAtual.current === minha) aoFechar();
    };
    const resultado = await guardarTotal(uid, valor, avisar);
    if (geracaoAtual.current !== minha) return;
    if (resultado.estado === "invalido" || resultado.estado === "recusado") {
      emCurso.current = false;
      setSalvando(false);
      setErro(resultado.erro);
    } else if (resultado.estado === "guardado") {
      setGuardadoNoTelemovel(true);
    }
  }

  const linhaTotal = (rotulo: string, texto: string, lido: string, perigo = false) => (
    <View
      accessible
      accessibilityLabel={`${rotulo}, ${lido}`}
      style={{ flexDirection: "row", justifyContent: "space-between", gap: espaco.medio }}
    >
      <Texto style={{ color: perigo ? tema.vermelho : tema.textoSuave, fontSize: letra.corpo }}>
        {rotulo}
      </Texto>
      <Text
        style={{
          color: perigo ? tema.vermelho : tema.texto,
          fontSize: letra.corpo,
          fontWeight: peso.medio,
          ...numeros,
        }}
      >
        {texto}
      </Text>
    </View>
  );

  return (
    <BottomSheet
      tituloFixo
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Total planeado por mês"
      tamanho="grande"
      temAlteracoes={aberta && valor !== inicial && !salvando && !guardadoNoTelemovel}
    >
      {guardadoNoTelemovel ? (
        <AvisoGuardado aoConcluir={aoFechar} />
      ) : (
        <Pressable
          accessible={false}
          onPress={Keyboard.dismiss}
          style={{ gap: espaco.margem, paddingBottom: espaco.margem }}
        >
          <View style={{ gap: espaco.rotulo }}>
            <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
              Quanto pretende gastar por mês
            </Texto>
            <View
              style={{
                paddingHorizontal: espaco.bloco,
                borderWidth: 1,
                borderRadius: raio.pequeno,
                borderColor: tema.contorno,
                backgroundColor: tema.superficie2,
              }}
            >
              <CampoMoeda
                valor={valor}
                aoMudar={setValor}
                accessibilityLabel={adaptarAoIdioma("Quanto pretende gastar por mês")}
                disabled={salvando}
                // Altura fixa de 44 e sem folga em cima e em baixo: o texto fica centrado e inteiro.
                estilo={{ fontSize: letra.titulo, height: alvo, paddingVertical: 0 }}
              />
            </View>
          </View>
          {erro !== null ? (
            <Texto
              accessibilityRole="alert"
              style={{ color: tema.vermelho, fontSize: letra.corpo, textAlign: "center" }}
            >
              {erro}
            </Texto>
          ) : null}
          <Botao
            variante="primario"
            tamanho="grande"
            carregando={salvando}
            aoTocar={() => void guardar()}
          >
            Guardar
          </Botao>

          <View
            style={{
              gap: espaco.medio,
              marginTop: espaco.bloco,
              paddingTop: espaco.margem,
              borderTopWidth: 1,
              borderTopColor: tema.separador,
            }}
          >
            <Texto style={{ color: tema.texto, fontSize: letra.corpo, fontWeight: peso.forte }}>
              Já repartido por categoria
            </Texto>
            {status.length === 0 ? (
              <Texto
                style={{
                  color: tema.textoSuave,
                  fontSize: letra.corpo,
                  lineHeight: entrelinha.corpo,
                }}
              >
                Nenhuma categoria com teto ainda: o total fica todo por alocar.
              </Texto>
            ) : (
              status.map((s) => (
                <View
                  key={s.categoria}
                  testID="teto-repartido"
                  accessible
                  accessibilityLabel={`${s.categoria}, ${lidoExato(s.teto)}`}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: espaco.medio,
                    minHeight: 32,
                  }}
                >
                  <View
                    style={{
                      flex: 1,
                      flexDirection: "row",
                      alignItems: "center",
                      gap: espaco.medio,
                    }}
                  >
                    <CategoriaBolha categoria={s.categoria} tamanho={22} />
                    <Text
                      numberOfLines={1}
                      style={{ flexShrink: 1, color: tema.texto, fontSize: letra.corpo }}
                    >
                      {s.categoria}
                    </Text>
                  </View>
                  <Text style={{ color: tema.texto, fontSize: letra.corpo, ...numeros }}>
                    {exato(s.teto)}
                  </Text>
                </View>
              ))
            )}
            <View style={{ gap: espaco.pequeno, marginTop: espaco.pequeno }}>
              {linhaTotal("Soma dos tetos", exato(somaTetos), lidoExato(somaTetos))}
              {linhaTotal(
                resto.rotulo,
                resto.valor === null ? "—" : exato(resto.valor),
                resto.valor === null ? "sem valor" : lidoExato(resto.valor),
                resto.passou,
              )}
            </View>
          </View>
        </Pressable>
      )}
    </BottomSheet>
  );
}
