// Folha de renomear, partilhada (P8d: os locais de abastecimento; a P9 reutiliza-a nas categorias,
// fontes e cartões). Porte de `src/components/RenomearFolha.tsx`: só recolhe o nome novo, o campo
// arranca com o nome atual já escrito e uma linha explica o alcance da mudança. Quem a abre sabe o
// que renomear e a cascata que isso implica (`aoConfirmar` devolve o resultado do registo). Um só
// primário («Renomear»); uma recusa deixa a folha aberta com a frase e deixa repetir. O nome que a
// folha renomeia fixa-se ao abrir (o título não pode saltar na saída). Fechar com o nome mexido
// pergunta «Descartar alterações?» (é o `BottomSheet`). Tamanho `conteudo`: um campo e um aviso cabem
// sem rolar, e um toque no espaço livre fecha o teclado.
// Usa o `useGravacaoDaFolha` do Veículo (um só pedido por toque, a «geração» de cada abertura e os
// desfechos); se a P9 a usar noutro sítio, esse hook sobe para uma pasta comum.
import { useState } from "react";
import { Keyboard, Pressable, Text } from "react-native";
import { useGravacaoDaFolha } from "../ecras/veiculo/useGravacaoDaFolha";
import CampoTexto from "../ecras/veiculo/CampoTexto";
import type { ResultadoRegisto } from "../registo/registarLancamento";
import { espaco, letra, useTema } from "../tema";
import Botao from "./Botao";
import BottomSheet from "./BottomSheet";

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
  aoConfirmar: (
    uid: string,
    nomeAntigo: string,
    nomeNovo: string,
    avisar: (mensagem: string) => void,
  ) => Promise<ResultadoRegisto>;
}) {
  const tema = useTema();
  const { erro, salvando, recomecar, gravarAgora } = useGravacaoDaFolha(aoFechar);
  const [alvo, setAlvo] = useState("");
  const [nome, setNome] = useState("");

  // Recomeça ao abrir ("ajustar estado durante o render", como as outras folhas).
  const [abertaAntes, setAbertaAntes] = useState(false);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    if (aberta) {
      recomecar();
      setAlvo(nomeAtual ?? "");
      setNome(nomeAtual ?? "");
    }
  }

  return (
    <BottomSheet
      aberta={aberta}
      aoFechar={aoFechar}
      titulo={alvo ? `${titulo} ${alvo}` : titulo}
      temAlteracoes={aberta && nome !== alvo && !salvando}
    >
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
        <Text style={{ color: tema.textoSuave, fontSize: letra.corpo }}>{aviso}</Text>
        {erro !== null ? (
          <Text
            accessibilityRole="alert"
            style={{ color: tema.vermelho, fontSize: letra.corpo, textAlign: "center" }}
          >
            {erro}
          </Text>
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
    </BottomSheet>
  );
}
