// A folha do teto de uma categoria (P7c), a mesma para definir e editar: porte do `FormTeto` de
// `components/OrcamentoCard.tsx`, com os campos pela ordem e os textos da web. Ao definir: o
// seletor de categoria (só as que ainda não têm teto) e «Quanto por mês?». Ao editar: a categoria
// fica fixa, a lista «Previsto para o mês», repartida em pagos e a pagar (a prova do número da linha) e, no fim,
// «Apagar teto». Um só primário. Apagar não pergunta por cima da folha: pede ao ecrã
// (`aoPedirApagar`), que fecha esta folha e só depois de ela sair faz a pergunta (um alerta por
// cima de uma folha aberta falha no iOS). Quem decide e grava é `registo/registarOrcamento.ts`.
//
// Modo discreto: o valor que se escreve mostra-se sempre (a folha existe para editar um valor); os
// euros que só se leem (gastos que contam) escondem-se com `••••`, como no resto do Planeamento.
import { useEffect, useRef, useState } from "react";
import { Keyboard, Pressable, Text, View } from "react-native";
import { useCaixa } from "@partilhado/hooks/useCaixa";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useDespesasStore } from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import type { Cents } from "@partilhado/types";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import { hojeIso, mesAtual } from "@partilhado/utils/lancamentos/calculos";
import { gastosDaCategoriaMes, statusOrcamentoMes } from "@partilhado/utils/planeamento/orcamento";
import Botao from "../../componentes/Botao";
import PainelFlutuante from "../../componentes/PainelFlutuante";
import CampoValorDestaque from "../../componentes/CampoValorDestaque";
import SeletorCategoria from "../../componentes/SeletorCategoria";
import { numeros } from "../../componentes/base";
import { MSG_SEM_SESSAO } from "../../registo/registarLancamento";
import { guardarTeto } from "../../registo/registarOrcamento";
import { espaco, letra, useTema, peso } from "../../tema";
import { formatadoresDaAnalise } from "../analise/formatadores";
import AvisoGuardado from "./AvisoGuardado";
import Texto from "../../componentes/Texto";
import { adaptarAoIdioma, fraseComDado } from "../../idioma/idioma";

export default function FolhaTeto({
  aberta,
  categoriaFixa,
  aoFechar,
  aoPedirApagar,
}: {
  aberta: boolean;
  /** A categoria a editar; `null` define um teto novo. Fixa-se ao abrir. */
  categoriaFixa: string | null;
  aoFechar: () => void;
  /** «Apagar teto»: o ecrã faz a pergunta e apaga depois de esta folha sair. */
  aoPedirApagar: (categoria: string) => void;
}) {
  const tema = useTema();
  const uid = useAuthStore((s) => s.sessao?.uid);
  const cfg = useCfgStore((s) => s.cfg);
  const despesas = useDespesasStore((s) => s.itens);
  const parcelas = useParcelasStore((s) => s.itens);
  const caixa = useCaixa();
  const mes = useMesVisivelStore((s) => s.mes);
  const { exato, lidoExato } = formatadoresDaAnalise(cfg.currency, cfg.modoDiscreto);

  const [categoria, setCategoria] = useState("");
  const [valor, setValor] = useState<Cents | null>(null);
  const [inicial, setInicial] = useState<{ categoria: string; valor: Cents | null }>({
    categoria: "",
    valor: null,
  });
  // O que a folha é (definir ou editar esta categoria) fixa-se ao abrir: o título não pode saltar
  // na saída.
  const [editandoAtual, setEditandoAtual] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [guardadoNoTelemovel, setGuardadoNoTelemovel] = useState(false);
  // Cada abertura é uma geração: um aviso que chega depois de a folha fechar (e talvez reabrir) não
  // pode fechar nem pintar a seguinte.
  const [geracao, setGeracao] = useState(0);
  const geracaoAtual = useRef(0);
  const emCurso = useRef(false);
  const apagarDepois = useRef<string | null>(null);
  useEffect(() => {
    geracaoAtual.current = geracao;
    emCurso.current = false;
  }, [geracao]);

  // Recomeça ao abrir ("ajustar estado durante o render", como as outras folhas).
  const [abertaAntes, setAbertaAntes] = useState(false);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    if (aberta) {
      const doRegisto = {
        categoria: categoriaFixa ?? "",
        valor: categoriaFixa === null ? null : (cfg.orcamentos[categoriaFixa] ?? null),
      };
      setGeracao((g) => g + 1);
      setEditandoAtual(categoriaFixa);
      setCategoria(doRegisto.categoria);
      setValor(doRegisto.valor);
      setInicial(doRegisto);
      setErro(null);
      setSalvando(false);
      setGuardadoNoTelemovel(false);
    }
  }

  const editando = editandoAtual !== null;
  const sujo = categoria !== inicial.categoria || valor !== inicial.valor;
  // As categorias que ainda não têm teto (as mesmas linhas que o ecrã desenha).
  const comTeto = new Set(
    statusOrcamentoMes(despesas, parcelas, cfg.orcamentos, mes, mesAtual(), hojeIso()).map(
      (s) => s.categoria,
    ),
  );
  const disponiveis = cfg.categoriasDespesa.filter((c) => !comTeto.has(c));
  // O que compõe o gasto desta categoria no mês mostrado: o mesmo cálculo da linha e do extrato.
  const gastos =
    aberta && editando
      ? gastosDaCategoriaMes(despesas, parcelas, editandoAtual, mes, mesAtual(), hojeIso(), caixa)
      : [];
  const gastoDaLista = gastos.reduce((s, t) => s + t.valor, 0);
  const aPagar = gastos.filter((t) => t.nota === "A pagar").reduce((s, t) => s + t.valor, 0);
  const pago = gastoDaLista - aPagar;

  async function guardar() {
    // Um segundo toque enquanto o primeiro corre não pode gravar duas vezes.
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
    const resultado = await guardarTeto(
      uid,
      {
        categoria: editandoAtual ?? categoria,
        valor,
        modo: editando ? "editar" : "criar",
      },
      avisar,
    );
    if (geracaoAtual.current !== minha) return;
    // Pedido ou guardado: a folha fecha ou muda de ecrã, por isso fica «a gravar» até reabrir e um
    // toque a mais não repete. Só uma recusa deixa corrigir e repetir.
    if (resultado.estado === "invalido" || resultado.estado === "recusado") {
      emCurso.current = false;
      setSalvando(false);
      setErro(resultado.erro);
    } else if (resultado.estado === "guardado") {
      setGuardadoNoTelemovel(true);
    }
  }

  function pedirApagar() {
    if (editandoAtual === null || salvando) return;
    apagarDepois.current = editandoAtual;
    aoFechar();
  }

  return (
    <PainelFlutuante
      aberta={aberta}
      aoFechar={aoFechar}
      titulo={editando ? `Teto · ${editandoAtual}` : "Definir teto"}
      tamanho={editando ? "grande" : "conteudo"}
      temAlteracoes={aberta && sujo && !salvando && !guardadoNoTelemovel}
      aoFicarFechada={() => {
        const alvoApagar = apagarDepois.current;
        apagarDepois.current = null;
        if (alvoApagar !== null) aoPedirApagar(alvoApagar);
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
          {editando && (
            <View style={{ gap: espaco.pequeno }}>
              <View
                accessible
                accessibilityLabel={`${adaptarAoIdioma("Previsto para o mês")}, ${lidoExato(gastoDaLista)}`}
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: espaco.medio,
                }}
              >
                <Texto style={{ color: tema.texto, fontSize: letra.corpo, fontWeight: peso.forte }}>
                  Previsto para o mês
                </Texto>
                <Text style={{ color: tema.textoSuave, fontSize: letra.corpo, ...numeros }}>
                  {exato(gastoDaLista)}
                </Text>
              </View>
              <Text style={{ color: tema.textoSuave, fontSize: letra.rotulo, ...numeros }}>
                {fraseComDado("{} pagos", exato(pago))}
                {" + "}
                {fraseComDado("{} a pagar", exato(aPagar))}
              </Text>
              {gastos.length === 0 ? (
                <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
                  Nada nesta categoria no mês exibido
                </Texto>
              ) : (
                gastos.map((t) => (
                  <View
                    key={t.chave}
                    testID="gasto-do-teto"
                    accessible
                    accessibilityLabel={`${t.data.slice(8, 10)}, ${t.titulo}${t.nota ? `, ${adaptarAoIdioma(t.nota)}` : ""}, ${lidoExato(t.valor)}`}
                    style={{ flexDirection: "row", alignItems: "center", gap: espaco.medio }}
                  >
                    <Text
                      style={{
                        width: 24,
                        color: tema.textoSuave,
                        fontSize: letra.rotulo,
                        ...numeros,
                      }}
                    >
                      {t.data.slice(8, 10)}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={{ flex: 1, color: tema.texto, fontSize: letra.corpo }}
                    >
                      {t.titulo}
                      {t.nota ? (
                        <Text style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
                          {` · ${adaptarAoIdioma(t.nota)}`}
                        </Text>
                      ) : null}
                    </Text>
                    <Text style={{ color: tema.texto, fontSize: letra.corpo, ...numeros }}>
                      {exato(t.valor)}
                    </Text>
                  </View>
                ))
              )}
            </View>
          )}
          {!editando && (
            <SeletorCategoria
              valor={categoria}
              opcoes={disponiveis}
              aoMudar={setCategoria}
              aviso="Todas as categorias já têm um teto definido."
            />
          )}
          <CampoValorDestaque
            rotulo="Quanto por mês?"
            valor={valor}
            aoMudar={setValor}
            disabled={salvando}
          />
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
            {editando ? "Guardar alterações" : "Definir teto"}
          </Botao>
          {editando ? (
            <Botao
              variante="perigo"
              tamanho="pequeno"
              desativado={salvando}
              aoTocar={pedirApagar}
              style={{ alignSelf: "center", marginTop: espaco.bloco }}
            >
              Apagar teto
            </Botao>
          ) : null}
        </Pressable>
      )}
    </PainelFlutuante>
  );
}
