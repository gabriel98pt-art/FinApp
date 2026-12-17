// A folha de contribuir para um fundo (P7d): porte do «Contribuir» de `pages/Planejamento.tsx`. Só o
// campo grande e o primário «Contribuir». Soma ao valor do servidor e por isso NÃO vai pela caixa
// de saída (ver `registo/registarFundos.ts`): sem rede recusa com a frase e a folha fica aberta.
// Enquanto uma contribuição corre, ou o servidor ainda não respondeu, o botão fica desligado (e
// todos os «Contribuir» do ecrã): um só pedido por toque.
import { useEffect, useRef, useState } from "react";
import { Keyboard, Pressable } from "react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useFundosStore } from "@partilhado/stores/fundosStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import type { Cents, Id } from "@partilhado/types";
import Botao from "../../componentes/Botao";
import PainelFlutuante from "../../componentes/PainelFlutuante";
import CampoValorDestaque from "../../componentes/CampoValorDestaque";
import { contribuirParaFundo, useContribuicaoEmCurso } from "../../registo/registarFundos";
import { MSG_SEM_SESSAO } from "../../registo/registarLancamento";
import { espaco, letra, useTema } from "../../tema";
import Texto from "../../componentes/Texto";

export default function FolhaContribuir({
  aberta,
  fundoId,
  aoFechar,
}: {
  aberta: boolean;
  /** O fundo a que se contribui; fixa-se ao abrir. */
  fundoId: Id | null;
  aoFechar: () => void;
}) {
  const tema = useTema();
  const uid = useAuthStore((s) => s.sessao?.uid);
  const fundos = useFundosStore((s) => s.itens);
  const contribuicaoEmCurso = useContribuicaoEmCurso();

  const [valor, setValor] = useState<Cents | null>(null);
  // O id e o nome fixam-se ao abrir: o título não pode saltar na saída.
  const [fundoAtual, setFundoAtual] = useState<{ id: Id; nome: string } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  // Cada abertura é uma geração (ver `FolhaFundo`).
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
      const f = fundos.find((x) => x.id === fundoId);
      setGeracao((g) => g + 1);
      setFundoAtual(fundoId === null ? null : { id: fundoId, nome: f?.nome ?? "" });
      setValor(null);
      setErro(null);
      setSalvando(false);
    }
  }

  async function contribuir() {
    if (emCurso.current || contribuicaoEmCurso || fundoAtual === null) return;
    if (!uid) {
      mostrarToast(MSG_SEM_SESSAO);
      return;
    }
    emCurso.current = true;
    const minha = geracaoAtual.current;
    setSalvando(true);
    setErro(null);
    // Sucesso (também o tardio, depois de «sem resposta»): diz-se e a folha fecha, se ainda for esta.
    const avisar = (mensagem: string) => {
      mostrarToast(mensagem);
      if (geracaoAtual.current === minha) aoFechar();
    };
    const r = await contribuirParaFundo(uid, fundoAtual.id, valor, avisar);
    if (geracaoAtual.current !== minha) return;
    if (r.estado === "recusado") {
      emCurso.current = false;
      setSalvando(false);
      setErro(r.erro);
    } else if (r.estado === "semResposta") {
      // Fica «a gravar»; se a resposta tardia for um erro, volta a deixar corrigir e repetir.
      void r.fim.then((ok) => {
        if (ok || geracaoAtual.current !== minha) return;
        emCurso.current = false;
        setSalvando(false);
      });
    }
  }

  return (
    <PainelFlutuante
      aberta={aberta}
      aoFechar={aoFechar}
      titulo={`Contribuir · ${fundoAtual?.nome ?? ""}`}
      temAlteracoes={aberta && valor !== null && !salvando}
    >
      {/* O teclado numérico não tem tecla de concluir: um toque no espaço livre fecha-o. */}
      <Pressable
        accessible={false}
        onPress={Keyboard.dismiss}
        style={{ gap: espaco.margem, paddingBottom: espaco.margem }}
      >
        <CampoValorDestaque valor={valor} aoMudar={setValor} disabled={salvando} />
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
          desativado={contribuicaoEmCurso && !salvando}
          aoTocar={() => void contribuir()}
        >
          Contribuir
        </Botao>
      </Pressable>
    </PainelFlutuante>
  );
}
