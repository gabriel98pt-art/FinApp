// Ecrã de prova da caixa de saída (P2b): quantos pacotes esperam para ser enviados, quantos foram
// recusados (quarentena) e, só na variante development, dois botões para gravar e apagar uma
// despesa de teste pelo caminho normal dos serviços. Substitui-se pelos ecrãs de registo (P4).
import { useCallback, useSyncExternalStore } from "react";
import { StyleSheet, Text, View } from "react-native";
import Constants from "expo-constants";
import { gravarComLimite } from "@partilhado/services/gravarComLimite";
import { criarDespesa, removerDespesa } from "@partilhado/services/lancamentosService";
import { aoMudarFila, contarPendentes, lerQuarentena } from "@partilhado/services/outbox";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useDespesasStore } from "@partilhado/stores/lancamentosStore";
import { mensagemDeErroDados } from "@partilhado/utils/dados/erroDados";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { hojeIso } from "@partilhado/utils/lancamentos/calculos";
import Botao from "../componentes/Botao";
import { letra, raio, useTema } from "../tema";

/** Descrição das despesas de teste: é por ela que o botão «Apagar» as encontra. */
export const DESCRICAO_TESTE = "Teste da caixa de saída";

export function CaixaDeSaida() {
  const tema = useTema();
  const uid = useAuthStore((s) => s.sessao?.uid) ?? "";
  const despesas = useDespesasStore((s) => s.itens);
  // A fila avisa quando muda (grava, confirma, recusa); a quarentena só muda nessas alturas.
  const subscrever = useCallback((aoMudar: () => void) => aoMudarFila(uid, aoMudar), [uid]);
  const pendentes = useSyncExternalStore(subscrever, () => contarPendentes(uid));
  const emQuarentena = useSyncExternalStore(subscrever, () => lerQuarentena(uid).length);
  const comTestes = Constants.expoConfig?.extra?.variante === "development" && uid !== "";

  async function gravarTeste() {
    try {
      await gravarComLimite(
        uid,
        criarDespesa(uid, {
          descricao: DESCRICAO_TESTE,
          valor: 1,
          data: hojeIso(),
          categoria: "Outros",
        }),
        "Despesa de teste guardada",
      );
    } catch (e) {
      mostrarToast(mensagemDeErroDados(e, "Não foi possível guardar."));
    }
  }

  async function apagarTestes() {
    const testes = despesas.filter((d) => d.descricao === DESCRICAO_TESTE);
    try {
      // Todas pedidas antes de esperar por qualquer uma (ficam logo guardadas na caixa).
      await gravarComLimite(
        uid,
        Promise.all(testes.map((d) => removerDespesa(uid, d.id))),
        `${testes.length} despesa(s) de teste apagada(s)`,
      );
    } catch (e) {
      mostrarToast(mensagemDeErroDados(e, "Não foi possível apagar."));
    }
  }

  return (
    <>
      <Text style={[estilos.secao, { color: tema.textoSuave }]}>Caixa de saída</Text>
      <View
        style={[estilos.cartao, { backgroundColor: tema.superficie, borderColor: tema.contorno }]}
      >
        <Linha rotulo="Por enviar" valor={String(pendentes)} />
        <Linha rotulo="Em quarentena (recusados)" valor={String(emQuarentena)} />
        {comTestes ? (
          <>
            <Botao variante="secundario" aoTocar={() => void gravarTeste()}>
              Gravar despesa de teste
            </Botao>
            <Botao variante="neutro" aoTocar={() => void apagarTestes()}>
              Apagar despesas de teste
            </Botao>
          </>
        ) : null}
      </View>
    </>
  );
}

function Linha({ rotulo, valor }: { rotulo: string; valor: string }) {
  const tema = useTema();
  return (
    <View style={estilos.linha}>
      <Text style={[estilos.rotulo, { color: tema.textoSuave }]} numberOfLines={1}>
        {rotulo}
      </Text>
      <Text style={[estilos.valor, { color: tema.texto }]}>{valor}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  secao: { fontSize: letra.rotulo, fontWeight: "600", textTransform: "uppercase", marginTop: 8 },
  cartao: { borderWidth: 1, borderRadius: raio.cartao, padding: 16, gap: 8 },
  linha: { flexDirection: "row", justifyContent: "space-between", gap: 12, minHeight: 28 },
  rotulo: { flex: 1, fontSize: letra.corpo },
  valor: { fontSize: letra.corpo, fontWeight: "600" },
});
