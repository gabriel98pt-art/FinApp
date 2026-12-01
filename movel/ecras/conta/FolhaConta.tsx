// «Minha conta» (P9g), porte de `pages/conta/FolhaConta.tsx`: a foto (escolher, trocar, apagar), o
// nome (opcional), o e-mail (só leitura), «Trocar senha» (só com senha), «Sair» e, no fim, «Apagar a conta» (P9i).
// Nenhum botão primário: são todos neutros, e vermelho só em «Apagar foto» e «Apagar a conta»
// (apagam dados).
//
// Quem a abre (`BotaoPerfil`) trata de «Sair», «Trocar senha» e «Apagar a conta»: todos fecham esta
// folha e só abrem o que vem a seguir (o alerta, as folhas) quando ela sair de vez
// (`aoFicarFechada`).
// O campo do nome recomeça, em cada abertura, com o nome guardado. A foto (escolher e apagar) faz
// um pedido de cada vez; o nome tem o seu, porque grava noutro campo. A foto não cresce com a
// letra do sistema (o círculo é fixo, ver `Avatar`); com letra muito grande a folha passa a
// `grande` (rola).
import { useState } from "react";
import { Keyboard, Pressable, Text, View } from "react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { NOME_MAX, nomeLimpo } from "@partilhado/utils/dados/perfil";
import Avatar from "../../componentes/Avatar";
import Botao from "../../componentes/Botao";
import BottomSheet from "../../componentes/BottomSheet";
import CampoTexto from "../../componentes/CampoTexto";
import { useLetraGrande } from "../../componentes/useLetraGrande";
import { dizer, uidAtual } from "../../registo/acoesVeiculo";
import { apagarFotoComAviso, escolherEGuardarFoto } from "../../registo/acoesConta";
import { guardarNome } from "../../registo/registarConta";
import { alvo, espaco, letra, useTema } from "../../tema";
import { usePedidoUnico } from "../../componentes/usePedidoUnico";
import { confirmacaoDaConta } from "../../conta/entrarSocial";

export default function FolhaConta({
  aberta,
  aoFechar,
  aoTrocarSenha,
  aoSair,
  aoApagarConta,
  aoFicarFechada,
}: {
  aberta: boolean;
  aoFechar: () => void;
  aoTrocarSenha: () => void;
  aoSair: () => void;
  aoApagarConta: () => void;
  aoFicarFechada?: () => void;
}) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  const email = useAuthStore((s) => s.sessao?.email);
  const nomeGuardado = useCfgStore((s) => s.cfg.nome);
  const foto = useCfgStore((s) => s.cfg.foto);
  const [nome, setNome] = useState(nomeGuardado);
  // Escolher e apagar mexem na mesma `cfg/foto`: uma trava só, para a foto nova não anular o apagar.
  const fotoEmCurso = usePedidoUnico();
  // Qual dos dois está a trabalhar: só o botão dele mostra «A processar…» (o outro só se desliga).
  const [aApagarFoto, setAApagarFoto] = useState(false);
  const guardar = usePedidoUnico();

  // Cada abertura recomeça com o nome que está guardado ("ajustar estado durante o render").
  const [abertaAntes, setAbertaAntes] = useState(false);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    if (aberta) setNome(nomeGuardado);
  }

  async function guardarOMeuNome() {
    const uid = uidAtual();
    if (!uid) return;
    const r = await guardar.correr(() => guardarNome(uid, nome));
    if (!r) return;
    dizer(r);
    // O campo fica com o nome já limpo (como a web); numa recusa o texto fica para corrigir.
    if (r.estado === "pedido" || r.estado === "guardado") setNome(nomeLimpo(nome));
  }

  async function apagarAFoto() {
    await fotoEmCurso.correr(async () => {
      setAApagarFoto(true);
      try {
        await apagarFotoComAviso();
      } finally {
        setAApagarFoto(false);
      }
    });
  }

  const nomeAlterado = nomeLimpo(nome) !== nomeGuardado;
  const direcao = letraGrande ? "column" : "row";

  return (
    <BottomSheet
      tituloFixo
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Minha conta"
      tamanho={letraGrande ? "grande" : "conteudo"}
      aoFicarFechada={aoFicarFechada}
    >
      <Pressable
        accessible={false}
        onPress={Keyboard.dismiss}
        style={{ gap: espaco.margem, paddingBottom: espaco.margem }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: espaco.margem }}>
          <Avatar foto={foto} nome={nomeGuardado} email={email} tamanho={72} />
          <View style={{ flexShrink: 1, gap: espaco.medio, alignItems: "flex-start" }}>
            <Botao
              variante="neutro"
              tamanho="pequeno"
              desativado={fotoEmCurso.emCurso}
              aoTocar={() => void fotoEmCurso.correr(escolherEGuardarFoto)}
            >
              {fotoEmCurso.emCurso && !aApagarFoto
                ? "A processar…"
                : foto
                  ? "Trocar foto"
                  : "Escolher foto"}
            </Botao>
            {foto ? (
              <Botao
                variante="perigo"
                tamanho="pequeno"
                desativado={fotoEmCurso.emCurso}
                aoTocar={() => void apagarAFoto()}
              >
                Apagar foto
              </Botao>
            ) : null}
          </View>
        </View>

        <View
          style={{
            flexDirection: direcao,
            alignItems: letraGrande ? "stretch" : "flex-end",
            gap: espaco.medio,
          }}
        >
          <View style={{ flex: letraGrande ? undefined : 1 }}>
            <CampoTexto
              rotulo="Nome (opcional)"
              placeholder="Como quer ser chamado"
              value={nome}
              onChangeText={setNome}
              maxLength={NOME_MAX}
              autoComplete="name"
              editable={!guardar.emCurso}
            />
          </View>
          {/* O botão tem `alignSelf: flex-start`: a caixa de 44 centra-o na altura do campo. */}
          <View style={{ minHeight: alvo, justifyContent: "center" }}>
            <Botao
              variante="neutro"
              tamanho="pequeno"
              carregando={guardar.emCurso}
              desativado={!nomeAlterado}
              aoTocar={() => void guardarOMeuNome()}
            >
              Guardar
            </Botao>
          </View>
        </View>

        <View style={{ gap: espaco.rotulo }}>
          <Text style={{ color: tema.textoSuave, fontSize: letra.corpo }}>E-mail</Text>
          <Text selectable style={{ color: tema.texto, fontSize: letra.titulo }}>
            {email ?? "Sem e-mail"}
          </Text>
        </View>

        <View style={{ flexDirection: direcao, gap: espaco.medio }}>
          {/* Quem entrou só pela Apple ou pelo Google não tem senha para trocar. */}
          {confirmacaoDaConta() === "senha" && (
            <Botao variante="neutro" aoTocar={aoTrocarSenha}>
              Trocar senha
            </Botao>
          )}
          <Botao variante="neutro" aoTocar={aoSair}>
            Sair
          </Botao>
        </View>
        <Botao variante="perigo" aoTocar={aoApagarConta}>
          Apagar a conta
        </Botao>
      </Pressable>
    </BottomSheet>
  );
}
