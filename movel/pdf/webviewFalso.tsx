// WebView de mentira para os testes do jest (a verdadeira é nativa). Regista as mensagens
// pedidas por `injectJavaScript` e deixa o teste enviar mensagens como se viessem da página.
import { Component } from "react";
import { View } from "react-native";

interface Props {
  onMessage: (evento: { nativeEvent: { data: string } }) => void;
}

export const controle: { atual: WebView | null; injetado: string[] } = {
  atual: null,
  injetado: [],
};

export class WebView extends Component<Props> {
  constructor(props: Props) {
    super(props);
    controle.atual = this;
  }
  injectJavaScript(codigo: string) {
    controle.injetado.push(codigo);
  }
  enviar(mensagem: object) {
    this.props.onMessage({ nativeEvent: { data: JSON.stringify(mensagem) } });
  }
  render() {
    return <View testID="webview" />;
  }
}
