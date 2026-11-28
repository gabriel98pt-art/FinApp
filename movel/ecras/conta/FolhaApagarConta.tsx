// Apagar a conta (P9i), aberta DEPOIS de a «Minha conta» sair (ver `BotaoPerfil`). A senha É a
// confirmação escrita (não se pede mais nada para escrever) e o alerta a vermelho confirma. Nenhum
// botão primário: vermelho só para apagar. A senha limpa-se ao abrir, ao fechar e depois de
// qualquer resposta que não seja «nada pedido» (alerta cancelado, senha vazia); nunca sai daqui
// para a caixa, para o `erros_app`, para logs nem para o toast (ver `registo/apagarConta.ts`).
// Com `feito` avisa no toast (o `<Toast />` vive na raiz e sobrevive à saída da sessão) e a app
// volta ao ecrã de entrada.
import { useState } from "react";
import { Keyboard, Pressable } from "react-native";
import Botao from "../../componentes/Botao";
import BottomSheet from "../../componentes/BottomSheet";
import CampoTexto from "../../componentes/CampoTexto";
import { useLetraGrande } from "../../componentes/useLetraGrande";
import { apagarContaNativa } from "../../registo/apagarConta";
import { useCaixaDeSaida } from "../../sessao/useCaixaDeSaida";
import { espaco, letra, useTema } from "../../tema";
import { usePedidoUnico } from "../../componentes/usePedidoUnico";
import Texto from "../../componentes/Texto";
import { adaptarAoIdioma } from "../../idioma/idioma";
import { mostrarToast } from "@partilhado/stores/toastStore";

export const MSG_CONTA_APAGADA = "A conta e todos os dados foram apagados.";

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

  async function apagar() {
    const r = await correr(() => apagarContaNativa(senha, pendentes + quarentena.length));
    if (r && r !== "nada") setSenha("");
    if (r === "feito") mostrarToast(MSG_CONTA_APAGADA);
  }

  return (
    <BottomSheet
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
        <Botao variante="perigo" desativado={emCurso} aoTocar={() => void apagar()}>
          {emCurso ? "A apagar…" : "Apagar conta"}
        </Botao>
      </Pressable>
    </BottomSheet>
  );
}
