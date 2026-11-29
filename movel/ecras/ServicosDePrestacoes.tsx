// «Serviços de prestações» (P5c): a lista dos serviços (Klarna, Scalapay...) que dividem a compra em
// prestações quando isso não é do cartão. Vive em Parcelas, junto de quem a usa, como na web. No
// código chama-se «intermediadores» (é o nome do campo guardado); no ecrã ninguém diz isso. Registar
// e apagar passam pela configuração (a lista grava-se inteira); as parcelas já criadas guardam o
// nome, por isso apagar um serviço não as muda.
import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { X } from "lucide-react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { MSG_PENDENTE } from "@partilhado/utils/dados/erroDados";
import Botao from "../componentes/Botao";
import { confirmarAcao } from "../componentes/ConfirmarAcao";
import { MSG_SEM_SESSAO } from "../registo/registarLancamento";
import { apagarServico, registarServico } from "../registo/registarParcelas";
import { alvo, espaco, letra, peso, raio, useTema, icones } from "../tema";
import Toque from "../componentes/Toque";
import Texto from "../componentes/Texto";
import { adaptarAoIdioma, fraseComDado } from "../idioma/idioma";
import { useAlturaDoCampo } from "../componentes/useLetraGrande";

export default function ServicosDePrestacoes() {
  const tema = useTema();
  const alturaDoCampo = useAlturaDoCampo();
  const uid = useAuthStore((s) => s.sessao?.uid);
  const cfg = useCfgStore((s) => s.cfg);
  const [nome, setNome] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const servicos = cfg.intermediadoresParcelamento;

  async function registar() {
    if (ocupado) return;
    if (!uid) {
      mostrarToast(MSG_SEM_SESSAO);
      return;
    }
    setOcupado(true);
    // A lista de agora, não a do último desenho: a lista grava-se inteira.
    const r = await registarServico(uid, useCfgStore.getState().cfg, nome);
    setOcupado(false);
    if (r.estado === "invalido" || r.estado === "recusado") mostrarToast(r.erro);
    else {
      if (r.estado === "guardado") mostrarToast(MSG_PENDENTE);
      setNome("");
    }
  }

  async function apagar(servico: string) {
    if (!(await confirmarAcao(fraseComDado("Apagar {}? Parcelas já criadas não mudam.", servico))))
      return;
    if (!uid) {
      mostrarToast(MSG_SEM_SESSAO);
      return;
    }
    // A lista de agora, não a de quando se tocou: outro aparelho pode tê-la mudado.
    const atual = useCfgStore.getState().cfg;
    const r = await apagarServico(uid, atual, servico);
    if (r.estado === "invalido" || r.estado === "recusado") mostrarToast(r.erro);
    else if (r.estado === "guardado") mostrarToast(MSG_PENDENTE);
  }

  return (
    <View style={{ gap: espaco.medio }}>
      <Texto
        accessibilityRole="header"
        style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.medio }}
      >
        Serviços de prestações
      </Texto>
      <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
        Empresas que dividem a compra em prestações, quando o pagamento em prestações não é do
        cartão (ex.: Klarna).
      </Texto>
      {servicos.length > 0 && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: espaco.medio }}>
          {servicos.map((s) => (
            <View
              key={s}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: espaco.pequeno,
                paddingLeft: espaco.bloco,
                borderRadius: raio.capsula,
                backgroundColor: tema.superficie2,
              }}
            >
              <Text style={{ color: tema.texto, fontSize: letra.corpo, fontWeight: peso.medio }}>
                {s}
              </Text>
              <Toque
                resposta="encolher"
                accessibilityRole="button"
                accessibilityLabel={`Apagar ${s}`}
                onPress={() => void apagar(s)}
                style={{
                  width: alvo,
                  height: alvo,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <X size={icones.pequeno} color={tema.textoSuave} />
              </Toque>
            </View>
          ))}
        </View>
      )}
      <View style={{ flexDirection: "row", alignItems: "center", gap: espaco.medio }}>
        <TextInput
          accessibilityLabel={adaptarAoIdioma("Nome do serviço de prestações")}
          value={nome}
          onChangeText={setNome}
          editable={!ocupado}
          returnKeyType="done"
          onSubmitEditing={() => void registar()}
          placeholder="Nome (ex. Klarna)"
          placeholderTextColor={tema.textoSuave}
          style={{
            flex: 1,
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
        <Botao
          variante="neutro"
          tamanho="pequeno"
          carregando={ocupado}
          aoTocar={() => void registar()}
        >
          Registar
        </Botao>
      </View>
    </View>
  );
}
