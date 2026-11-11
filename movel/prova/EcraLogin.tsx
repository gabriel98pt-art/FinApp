// Login real (e-mail e senha) para a P0. Os componentes base (`Botao`, campos) chegam na P1;
// até lá, controlos simples com os tokens do tema e alvos de 44 pt.
import { useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { entrar, mensagemDeErroAuth } from "@partilhado/services/authService";
import { alvo, letra, raio, useTema } from "../tema";

export function EcraLogin() {
  const tema = useTema();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [aEntrar, setAEntrar] = useState(false);

  async function submeter() {
    setErro("");
    setAEntrar(true);
    try {
      await entrar(email.trim(), senha);
    } catch (e) {
      setErro(mensagemDeErroAuth(e));
    } finally {
      setAEntrar(false);
    }
  }

  const desativado = aEntrar || !email || !senha;
  const campo = [
    estilos.campo,
    { backgroundColor: tema.superficie, color: tema.texto, borderColor: tema.contorno },
  ];
  return (
    <View style={estilos.caixa}>
      <Text style={[estilos.titulo, { color: tema.texto }]}>FinApp</Text>
      <TextInput
        style={campo}
        value={email}
        onChangeText={setEmail}
        placeholder="E-mail"
        placeholderTextColor={tema.textoSuave}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        textContentType="emailAddress"
        accessibilityLabel="E-mail"
      />
      <TextInput
        style={campo}
        value={senha}
        onChangeText={setSenha}
        placeholder="Senha"
        placeholderTextColor={tema.textoSuave}
        secureTextEntry
        textContentType="password"
        accessibilityLabel="Senha"
      />
      {erro ? <Text style={{ color: tema.vermelho }}>{erro}</Text> : null}
      <Pressable
        accessibilityRole="button"
        disabled={desativado}
        onPress={submeter}
        style={({ pressed }) => [
          estilos.botao,
          { backgroundColor: tema.botao, opacity: pressed || desativado ? 0.6 : 1 },
        ]}
      >
        {aEntrar ? (
          <ActivityIndicator color={tema.sobreBotao} />
        ) : (
          <Text style={[estilos.textoBotao, { color: tema.sobreBotao }]}>Entrar</Text>
        )}
      </Pressable>
    </View>
  );
}

const estilos = StyleSheet.create({
  caixa: { flex: 1, justifyContent: "center", padding: 24, gap: 12 },
  titulo: { fontSize: letra.destaque + 8, fontWeight: "700", marginBottom: 12 },
  campo: {
    minHeight: alvo + 4,
    borderWidth: 1,
    borderRadius: raio.pequeno + 3,
    paddingHorizontal: 14,
    fontSize: letra.cabecalho,
  },
  botao: {
    minHeight: alvo + 4,
    borderRadius: raio.pequeno + 3,
    alignItems: "center",
    justifyContent: "center",
  },
  textoBotao: { fontSize: letra.cabecalho, fontWeight: "600" },
});
