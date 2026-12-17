// Folha de renomear, partilhada (P8d: os locais de abastecimento; a P9 reutiliza-a nas categorias,
// fontes e cartões). Porte de `src/components/RenomearFolha.tsx`: só recolhe o nome novo, o campo
// arranca com o nome atual já escrito e uma linha explica o alcance da mudança. Quem a abre sabe o
// que renomear e a cascata que isso implica (`aoConfirmar` devolve o resultado do registo). Um só
// primário («Renomear»); uma recusa deixa a folha aberta com a frase e deixa repetir. O nome que a
// folha renomeia fixa-se ao abrir (o título não pode saltar na saída). Fechar com o nome mexido
// pergunta «Descartar alterações?» (é o `BottomSheet`). Tamanho `conteudo`: um campo e um aviso cabem
// sem rolar, e um toque no espaço livre fecha o teclado.
// O formulário vive em `CorpoRenomear`, sem folha: um menu de ações (`MenuAcoesItem`) mostra-o como
// passo dentro da sua própria folha, em vez de fechar o menu e abrir esta por baixo.
// Usa o `useGravacaoDaFolha` do Veículo (um só pedido por toque, a «geração» de cada abertura e os
// desfechos); se a P9 a usar noutro sítio, esse hook sobe para uma pasta comum.
import { useEffect, useRef, useState } from "react";
import { Keyboard, Pressable } from "react-native";
import { useGravacaoDaFolha } from "./useGravacaoDaFolha";
import CampoTexto from "./CampoTexto";
import type { ResultadoRegisto } from "../registo/registarLancamento";
import { espaco, letra, useTema } from "../tema";
import Botao from "./Botao";
import PainelFlutuante from "./PainelFlutuante";
import Texto from "./Texto";

type AoConfirmarRenomear = (
  uid: string,
  nomeAntigo: string,
  nomeNovo: string,
  avisar: (mensagem: string) => void,
) => Promise<ResultadoRegisto>;

/** O formulário de renomear, sem folha. Nasce com o nome atual (fixo enquanto está no ecrã) e
 *  `aoAlterar` diz a quem o hospeda se há texto mexido por gravar (para barrar o fecho). */
export function CorpoRenomear({
  nomeAtual,
  aviso,
  aoFechar,
  aoConfirmar,
  aoAlterar,
}: {
  nomeAtual: string;
  aviso: string;
  aoFechar: () => void;
  aoConfirmar: AoConfirmarRenomear;
  aoAlterar?: (alterado: boolean) => void;
}) {
  const tema = useTema();
  // O corpo desmonta ao sair: um aviso de gravação que chegue depois não pode fechar a abertura
  // seguinte (a geração do hook só muda ao `recomecar`, que aqui já não se chama).
  const viva = useRef(true);
  useEffect(() => {
    viva.current = true;
    return () => {
      viva.current = false;
    };
  }, []);
  const { erro, salvando, gravarAgora } = useGravacaoDaFolha(() => {
    if (viva.current) aoFechar();
  });
  // O nome de partida fixa-se ao abrir: se mudar por fora enquanto se escreve, não conta como edição.
  const [alvo] = useState(nomeAtual);
  const [nome, setNome] = useState(nomeAtual);
  const alterado = nome !== alvo && !salvando;
  useEffect(() => {
    aoAlterar?.(alterado);
    return () => aoAlterar?.(false);
  }, [alterado, aoAlterar]);

  return (
    <Pressable
      accessible={false}
      onPress={Keyboard.dismiss}
      style={{ gap: espaco.margem, paddingBottom: espaco.margem }}
    >
      <CampoTexto
        rotulo="Nome novo"
        value={nome}
        onChangeText={setNome}
        editable={!salvando}
        maxLength={60}
      />
      <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>{aviso}</Texto>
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
        aoTocar={() => void gravarAgora((uid, avisar) => aoConfirmar(uid, alvo, nome, avisar))}
      >
        Renomear
      </Botao>
    </Pressable>
  );
}

export default function FolhaRenomear({
  aberta,
  nomeAtual,
  aviso,
  titulo = "Renomear",
  aoFechar,
  aoConfirmar,
}: {
  aberta: boolean;
  /** O nome a mudar. Só se lê ao abrir. */
  nomeAtual: string | null;
  /** Linha que explica o alcance da mudança. */
  aviso: string;
  titulo?: string;
  aoFechar: () => void;
  /** Grava o nome novo. `avisar` fecha a folha e mostra o aviso de sucesso. */
  aoConfirmar: AoConfirmarRenomear;
}) {
  const [alvo, setAlvo] = useState("");
  const [alterado, setAlterado] = useState(false);

  // Fixa o nome ao abrir ("ajustar estado durante o render", como as outras folhas).
  const [abertaAntes, setAbertaAntes] = useState(false);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    if (aberta) setAlvo(nomeAtual ?? "");
  }

  return (
    <PainelFlutuante
      aberta={aberta}
      aoFechar={aoFechar}
      titulo={alvo ? `${titulo} ${alvo}` : titulo}
      temAlteracoes={aberta && alterado}
    >
      <CorpoRenomear
        nomeAtual={alvo}
        aviso={aviso}
        aoFechar={aoFechar}
        aoConfirmar={aoConfirmar}
        aoAlterar={setAlterado}
      />
    </PainelFlutuante>
  );
}
