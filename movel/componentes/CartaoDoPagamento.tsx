import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useDespesasStore } from "@partilhado/stores/lancamentosStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import type { Id } from "@partilhado/types";
import { nomeAtualDoMetodo } from "@partilhado/utils/cartoes-e-parcelas/instituicoes";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { mudarCartaoDoPagamento } from "../registo/registarParcelas";
import { MSG_SEM_SESSAO } from "../registo/registarLancamento";
import { espaco, letra, useTema } from "../tema";
import Botao from "./Botao";
import BottomSheet from "./BottomSheet";
import Seletor from "./Seletor";
import Texto from "./Texto";

export const MSG_PAGAMENTO_JA_NAO_EXISTE = "Este lançamento já não existe.";

/** «Cartão deste pagamento» (porte da caixa da página Despesas): o único campo que se edita num
 *  lançamento de pagamento de parcela é o cartão de onde saiu o dinheiro NAQUELE mês. Valor, data e
 *  descrição ficam travados, porque têm de bater com o cronograma da parcela. Grava o lançamento
 *  inteiro no mesmo caminho (`mudarCartaoDoPagamento`); o resto do registo mantém-se. O lançamento
 *  é lido da conta no momento de gravar: se entretanto desapareceu, diz-se e não se cria outro. */
export default function CartaoDoPagamento({
  aberta,
  despesaId,
  aoFechar,
}: {
  aberta: boolean;
  despesaId: Id | null;
  aoFechar: () => void;
}) {
  const tema = useTema();
  const uid = useAuthStore((s) => s.sessao?.uid);
  const cfg = useCfgStore((s) => s.cfg);
  const despesas = useDespesasStore((s) => s.itens);
  // O que a folha mostra fixa-se ao abrir: fechar limpa o id e o conteúdo não pode saltar na saída.
  const [idAtual, setIdAtual] = useState<Id | null>(despesaId);
  const [cartao, setCartao] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const emCurso = useRef(false);
  const [abertaAntes, setAbertaAntes] = useState(false);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    if (aberta) {
      setIdAtual(despesaId);
      setCartao(despesas.find((d) => d.id === despesaId)?.contaCartao ?? "");
      setErro(null);
      setSalvando(false);
    }
  }
  useEffect(() => {
    if (aberta) emCurso.current = false;
  }, [aberta]);

  const despesa = despesas.find((d) => d.id === idAtual);

  async function guardar() {
    if (emCurso.current) return;
    if (!uid) {
      mostrarToast(MSG_SEM_SESSAO);
      return;
    }
    // Lido da conta agora, não o de quando a folha abriu.
    const atual = useDespesasStore.getState().itens.find((d) => d.id === idAtual);
    if (!atual) {
      setErro(MSG_PAGAMENTO_JA_NAO_EXISTE);
      return;
    }
    emCurso.current = true;
    setSalvando(true);
    setErro(null);
    const r = await mudarCartaoDoPagamento(uid, atual, cartao, (mensagem) => {
      mostrarToast(mensagem);
      aoFechar();
    });
    if (r.estado === "invalido" || r.estado === "recusado") {
      emCurso.current = false;
      setSalvando(false);
      setErro(r.erro);
    } else if (r.estado === "guardado") {
      // Falha passageira: o pacote ficou na caixa de saída e segue sozinho.
      mostrarToast(MSG_PENDENTE);
      aoFechar();
    }
  }

  return (
    <BottomSheet
      tituloFixo
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Cartão deste pagamento"
      temAlteracoes={aberta && !salvando && cartao !== (despesa?.contaCartao ?? "")}
    >
      {despesa && (
        <View style={{ gap: espaco.margem, paddingBottom: espaco.margem }}>
          <Text style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
            {`${despesa.descricao}${despesa.nota ? ` · ${despesa.nota}` : ""} · ${formatMoney(despesa.valor, cfg.currency)}`}
          </Text>
          <Seletor
            rotulo="Cartão"
            valor={cartao}
            opcoes={cfg.contasCartoes}
            aoMudar={setCartao}
            rotuloOpcao={(c) => nomeAtualDoMetodo(cfg, c)}
            rotuloVazio="Sem cartão"
            desativado={salvando}
          />
          {erro !== null && (
            <Texto
              accessibilityRole="alert"
              style={{ color: tema.vermelho, fontSize: letra.corpo, textAlign: "center" }}
            >
              {erro}
            </Texto>
          )}
          <Botao
            variante="primario"
            tamanho="grande"
            carregando={salvando}
            aoTocar={() => void guardar()}
          >
            Guardar
          </Botao>
        </View>
      )}
    </BottomSheet>
  );
}
