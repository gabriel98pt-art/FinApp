// «Editar parcela» (P5c): porte do `FormParcela` de `pages/Parcelas.tsx` no modo de edição (criar
// faz-se pelo «+», Nova despesa, Parcelada, desde a P4e). Total, descrição, nº de parcelas, primeiro
// mês, dia do vencimento, categoria, cartão, serviço de prestações e débito direto, tudo na MESMA
// folha. Grava a parcela INTEIRA no mesmo caminho (`editarParcela`): as marcas de pago e os acertos
// de cada mês mantêm-se tal e qual, como na web. Não há botão de apagar aqui (a web tem): apaga-se
// pelo detalhe da parcela. A parcela é lida da conta no momento de gravar; se desapareceu, diz-se.
import { useAcessorioConcluir } from "../componentes/AcessorioConcluir";
import { useEffect, useRef, useState } from "react";
import { Keyboard, Pressable, TextInput, View } from "react-native";
import { CloudUpload } from "lucide-react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useParcelasStore } from "@partilhado/stores/parcelasStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import type { Id } from "@partilhado/types";
import { rotuloContaComTipo } from "../registo/rotuloConta";
import {
  camposDaEdicao,
  mesesPagosAfetados,
  montarEdicaoParcela,
  type EntradaEdicaoParcela,
} from "@partilhado/utils/cartoes-e-parcelas/montarEdicaoParcela";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import { MSG_SEM_SESSAO } from "../registo/registarLancamento";
import { editarParcela, MSG_PARCELA_JA_NAO_EXISTE } from "../registo/registarParcelas";
import Botao from "../componentes/Botao";
import PainelFlutuante from "../componentes/PainelFlutuante";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import CampoValorDestaque from "../componentes/CampoValorDestaque";
import Segmentado from "../componentes/Segmentado";
import Seletor from "../componentes/Seletor";
import SeletorCategoria from "../componentes/SeletorCategoria";
import SeletorMes from "../componentes/SeletorMes";
import { espaco, letra, raio, useTema, peso, icones } from "../tema";
import Texto from "../componentes/Texto";
import { adaptarAoIdioma } from "../idioma/idioma";
import { useAlturaDoCampo, useLetraGrande } from "../componentes/useLetraGrande";

const SIM_NAO = [
  { valor: "sim", rotulo: "Sim" },
  { valor: "nao", rotulo: "Não" },
] as const;

type Campos = Omit<EntradaEdicaoParcela, "tipoCartao">;

// A web não reconcilia nada ao mudar o plano de uma parcela com meses pagos. A nativa mantém a
// capacidade mas pede confirmação antes de gravar (ver `mesesPagosAfetados`).
export const PERGUNTA_MESES_FORA =
  "Há meses já pagos que ficam fora do novo plano. O lançamento desse mês deixa de aparecer no extrato e nos totais do mês. Quer continuar?";
export const PERGUNTA_MESES_DESLOCADOS =
  "O primeiro mês muda e há meses já pagos. Os pagamentos ficam nos mesmos meses, mas passam a ter outro número de parcela. Quer continuar?";
export const MSG_PARCELA_MUDOU = "A parcela mudou entretanto. Veja os valores e tente de novo.";

export default function FolhaEditarParcela({
  aberta,
  parcelaId,
  aoVoltar,
  aoFechar,
  aoFicarFechada,
}: {
  aberta: boolean;
  parcelaId: Id | null;
  aoVoltar?: () => void;
  aoFechar: () => void;
  aoFicarFechada?: () => void;
}) {
  const tema = useTema();
  const alturaDoCampo = useAlturaDoCampo();
  const letraGrande = useLetraGrande();
  const { propsCampo, acessorio } = useAcessorioConcluir();
  const uid = useAuthStore((s) => s.sessao?.uid);
  const cfg = useCfgStore((s) => s.cfg);
  const parcelas = useParcelasStore((s) => s.itens);
  const estiloCampo = {
    ...alturaDoCampo,
    borderWidth: 1,
    borderRadius: raio.pequeno,
    paddingHorizontal: espaco.bloco,
    fontSize: letra.titulo,
    backgroundColor: tema.superficie2,
    color: tema.texto,
    borderColor: tema.contorno,
  } as const;

  // A parcela e os campos fixam-se ao abrir: o que muda na conta enquanto se escreve não pode
  // trocar o que está no ecrã.
  const [idAtual, setIdAtual] = useState<Id | null>(parcelaId);
  const [campos, setCampos] = useState<Campos | null>(null);
  const [inicial, setInicial] = useState<Campos | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [guardadoNoTelemovel, setGuardadoNoTelemovel] = useState(false);
  // Cada abertura é uma geração: um aviso que chega depois de a folha fechar não pode fechar nem
  // pintar a seguinte.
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
      const p = parcelas.find((x) => x.id === parcelaId);
      const iniciais = p ? camposDaEdicao(p) : null;
      setGeracao((g) => g + 1);
      setIdAtual(parcelaId);
      setCampos(iniciais);
      setInicial(iniciais);
      setErro(null);
      setSalvando(false);
      setGuardadoNoTelemovel(false);
    }
  }

  const parcela = parcelas.find((x) => x.id === idAtual);
  const mudar = (c: Partial<Campos>) => setCampos((a) => (a ? { ...a, ...c } : a));
  const sujo =
    campos !== null && inicial !== null && JSON.stringify(campos) !== JSON.stringify(inicial);
  const cartaoCredito = campos !== null && cfg.tipoCartao[campos.cartao] === "credit";

  async function guardar() {
    if (emCurso.current || !campos) return;
    if (!uid) {
      mostrarToast(MSG_SEM_SESSAO);
      return;
    }
    // Lida da conta agora, não a de quando a folha abriu.
    const atual = useParcelasStore.getState().itens.find((x) => x.id === idAtual);
    if (!atual) {
      setErro(MSG_PARCELA_JA_NAO_EXISTE);
      return;
    }
    emCurso.current = true;
    const minha = geracaoAtual.current;
    setSalvando(true);
    setErro(null);
    const entrada = { ...campos, tipoCartao: cfg.tipoCartao };
    // Se o novo plano deixa meses pagos de fora ou muda o número deles, pergunta primeiro. Uma
    // entrada inválida segue para `editarParcela`, que diz porquê.
    let base = atual;
    const antes = montarEdicaoParcela(atual, entrada);
    if (antes.ok) {
      const afetados = mesesPagosAfetados(atual, antes.parcela);
      if (afetados.fora.length > 0 || afetados.deslocados.length > 0) {
        const sim = await confirmarAcao(
          adaptarAoIdioma(
            afetados.fora.length > 0 ? PERGUNTA_MESES_FORA : PERGUNTA_MESES_DESLOCADOS,
          ),
          { verbo: "Continuar", perigo: false },
        );
        if (geracaoAtual.current !== minha) return;
        if (!sim) {
          emCurso.current = false;
          setSalvando(false);
          return;
        }
        // Passou tempo: se outro aparelho mexeu na parcela, o que se confirmou já não vale.
        const depois = useParcelasStore.getState().itens.find((x) => x.id === idAtual);
        const r2 = depois ? montarEdicaoParcela(depois, entrada) : null;
        if (
          !depois ||
          !r2?.ok ||
          JSON.stringify(mesesPagosAfetados(depois, r2.parcela)) !== JSON.stringify(afetados)
        ) {
          emCurso.current = false;
          setSalvando(false);
          setErro(depois ? MSG_PARCELA_MUDOU : MSG_PARCELA_JA_NAO_EXISTE);
          return;
        }
        base = depois;
      }
    }
    const avisar = (mensagem: string) => {
      if (geracaoAtual.current === minha && mensagem === MSG_PENDENTE) {
        setGuardadoNoTelemovel(true);
        return;
      }
      mostrarToast(mensagem);
      if (geracaoAtual.current === minha) aoFechar();
    };
    const r = await editarParcela(uid, base, entrada, avisar);
    if (geracaoAtual.current !== minha) return;
    // Pedido ou guardado: a folha fecha ou muda de ecrã. Só uma recusa deixa corrigir e repetir.
    if (r.estado === "invalido" || r.estado === "recusado") {
      emCurso.current = false;
      setSalvando(false);
      setErro(r.erro);
    } else if (r.estado === "guardado") {
      setGuardadoNoTelemovel(true);
    }
  }

  return (
    <PainelFlutuante
      tituloFixo
      aberta={aberta}
      aoVoltar={aoVoltar}
      aoFechar={aoFechar}
      aoFicarFechada={aoFicarFechada}
      titulo="Editar parcela"
      tamanho="grande"
      temAlteracoes={aberta && sujo && !salvando && !guardadoNoTelemovel}
    >
      {guardadoNoTelemovel ? (
        <View style={{ gap: espaco.margem, paddingVertical: espaco.secao, alignItems: "center" }}>
          <CloudUpload size={icones.grande} color={tema.destaqueTexto} />
          <Texto
            accessibilityRole="alert"
            style={{
              color: tema.texto,
              fontSize: letra.titulo,
              fontWeight: peso.medio,
              textAlign: "center",
            }}
          >
            {MSG_PENDENTE}
          </Texto>
          <View style={{ alignSelf: "stretch" }}>
            <Botao variante="primario" tamanho="grande" aoTocar={aoFechar}>
              Concluir
            </Botao>
          </View>
        </View>
      ) : parcela && campos ? (
        // O teclado numérico não tem tecla de concluir: um toque no espaço livre fecha-o.
        <Pressable accessible={false} onPress={Keyboard.dismiss} style={{ gap: espaco.bloco }}>
          <CampoValorDestaque
            rotulo="Quanto no total?"
            valor={campos.total}
            aoMudar={(v) => mudar({ total: v })}
            disabled={salvando}
          />
          <View style={{ gap: espaco.rotulo }}>
            <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>Descrição</Texto>
            <TextInput
              accessibilityLabel={adaptarAoIdioma("Descrição")}
              value={campos.descricao}
              onChangeText={(t) => mudar({ descricao: t })}
              editable={!salvando}
              maxLength={120}
              returnKeyType="done"
              placeholderTextColor={tema.textoSuave}
              style={estiloCampo}
            />
          </View>
          <View
            style={{
              flexDirection: letraGrande ? "column" : "row",
              gap: espaco.bloco,
            }}
          >
            <View style={{ flex: 1, gap: espaco.rotulo }}>
              <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>Nº parcelas</Texto>
              <TextInput
                accessibilityLabel={adaptarAoIdioma("Nº parcelas")}
                value={campos.numParcelas}
                onChangeText={(t) => mudar({ numParcelas: t })}
                editable={!salvando}
                {...propsCampo}
                keyboardType="number-pad"
                maxLength={3}
                placeholderTextColor={tema.textoSuave}
                style={estiloCampo}
              />
            </View>
            <View style={{ flex: 1, gap: espaco.rotulo }}>
              <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
                Dia do vencimento
              </Texto>
              <TextInput
                accessibilityLabel={adaptarAoIdioma("Dia do vencimento")}
                value={campos.diaVencimento}
                onChangeText={(t) => mudar({ diaVencimento: t })}
                editable={!salvando}
                {...propsCampo}
                keyboardType="number-pad"
                maxLength={2}
                placeholder="1-31"
                placeholderTextColor={tema.textoSuave}
                style={estiloCampo}
              />
            </View>
          </View>
          {acessorio}
          <View style={{ gap: espaco.rotulo }}>
            <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>Primeiro mês</Texto>
            <SeletorMes mes={campos.primeiroMes} aoMudar={(m) => mudar({ primeiroMes: m })} />
          </View>
          <View
            style={{
              borderWidth: 1,
              borderColor: tema.contorno,
              borderRadius: raio.cartao,
              paddingHorizontal: espaco.medio,
            }}
          >
            <SeletorCategoria
              variante="linha"
              rotulo="Categoria"
              valor={campos.categoria}
              opcoes={cfg.categoriasDespesa}
              aoMudar={(c) => mudar({ categoria: c })}
              rotuloVazio="Parcelas"
              aviso="Nenhuma categoria ainda. Crie em Definições."
              desativado={salvando}
            />
            <View style={{ borderTopWidth: 1, borderTopColor: tema.separador }}>
              <Seletor
                variante="linha"
                rotulo="Cartão (opcional)"
                rotuloVisivel="Cartão"
                valor={campos.cartao}
                opcoes={cfg.contasCartoes}
                aoMudar={(c) => mudar({ cartao: c })}
                rotuloOpcao={(c) => rotuloContaComTipo(cfg, c)}
                rotuloVazio="Sem cartão"
                desativado={salvando}
              />
            </View>
            <View style={{ borderTopWidth: 1, borderTopColor: tema.separador }}>
              <Seletor
                variante="linha"
                rotulo="Serviço de prestações (opcional)"
                rotuloVisivel="Serviço"
                valor={campos.intermediador}
                opcoes={cfg.intermediadoresParcelamento}
                aoMudar={(i) => mudar({ intermediador: i })}
                rotuloVazio="Nenhum serviço"
                aviso="Nenhum serviço guardado ainda. Adicione um na lista no fim do ecrã."
                desativado={salvando}
              />
            </View>
          </View>
          {cartaoCredito ? (
            <View style={{ gap: espaco.rotulo }}>
              <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
                Débito direto: entra na fatura do cartão
              </Texto>
              <Segmentado
                rotulo="Débito direto"
                estilo="pilulas"
                opcoes={SIM_NAO}
                valor={campos.debitoDireto ? "sim" : "nao"}
                aoMudar={(v) => mudar({ debitoDireto: v === "sim" })}
              />
            </View>
          ) : null}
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
            Guardar alterações
          </Botao>
        </Pressable>
      ) : null}
    </PainelFlutuante>
  );
}
