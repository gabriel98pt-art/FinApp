// A folha pequena «Registar método» (P9f), porte do formulário da web: junta um cartão de crédito ou
// uma conta de débito a uma instituição que já existe. Não pede nome (é o da instituição; o tipo
// desempata). Um só primário. O destino fixa-se ao abrir (o título não salta na saída); uma recusa
// deixa a folha aberta com a frase e deixa repetir.
import { useState } from "react";
import { View } from "react-native";
import type { TipoCartao } from "@partilhado/types";
import Botao from "../../componentes/Botao";
import BottomSheet from "../../componentes/BottomSheet";
import Segmentado from "../../componentes/Segmentado";
import { useGravacaoDaFolha } from "../../componentes/useGravacaoDaFolha";
import { registarMetodo } from "../../registo/registarContas";
import { espaco, letra, useTema } from "../../tema";
import Texto from "../../componentes/Texto";

export const OPCOES_TIPO_CONTA = [
  { valor: "credit", rotulo: "Crédito" },
  { valor: "debit", rotulo: "Débito" },
] as const;

export default function FolhaRegistarMetodo({
  aberta,
  instituicaoId,
  instituicaoNome,
  aoFechar,
}: {
  aberta: boolean;
  /** A instituição a que o método se junta. Só se lê ao abrir. */
  instituicaoId: string;
  instituicaoNome: string;
  aoFechar: () => void;
}) {
  const tema = useTema();
  const { erro, salvando, recomecar, gravarAgora } = useGravacaoDaFolha(aoFechar);
  const [alvo, setAlvo] = useState({ id: "", nome: "" });
  const [tipo, setTipo] = useState<TipoCartao>("credit");

  // Recomeça ao abrir ("ajustar estado durante o render", como as outras folhas).
  const [abertaAntes, setAbertaAntes] = useState(false);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    if (aberta) {
      recomecar();
      setAlvo({ id: instituicaoId, nome: instituicaoNome });
      setTipo("credit");
    }
  }

  return (
    <BottomSheet
      aberta={aberta}
      aoFechar={aoFechar}
      titulo={alvo.nome ? `Registar método em ${alvo.nome}` : "Registar método"}
    >
      <View style={{ gap: espaco.margem, paddingBottom: espaco.margem }}>
        <Segmentado
          rotulo="Tipo"
          estilo="pilulas"
          opcoes={OPCOES_TIPO_CONTA}
          valor={tipo}
          aoMudar={setTipo}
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
          aoTocar={() =>
            void gravarAgora((uid, avisar) => registarMetodo(uid, alvo.id, tipo, avisar))
          }
        >
          Registar método
        </Botao>
      </View>
    </BottomSheet>
  );
}
