// O nome de quem usa a conta (lote A2), aberta do ecrã «Minha conta». É opcional: vazio apaga-o,
// como na web (`guardarNome` limpa os espaços e corta aos 40 caracteres). O campo recomeça, em cada
// abertura, com o nome guardado. Um só primário («Guardar», grande), desligado enquanto o nome
// não mudar; uma recusa deixa a folha aberta com a frase para corrigir. Fechar com o nome mexido
// pergunta «Descartar alterações?» (é o `BottomSheet`).
import { useState } from "react";
import { Keyboard, Pressable } from "react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { NOME_MAX, nomeLimpo } from "@partilhado/utils/dados/perfil";
import Botao from "../../componentes/Botao";
import PainelFlutuante from "../../componentes/PainelFlutuante";
import CampoTexto from "../../componentes/CampoTexto";
import Texto from "../../componentes/Texto";
import { useGravacaoDaFolha } from "../../componentes/useGravacaoDaFolha";
import { useLetraGrande } from "../../componentes/useLetraGrande";
import { guardarNome } from "../../registo/registarConta";
import { espaco, letra, useTema } from "../../tema";

export default function FolhaNome({ aberta, aoFechar }: { aberta: boolean; aoFechar: () => void }) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  const nomeGuardado = useCfgStore((s) => s.cfg.nome);
  const { erro, salvando, recomecar, gravarAgora } = useGravacaoDaFolha(aoFechar);
  const [nome, setNome] = useState(nomeGuardado);

  // Cada abertura recomeça com o nome que está guardado ("ajustar estado durante o render").
  const [abertaAntes, setAbertaAntes] = useState(false);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    if (aberta) {
      recomecar();
      setNome(nomeGuardado);
    }
  }

  const alterado = nomeLimpo(nome) !== nomeGuardado;

  return (
    <PainelFlutuante
      tituloFixo
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Nome"
      tamanho={letraGrande ? "grande" : "conteudo"}
      temAlteracoes={aberta && alterado && !salvando}
    >
      <Pressable
        accessible={false}
        onPress={Keyboard.dismiss}
        style={{ gap: espaco.margem, paddingBottom: espaco.margem }}
      >
        <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>O nome é opcional.</Texto>
        <CampoTexto
          rotulo="Nome"
          placeholder="Como quer ser chamado"
          value={nome}
          onChangeText={setNome}
          maxLength={NOME_MAX}
          autoComplete="name"
          editable={!salvando}
        />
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
          desativado={!alterado}
          aoTocar={() => void gravarAgora((uid, avisar) => guardarNome(uid, nome, avisar))}
        >
          Guardar
        </Botao>
      </Pressable>
    </PainelFlutuante>
  );
}
