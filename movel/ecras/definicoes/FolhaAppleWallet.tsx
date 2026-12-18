// Ecrã «Apple Wallet» (Definições › Registo, só iOS): guia passo a passo para ligar a automação
// «Transação» do app Atalhos à ação nativa `Registar pagamento` da Control Fin, mostra os nomes
// exatos das contas/cartões da conta e lista compras recebidas que ficaram «a rever».
import { useMemo, useRef, useState } from "react";
import { Linking, Text, View } from "react-native";
import { ExternalLink, Trash2, Wallet } from "lucide-react-native";
import { armazem } from "@partilhado/services/plataformaOutbox";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { parseMoney } from "@partilhado/utils/dinheiro/money";
import { descartarARever, lerARever, type ItemARever } from "../../atalho/filaAtalho";
import { comOpacidade, estiloVidro, numeros } from "../../componentes/base";
import Botao from "../../componentes/Botao";
import EcraSobreposto, { EntradaEscalonada } from "../../componentes/EcraSobreposto";
import QuadroResumo, { NotaDoQuadro } from "../../componentes/QuadroResumo";
import Texto from "../../componentes/Texto";
import type { PedidoRegisto } from "../../navegacao/linkRegisto";
import { usePedidoRegistoStore } from "../../navegacao/pedidoRegisto";
import { alvo, espaco, icones, letra, peso, raio, useTema } from "../../tema";

const PASSOS = [
  {
    titulo: "Abra o app Atalhos",
    detalhe: "Toque na aba Automação em baixo e depois no botão + no canto superior direito.",
  },
  {
    titulo: "Escolha Transação (Apple Wallet)",
    detalhe: "Selecione o cartão com que costuma pagar, ou deixe em Qualquer cartão.",
  },
  {
    titulo: "Ative a execução silenciosa",
    detalhe: "Marque Executar imediatamente e desligue Notificar ao executar.",
  },
  {
    titulo: "Adicione a ação Control Fin",
    detalhe: "Toque em Nova automação em branco, procure Control Fin e escolha Registar pagamento.",
  },
  {
    titulo: "Ligue os três campos",
    detalhe:
      "Ligue Valor e Comerciante às variáveis da transação. Em Cartão ou conta, escreva o nome exato do cartão abaixo (ou use Cartão ou Passe).",
  },
] as const;

/** Extrai o que for aproveitável do JSON bruto de um item «a rever» para pré-preencher o registo. */
export function pedidoDoItemARever(item: ItemARever): PedidoRegisto {
  let valor: number | undefined;
  let descricao: string | undefined;
  try {
    const bruto = JSON.parse(item.bruto) as Record<string, unknown>;
    if (typeof bruto.valor === "string") {
      const centimos = parseMoney(bruto.valor.replace(/\b(EUR|USD|GBP|BRL)\b/gi, ""));
      if (centimos !== null && centimos > 0) valor = centimos;
    }
    if (typeof bruto.comerciante === "string" && bruto.comerciante.trim() !== "") {
      descricao = bruto.comerciante.trim();
    }
  } catch {
    // Bruto ilegível: abre o registo de despesa em branco.
  }
  return {
    tipo: "despesa",
    ...(valor !== undefined ? { valor } : {}),
    ...(descricao !== undefined ? { descricao } : {}),
  };
}

function enviarPedidoRegisto(pedido: PedidoRegisto): void {
  usePedidoRegistoStore.getState().guardar(pedido, Date.now());
}

export default function FolhaAppleWallet({
  aberta,
  aoFechar,
}: {
  aberta: boolean;
  aoFechar: () => void;
}) {
  const tema = useTema();
  const uid = useAuthStore((s) => s.sessao?.uid);
  const contas = useCfgStore((s) => s.cfg.contasCartoes);
  const [versaoLista, setVersaoLista] = useState(0);
  const pedidoPendente = useRef<PedidoRegisto | null>(null);

  const itens = useMemo(() => {
    void versaoLista;
    const store = armazem();
    if (!aberta || !uid || !store) return [];
    return lerARever(store, uid);
  }, [aberta, uid, versaoLista]);

  const descartar = (nome: string) => {
    const store = armazem();
    if (!uid || !store) return;
    descartarARever(store, uid, nome);
    setVersaoLista((v) => v + 1);
  };

  const registar = (item: ItemARever) => {
    descartar(item.nome);
    pedidoPendente.current = pedidoDoItemARever(item);
    aoFechar();
  };

  const abrirAtalhos = () => {
    void Linking.openURL("shortcuts://").catch(() => {
      mostrarToast("Não foi possível abrir o app Atalhos.");
    });
  };

  const aoFicarFechada = () => {
    const pedido = pedidoPendente.current;
    pedidoPendente.current = null;
    if (pedido) enviarPedidoRegisto(pedido);
  };

  return (
    <EcraSobreposto
      tituloFixo
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Apple Wallet"
      aoFicarFechada={aoFicarFechada}
    >
      <View style={{ gap: espaco.margem }}>
        <EntradaEscalonada indice={0}>
          <QuadroResumo rotulo="Registo automático" destaque>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: espaco.bloco,
                marginTop: espaco.pequeno,
              }}
            >
              <Wallet size={icones.grande} color={tema.sobreDegrade} />
              <Texto
                style={{
                  flex: 1,
                  color: tema.sobreDegrade,
                  fontSize: letra.titulo,
                  fontWeight: peso.medio,
                }}
              >
                Registe compras feitas com iPhone ou Apple Watch em segundo plano.
              </Texto>
            </View>
            <NotaDoQuadro sobreDestaque>
              A importação de extrato reconhece estas compras e evita duplicados.
            </NotaDoQuadro>
          </QuadroResumo>
        </EntradaEscalonada>

        {itens.length > 0 && (
          <EntradaEscalonada indice={1}>
            <View style={{ gap: espaco.medio }}>
              <Texto
                accessibilityRole="header"
                style={{ color: tema.texto, fontSize: letra.cabecalho, fontWeight: peso.medio }}
              >
                {`Por rever (${itens.length})`}
              </Texto>
              <View
                style={[
                  estiloVidro(tema),
                  { paddingHorizontal: espaco.margem, paddingVertical: espaco.pequeno },
                ]}
              >
                {itens.map((item, i) => (
                  <View
                    key={item.nome}
                    style={{
                      paddingVertical: espaco.bloco,
                      borderTopWidth: i === 0 ? 0 : 1,
                      borderTopColor: tema.separador,
                      gap: espaco.medio,
                    }}
                  >
                    <View style={{ gap: espaco.fino }}>
                      <Texto
                        literal
                        style={{
                          color: tema.texto,
                          fontSize: letra.titulo,
                          fontWeight: peso.medio,
                        }}
                      >
                        {item.resumo}
                      </Texto>
                      <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
                        {item.motivo}
                      </Texto>
                    </View>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: espaco.medio }}>
                      <Botao variante="secundario" tamanho="pequeno" aoTocar={() => registar(item)}>
                        Registar manualmente
                      </Botao>
                      <Botao
                        variante="perigo"
                        tamanho="pequeno"
                        soIcone
                        accessibilityLabel="Descartar pagamento"
                        aoTocar={() => descartar(item.nome)}
                      >
                        <Trash2 size={icones.pequeno} color={tema.vermelho} />
                      </Botao>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          </EntradaEscalonada>
        )}

        <EntradaEscalonada indice={itens.length > 0 ? 2 : 1}>
          <View style={{ gap: espaco.medio }}>
            <Texto
              accessibilityRole="header"
              style={{ color: tema.texto, fontSize: letra.cabecalho, fontWeight: peso.medio }}
            >
              Como configurar
            </Texto>
            <View
              style={[
                estiloVidro(tema),
                { paddingHorizontal: espaco.margem, paddingVertical: espaco.pequeno },
              ]}
            >
              {PASSOS.map((passo, i) => (
                <View
                  key={passo.titulo}
                  style={{
                    flexDirection: "row",
                    alignItems: "flex-start",
                    gap: espaco.bloco,
                    paddingVertical: espaco.bloco,
                    borderTopWidth: i === 0 ? 0 : 1,
                    borderTopColor: tema.separador,
                  }}
                >
                  <View
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: 14,
                      backgroundColor: comOpacidade(tema.destaque, 0.14),
                      alignItems: "center",
                      justifyContent: "center",
                      marginTop: espaco.fino,
                    }}
                  >
                    <Text
                      style={{
                        color: tema.destaqueTexto,
                        fontSize: letra.corpo,
                        fontWeight: peso.forte,
                        ...numeros,
                      }}
                    >
                      {i + 1}
                    </Text>
                  </View>
                  <View style={{ flex: 1, gap: espaco.fino }}>
                    <Texto
                      style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.medio }}
                    >
                      {passo.titulo}
                    </Texto>
                    <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
                      {passo.detalhe}
                    </Texto>
                  </View>
                </View>
              ))}
            </View>
          </View>
        </EntradaEscalonada>

        {contas.length > 0 && (
          <EntradaEscalonada indice={itens.length > 0 ? 3 : 2}>
            <View style={{ gap: espaco.medio }}>
              <Texto
                accessibilityRole="header"
                style={{ color: tema.texto, fontSize: letra.cabecalho, fontWeight: peso.medio }}
              >
                Os seus cartões e contas
              </Texto>
              <View
                style={[
                  estiloVidro(tema),
                  {
                    padding: espaco.margem,
                    flexDirection: "row",
                    flexWrap: "wrap",
                    gap: espaco.medio,
                  },
                ]}
              >
                {contas.map((nome) => (
                  <View
                    key={nome}
                    style={{
                      minHeight: alvo - 8,
                      justifyContent: "center",
                      paddingHorizontal: espaco.bloco,
                      borderRadius: raio.capsula,
                      backgroundColor: tema.superficie2,
                      borderWidth: 1,
                      borderColor: tema.contorno,
                    }}
                  >
                    <Texto
                      literal
                      style={{ color: tema.texto, fontSize: letra.corpo, fontWeight: peso.medio }}
                    >
                      {nome}
                    </Texto>
                  </View>
                ))}
              </View>
            </View>
          </EntradaEscalonada>
        )}

        <EntradaEscalonada indice={itens.length > 0 ? 4 : 3}>
          <View style={{ gap: espaco.bloco }}>
            <Botao
              variante="primario"
              tamanho="grande"
              icone={<ExternalLink size={icones.pequeno} color={tema.sobreBotao} />}
              aoTocar={abrirAtalhos}
            >
              <Texto
                style={{ color: tema.sobreBotao, fontSize: letra.titulo, fontWeight: peso.forte }}
              >
                Abrir Atalhos
              </Texto>
            </Botao>
            <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo, textAlign: "center" }}>
              O Apple Pay em sites ou apps não dispara a automação do iOS: registe essas compras
              normalmente pelo botão +.
            </Texto>
          </View>
        </EntradaEscalonada>
      </View>
    </EcraSobreposto>
  );
}
