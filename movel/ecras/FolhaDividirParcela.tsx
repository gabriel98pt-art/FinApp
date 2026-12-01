// «Dividir no cartão» (plano `docs/planos/dividir-prestacao-no-cartao.md`, passo 4): um mês já
// pago de uma parcela divide-se num cartão de crédito em várias vezes, com juros (como na app do
// ActivoBank). Escolhe-se o cartão (só de crédito), o número de vezes, o valor de cada e o primeiro
// mês; o resumo mostra o total e os juros. Valida-se aqui com `montarDivisao` (a frase fica na
// folha); quem abre grava (`dividirMes`) depois de ela sair, com a conta lida nesse momento.
import { useAcessorioConcluir } from "../componentes/AcessorioConcluir";
import { useState } from "react";
import { Keyboard, Pressable, TextInput, View } from "react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useDespesasStore } from "@partilhado/stores/lancamentosStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import type { Cents, Id, YearMonth } from "@partilhado/types";
import { espelhosDoMes } from "@partilhado/utils/cartoes-e-parcelas/acoesParcela";
import { nomeAtualDoMetodo } from "@partilhado/utils/cartoes-e-parcelas/instituicoes";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { rotuloMes } from "@partilhado/utils/lancamentos/calculos";
import Botao from "../componentes/Botao";
import BottomSheet from "../componentes/BottomSheet";
import CampoValorDestaque from "../componentes/CampoValorDestaque";
import Seletor from "../componentes/Seletor";
import SeletorMes from "../componentes/SeletorMes";
import Texto from "../componentes/Texto";
import { useAlturaDoCampo } from "../componentes/useLetraGrande";
import { adaptarAoIdioma } from "../idioma/idioma";
import {
  faturaJaComPagamentos,
  montarDivisao,
  resumoDaDivisao,
  valoresIniciaisDaDivisao,
  type EntradaDivisao,
} from "../registo/divisaoParcela";
import { espaco, letra, raio, useTema } from "../tema";

export default function FolhaDividirParcela({
  aberta,
  parcelaId,
  mes,
  aoFechar,
  aoDividir,
  aoFicarFechada,
}: {
  aberta: boolean;
  parcelaId: Id | null;
  mes: YearMonth | null;
  aoFechar: () => void;
  /** A entrada já validada. Quem abre fecha a folha e grava depois. */
  aoDividir: (entrada: Omit<EntradaDivisao, "original">) => void;
  aoFicarFechada?: () => void;
}) {
  const tema = useTema();
  const alturaDoCampo = useAlturaDoCampo();
  const { propsCampo, acessorio } = useAcessorioConcluir();
  const cfg = useCfgStore((s) => s.cfg);
  const parcelas = useParcelasStore((s) => s.itens);
  const despesas = useDespesasStore((s) => s.itens);
  const original = parcelas.find((p) => p.id === parcelaId) ?? null;
  const espelho =
    original && mes
      ? (espelhosDoMes(original, mes, despesas).find((d) => !d.fatPagId) ?? null)
      : null;

  const [cartao, setCartao] = useState("");
  const [vezes, setVezes] = useState("3");
  const [valorCada, setValorCada] = useState<Cents | null>(null);
  const [primeiroMes, setPrimeiroMes] = useState<YearMonth>("");
  const [erro, setErro] = useState<string | null>(null);
  const [abertaAntes, setAbertaAntes] = useState(false);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    if (aberta && espelho && mes) {
      const ini = valoresIniciaisDaDivisao(espelho, mes, cfg);
      setCartao(ini.cartao);
      setVezes(String(ini.vezes));
      setValorCada(ini.valorCada);
      setPrimeiroMes(ini.primeiroMes);
      setErro(null);
    }
  }

  const creditos = cfg.contasCartoes.filter((c) => cfg.tipoCartao[c] === "credit");
  const nVezes = Number(vezes);
  const resumo = espelho ? resumoDaDivisao(nVezes, valorCada, espelho.valor) : null;
  const dinheiro = (c: Cents) => formatMoney(c, cfg.currency);
  const aviso = espelho ? faturaJaComPagamentos(espelho, cfg) : null;

  function dividir() {
    if (!original || !mes) return;
    const entrada = { mes, cartao, vezes: nVezes, valorCada, primeiroMes };
    // Valida com a conta de agora; o id verdadeiro nasce ao gravar.
    const r = montarDivisao(
      { ...entrada, original },
      { parcelas, despesas, tipoCartao: cfg.tipoCartao },
      "validar",
    );
    if (!r.ok) {
      setErro(r.erro);
      return;
    }
    aoDividir(entrada);
  }

  return (
    <BottomSheet
      tituloFixo
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Dividir no cartão"
      tamanho="grande"
      aoFicarFechada={aoFicarFechada}
    >
      {original && espelho && mes ? (
        // O teclado numérico não tem tecla de concluir: um toque no espaço livre fecha-o.
        <Pressable
          accessible={false}
          onPress={Keyboard.dismiss}
          style={{ gap: espaco.margem, paddingBottom: espaco.margem }}
        >
          <Texto literal style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
            {`${original.descricao} · ${rotuloMes(mes)} · ${dinheiro(espelho.valor)}`}
          </Texto>
          <Seletor
            rotulo="Cartão"
            valor={cartao}
            opcoes={creditos}
            aoMudar={setCartao}
            rotuloOpcao={(c) => nomeAtualDoMetodo(cfg, c)}
            semEscolha="Escolher cartão"
            aviso="Nenhum cartão de crédito. Crie um em Definições."
          />
          <View style={{ gap: espaco.rotulo }}>
            <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>Nº de vezes</Texto>
            <TextInput
              accessibilityLabel={adaptarAoIdioma("Nº de vezes")}
              value={vezes}
              onChangeText={setVezes}
              {...propsCampo}
              keyboardType="number-pad"
              maxLength={3}
              placeholderTextColor={tema.textoSuave}
              style={{
                ...alturaDoCampo,
                borderWidth: 1,
                borderRadius: raio.pequeno,
                paddingHorizontal: espaco.bloco,
                fontSize: letra.titulo,
                backgroundColor: tema.superficie2,
                color: tema.texto,
                borderColor: tema.contorno,
              }}
            />
            {acessorio}
          </View>
          <CampoValorDestaque rotulo="Valor de cada" valor={valorCada} aoMudar={setValorCada} />
          <View style={{ gap: espaco.rotulo }}>
            <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>Primeiro mês</Texto>
            <SeletorMes mes={primeiroMes} aoMudar={setPrimeiroMes} />
          </View>
          {resumo && valorCada !== null && (
            <Texto style={{ color: tema.texto, fontSize: letra.corpo, textAlign: "center" }}>
              {`${nVezes} × ${dinheiro(valorCada)} = ${dinheiro(resumo.total)} · juros ${dinheiro(resumo.juros)}`}
            </Texto>
          )}
          {aviso && (
            <Texto style={{ color: tema.amarelo, fontSize: letra.corpo }}>
              {`A fatura de ${rotuloMes(aviso.mesFatura)} do ${nomeAtualDoMetodo(cfg, aviso.cartao)} já tem pagamentos. Sem este pagamento, pode passar a mostrar pago a mais.`}
            </Texto>
          )}
          {erro !== null && (
            <Texto
              accessibilityRole="alert"
              style={{ color: tema.vermelho, fontSize: letra.corpo, textAlign: "center" }}
            >
              {erro}
            </Texto>
          )}
          <Botao variante="primario" tamanho="grande" aoTocar={dividir}>
            Dividir
          </Botao>
        </Pressable>
      ) : null}
    </BottomSheet>
  );
}
