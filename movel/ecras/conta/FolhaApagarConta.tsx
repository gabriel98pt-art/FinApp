// Apagar a conta (P9i), aberta do ecrã «Minha conta» (`EcraConta`, lote A2). A senha É a
// confirmação escrita (não se pede mais nada para escrever) e o alerta a vermelho confirma. Nenhum
// botão primário: vermelho só para apagar. A senha limpa-se ao abrir, ao fechar e depois de
// qualquer resposta que não seja «nada pedido» (alerta cancelado, senha vazia); nunca sai daqui
// para a caixa, para o `erros_app`, para logs nem para o toast (ver `registo/apagarConta.ts`).
// Com `feito` avisa no toast (o `<Toast />` vive na raiz e sobrevive à saída da sessão) e a app
// volta ao ecrã de entrada. Quem entrou pela Apple ou pelo Google e não tem senha confirma por eles
// (`user.providerData`, ver `confirmacaoDaConta`): sem campo, o botão abre a Apple ou o Google.
import { useState } from "react";
import { Keyboard, Pressable } from "react-native";
import Botao from "../../componentes/Botao";
import PainelFlutuante from "../../componentes/PainelFlutuante";
import CampoTexto from "../../componentes/CampoTexto";
import { useLetraGrande } from "../../componentes/useLetraGrande";
import { apagarContaNativa, apagarContaNativaSocial } from "../../registo/apagarConta";
import { confirmacaoDaConta } from "../../conta/entrarSocial";
import { useCaixaDeSaida } from "../../sessao/useCaixaDeSaida";
import { espaco, letra, useTema } from "../../tema";
import { usePedidoUnico } from "../../componentes/usePedidoUnico";
import Texto from "../../componentes/Texto";
import { adaptarAoIdioma } from "../../idioma/idioma";
import { mostrarToast } from "@partilhado/stores/toastStore";

export const MSG_CONTA_APAGADA = "A conta e todos os dados foram apagados.";

const CONFIRMAR_COM = { apple: "Confirmar com a Apple", google: "Confirmar com o Google" } as const;

export const NOTA_APAGAR_CONTA =
  "Apaga a conta e todos os dados guardados nela, sem volta. Se quiser ficar com uma cópia, exporte o backup antes.";

export default function FolhaApagarConta({
  aberta,
  aoFechar,
}: {
  aberta: boolean;
  aoFechar: () => void;
}) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  const { pendentes, quarentena } = useCaixaDeSaida();
  const [senha, setSenha] = useState("");
  const { emCurso, correr } = usePedidoUnico();

  // A senha não fica à espera num campo: recomeça vazia ao abrir e ao fechar ("ajustar estado
  // durante o render").
  const [abertaAntes, setAbertaAntes] = useState(false);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    setSenha("");
  }

  const confirmacao = confirmacaoDaConta();

  async function apagar() {
    const registos = pendentes + quarentena.length;
    const r = await correr(() =>
      confirmacao === "senha"
        ? apagarContaNativa(senha, registos)
        : apagarContaNativaSocial(confirmacao, registos),
    );
    if (r && r !== "nada") setSenha("");
    if (r === "feito") mostrarToast(MSG_CONTA_APAGADA);
  }

  return (
    <PainelFlutuante
      tituloFixo
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Apagar a conta"
      tamanho={letraGrande ? "grande" : "conteudo"}
    >
      <Pressable
        accessible={false}
        onPress={Keyboard.dismiss}
        style={{ gap: espaco.margem, paddingBottom: espaco.margem }}
      >
        <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>{NOTA_APAGAR_CONTA}</Texto>
        {confirmacao === "senha" && (
          <CampoTexto
            rotulo="Senha"
            accessibilityLabel={adaptarAoIdioma("Senha para apagar a conta")}
            value={senha}
            onChangeText={setSenha}
            editable={!emCurso}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="current-password"
            textContentType="password"
          />
        )}
        <Botao variante="perigo" desativado={emCurso} aoTocar={() => void apagar()}>
          {emCurso
            ? "A apagar…"
            : confirmacao === "senha"
              ? "Apagar conta"
              : CONFIRMAR_COM[confirmacao]}
        </Botao>
      </Pressable>
    </PainelFlutuante>
  );
}
