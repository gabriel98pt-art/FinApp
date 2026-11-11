// Ecrã de prova (P0 e P2): mostra o que a web mostra, calculado pela MESMA lógica de `src/`
// (datas, faturas, leitor de PDF do ActivoBank) e os dados reais que a sincronização trouxe.
// Só lê da conta; a única escrita são os botões de teste da caixa de saída, e só na variante
// development (`CaixaDeSaida`). Substitui-se pelo Início na P3.
import { useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import Constants from "expo-constants";
import { router } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { mensagemDeErroAuth, sair } from "@partilhado/services/authService";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useEventosStore } from "@partilhado/stores/eventosStore";
import { useFundosStore } from "@partilhado/stores/fundosStore";
import { useHistoricoStore } from "@partilhado/stores/historicoStore";
import {
  useDespesasFixasStore,
  useDespesasStore,
  useReceitasStore,
  useTransferenciasStore,
} from "@partilhado/stores/lancamentosStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import { calcularFatura, montarDadosFatura } from "@partilhado/utils/cartoes-e-parcelas/fatura";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { doMes, hojeIso, mesAtual } from "@partilhado/utils/lancamentos/calculos";
import { extrairActivoBank } from "@partilhado/utils/importacao/extrairExtratoPdf";
import type { LinhaExtrato } from "@partilhado/types";
import { useLeitorPdf } from "../pdf/useLeitorPdf";
import { base64DoExtratoTeste } from "../pdf/recursos";
import Botao from "../componentes/Botao";
import FaixaSync from "../componentes/FaixaSync";
import { CaixaDeSaida } from "./CaixaDeSaida";
import { useEstadoSync, type EstadoSync } from "../sessao/syncEstado";
import { letra, raio, useTema } from "../tema";

const TEXTO_ESTADO: Record<EstadoSync, string> = {
  "a-carregar": "A carregar a conta...",
  ok: "Em dia",
  offline: "Sem ligação (dados do último acesso)",
  erro: "Erro ao sincronizar",
};

export function EcraProva() {
  const tema = useTema();
  const cfg = useCfgStore((s) => s.cfg);
  const cfgCarregada = useCfgStore((s) => s.carregado);
  const despesas = useDespesasStore((s) => s.itens);
  const despesasFixas = useDespesasFixasStore((s) => s.itens);
  const transferencias = useTransferenciasStore((s) => s.itens);
  const receitas = useReceitasStore((s) => s.itens);
  const parcelas = useParcelasStore((s) => s.itens);
  const veiculo = useVeiculoStore((s) => s.dados);
  const eventos = useEventosStore((s) => s.itens);
  const fundos = useFundosStore((s) => s.itens);
  const passosHistorico = useHistoricoStore((s) => s.pilha.pilha.length);
  const estadoSync = useEstadoSync();

  const mes = mesAtual();
  // Igual a `pages/Cartoes.tsx`: mesmos dados, mesma função.
  const faturas = useMemo(() => {
    const dados = montarDadosFatura({
      despesas,
      despesasFixas,
      transferencias,
      parcelas,
      veiculo,
      receitas,
    });
    return cfg.contasCartoes
      .filter((c) => cfg.tipoCartao[c] === "credit")
      .map((c) => calcularFatura(c, mes, dados, cfg));
  }, [cfg, mes, despesas, despesasFixas, transferencias, parcelas, veiculo, receitas]);

  const leitor = useLeitorPdf();
  const [linhas, setLinhas] = useState<LinhaExtrato[] | null>(null);
  const [erroPdf, setErroPdf] = useState("");

  async function lerPdfDeTeste() {
    setErroPdf("");
    setLinhas(null);
    try {
      const paginas = await leitor.ler(await base64DoExtratoTeste());
      setLinhas(extrairActivoBank(paginas));
    } catch (e) {
      setErroPdf(e instanceof Error ? e.message : String(e));
    }
  }

  async function aoSair() {
    try {
      await sair();
    } catch (e) {
      mostrarToast(mensagemDeErroAuth(e));
    }
  }

  const cartao = { backgroundColor: tema.superficie, borderColor: tema.contorno };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tema.fundo }}>
      <ScrollView contentContainerStyle={estilos.conteudo}>
        <Text style={[estilos.titulo, { color: tema.texto }]}>FinApp nativa</Text>
        <FaixaSync />

        <Text style={[estilos.secao, { color: tema.textoSuave }]}>Sincronização</Text>
        <View style={[estilos.cartao, cartao]}>
          <Linha rotulo="Estado" valor={TEXTO_ESTADO[estadoSync]} />
          <Linha rotulo="Cartões de crédito" valor={String(faturas.length)} />
          <Linha rotulo="Contas e cartões" valor={String(cfg.contasCartoes.length)} />
          <Linha rotulo={`Receitas de ${mes}`} valor={String(doMes(receitas, mes).length)} />
          <Linha rotulo={`Despesas de ${mes}`} valor={String(doMes(despesas, mes).length)} />
          <Linha rotulo="Despesas fixas" valor={String(despesasFixas.length)} />
          <Linha rotulo="Parcelas" valor={String(parcelas.length)} />
          <Linha rotulo="Eventos e fundos" valor={`${eventos.length} e ${fundos.length}`} />
          <Linha rotulo="Passos para desfazer" valor={String(passosHistorico)} />
        </View>

        <View style={[estilos.cartao, cartao]}>
          <Linha rotulo="Hoje" valor={hojeIso()} />
          <Linha rotulo="Mês atual" valor={mes} />
        </View>

        <CaixaDeSaida />

        <Text style={[estilos.secao, { color: tema.textoSuave }]}>Faturas de {mes}</Text>
        <View style={[estilos.cartao, cartao]}>
          {!cfgCarregada ? (
            <Text style={{ color: tema.textoSuave }}>A carregar a conta...</Text>
          ) : faturas.length === 0 ? (
            <Text style={{ color: tema.textoSuave }}>Sem cartões de crédito.</Text>
          ) : (
            faturas.map((f) => (
              <Linha key={f.cartao} rotulo={f.cartao} valor={formatMoney(f.devido, cfg.currency)} />
            ))
          )}
        </View>

        <Text style={[estilos.secao, { color: tema.textoSuave }]}>Leitura de PDF</Text>
        <View style={[estilos.cartao, cartao]}>
          <Botao variante="secundario" aoTocar={() => void lerPdfDeTeste()}>
            Ler PDF de teste
          </Botao>
          {erroPdf ? <Text style={{ color: tema.vermelho }}>{erroPdf}</Text> : null}
          {leitor.erro ? <Text style={{ color: tema.vermelho }}>{leitor.erro}</Text> : null}
          {linhas ? (
            <>
              <Text style={{ color: tema.texto }}>{linhas.length} linhas</Text>
              {linhas.map((l, i) => (
                <Linha
                  key={i}
                  rotulo={`${l.data} ${l.descricao}`}
                  valor={formatMoney(l.valor, cfg.currency)}
                />
              ))}
            </>
          ) : null}
        </View>
        {leitor.vista}

        {/* A vitrine dos componentes só existe na variante development. */}
        {Constants.expoConfig?.extra?.variante === "development" && (
          <Botao variante="secundario" aoTocar={() => router.push("/vitrine")}>
            Abrir vitrine
          </Botao>
        )}
        <Botao variante="neutro" aoTocar={() => void aoSair()}>
          Sair
        </Botao>
      </ScrollView>
    </SafeAreaView>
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
  conteudo: { padding: 16, gap: 12 },
  titulo: { fontSize: letra.destaque + 8, fontWeight: "700" },
  secao: { fontSize: letra.rotulo, fontWeight: "600", textTransform: "uppercase", marginTop: 8 },
  cartao: { borderWidth: 1, borderRadius: raio.cartao, padding: 16, gap: 8 },
  linha: { flexDirection: "row", justifyContent: "space-between", gap: 12, minHeight: 28 },
  rotulo: { flex: 1, fontSize: letra.corpo },
  valor: { fontSize: letra.corpo, fontWeight: "600" },
});
