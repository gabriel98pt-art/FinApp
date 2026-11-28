// Caixa de saída (P3, parecer do advisor sobre a P2b): mostra FORA do modo de desenvolvimento
// quantos registos faltam enviar e o que o servidor recusou (quarentena), com «Tentar de novo» e
// «Descartar». É daqui que `MSG_RECUSADO` manda o utilizador. Nada se apaga em silêncio: descartar
// pede confirmação, e é a única forma de uma entrada recusada sair da quarentena sem ser enviada.
// «Exportar» (P9d) partilha a quarentena e as cópias brutas como texto, pelo `Share` do sistema.
import { adaptarAoIdioma } from "../idioma/idioma";
import { Share, Text, View } from "react-native";
import { CircleCheck } from "lucide-react-native";
import {
  descartarDaQuarentena,
  lerCopiasBrutas,
  lerQuarentena,
  reconectarAgora,
  recolocarDaQuarentena,
  type EntradaOutbox,
} from "@partilhado/services/outbox";
import { registrarErro } from "@partilhado/services/erroService";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import Botao from "../componentes/Botao";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import { estiloVidro, numeros } from "../componentes/base";
import EstadoVazio from "../componentes/EstadoVazio";
import Pagina from "../componentes/Pagina";
import { usePedidoUnico } from "../componentes/usePedidoUnico";
import { descreverEntrada } from "../sessao/descreverEntrada";
import { montarExportacaoCaixa } from "../sessao/exportarCaixa";
import { useCaixaDeSaida } from "../sessao/useCaixaDeSaida";
import { espaco, letra, useTema, peso } from "../tema";
import Texto from "../componentes/Texto";

/** «15/07 às 09:30», pela hora do telemóvel. */
function quando(ms: number): string {
  const d = new Date(ms);
  const dois = (n: number) => String(n).padStart(2, "0");
  return `${dois(d.getDate())}/${dois(d.getMonth() + 1)} às ${dois(d.getHours())}:${dois(d.getMinutes())}`;
}

/** Falhas inesperadas vão para `erros_app`; o utilizador vê só um aviso curto. */
function registarFalha(uid: string, err: unknown) {
  mostrarToast("Não foi possível tentar de novo.");
  void registrarErro(uid, {
    mensagem: `Caixa de saída: ${err instanceof Error ? err.message : String(err)}`,
    url: "caixa-de-saida",
    timestamp: Date.now(),
  });
}

/** A falha de exportar nunca leva a mensagem do erro: o que se partilha tem valores e descrições da
 *  conta, e `erros_app` não é sítio para eles. Fica só o tipo do erro. */
function registarFalhaExportar(uid: string, err: unknown) {
  mostrarToast("Não foi possível exportar.");
  void registrarErro(uid, {
    mensagem: `Caixa de saída: exportar falhou (${err instanceof Error ? err.name : typeof err})`,
    url: "caixa-de-saida",
    timestamp: Date.now(),
  });
}

const AVISO_EXPORTAR =
  "Exportar a caixa de saída?\nO texto inclui os valores e descrições destes registos. Partilhe só com quem vai ajudar a recuperá-los.";

export function EcraCaixaDeSaida({ recuo = 0 }: { recuo?: number }) {
  const tema = useTema();
  const moeda = useCfgStore((s) => s.cfg.currency);
  const email = useAuthStore((s) => s.sessao?.email ?? null);
  const { uid, pendentes, quarentena, copias } = useCaixaDeSaida();
  const { emCurso: aExportar, correr } = usePedidoUnico();
  const vazia = pendentes === 0 && quarentena.length === 0;

  const falhou = (err: unknown) => registarFalha(uid, err);

  async function tentarPendentes() {
    try {
      await reconectarAgora(uid);
    } catch (err) {
      falhou(err);
    }
  }

  async function tentarDeNovo(e: EntradaOutbox) {
    try {
      await recolocarDaQuarentena(uid, e.id);
    } catch (err) {
      falhou(err);
    }
  }

  async function descartar(e: EntradaOutbox) {
    const ok = await confirmarAcao(
      adaptarAoIdioma(
        "Descartar este registo?\nO servidor recusou-o. Ao descartar, o registo perde-se: deixa de existir no telemóvel e não volta a ser enviado.",
      ),
      { verbo: "Descartar", perigo: true },
    );
    if (ok) descartarDaQuarentena(uid, e.id);
  }

  /** Pergunta, lê a caixa NESTE instante (só a quarentena e as cópias brutas; a fila por enviar não
   *  sai) e entrega o texto ao `Share`. Fechar a folha de partilha sem enviar não é erro. Não muda
   *  nada na caixa. */
  function exportar() {
    return correr(async () => {
      try {
        const ok = await confirmarAcao(adaptarAoIdioma(AVISO_EXPORTAR), {
          verbo: "Exportar",
          perigo: false,
        });
        if (!ok) return;
        const message = montarExportacaoCaixa({
          quarentena: lerQuarentena(uid),
          copias: lerCopiasBrutas(uid),
          uid,
          email,
          moeda,
          agora: Date.now(),
        });
        await Share.share({ message });
      } catch (err) {
        registarFalhaExportar(uid, err);
      }
    });
  }

  return (
    <Pagina titulo="Caixa de saída" tituloVisivel style={{ paddingBottom: recuo }}>
      <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
        Os registos ficam guardados no telemóvel e seguem para a sua conta quando houver rede.
      </Texto>

      {vazia ? (
        <EstadoVazio
          Icone={CircleCheck}
          mensagem="Tudo enviado"
          sub={
            copias > 0
              ? "Nada à espera. Ficaram dados que não se conseguiram ler; pode exportá-los."
              : "Não há registos à espera nem recusados."
          }
        />
      ) : null}

      {pendentes > 0 && (
        <View style={[estiloVidro(tema), { padding: espaco.margem, gap: espaco.bloco }]}>
          <Texto
            accessibilityRole="header"
            style={{ color: tema.texto, fontSize: letra.cabecalho, fontWeight: peso.medio }}
          >
            Por enviar
          </Texto>
          <Texto style={{ color: tema.texto, fontSize: letra.titulo, ...numeros }}>
            {pendentes === 1
              ? "1 registo à espera de rede"
              : `${pendentes} registos à espera de rede`}
          </Texto>
          <Botao variante="neutro" tamanho="pequeno" aoTocar={() => void tentarPendentes()}>
            Tentar de novo
          </Botao>
        </View>
      )}

      {quarentena.length > 0 && (
        <View style={[estiloVidro(tema), { padding: espaco.margem, gap: espaco.bloco }]}>
          <Texto
            accessibilityRole="header"
            style={{ color: tema.texto, fontSize: letra.cabecalho, fontWeight: peso.medio }}
          >
            Recusados pelo servidor
          </Texto>
          <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
            Ficam guardados aqui até decidir. Pode tentar enviar de novo ou descartar.
          </Texto>
          {quarentena.map((e) => {
            const d = descreverEntrada(e, moeda);
            return (
              <View
                key={e.id}
                style={{
                  gap: espaco.medio,
                  paddingTop: espaco.bloco,
                  borderTopWidth: 1,
                  borderTopColor: tema.separador,
                }}
              >
                <View accessible style={{ gap: espaco.fino }}>
                  <Text style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
                    {quando(e.criadoEm)}
                  </Text>
                  {d.linhas.map((l, i) => (
                    <Text key={i} style={{ color: tema.texto, fontSize: letra.titulo }}>
                      {l}
                    </Text>
                  ))}
                  {d.resto > 0 && (
                    <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
                      e mais {d.resto}
                    </Texto>
                  )}
                </View>
                <View style={{ flexDirection: "row", gap: espaco.medio }}>
                  <Botao variante="neutro" tamanho="pequeno" aoTocar={() => void tentarDeNovo(e)}>
                    Tentar de novo
                  </Botao>
                  <Botao variante="perigo" tamanho="pequeno" aoTocar={() => void descartar(e)}>
                    Descartar
                  </Botao>
                </View>
              </View>
            );
          })}
        </View>
      )}

      {quarentena.length > 0 || copias > 0 ? (
        <Botao variante="neutro" carregando={aExportar} aoTocar={() => void exportar()}>
          Exportar
        </Botao>
      ) : null}
    </Pagina>
  );
}
