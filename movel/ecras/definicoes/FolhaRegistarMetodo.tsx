// A folha pequena «Registar método» (P9f), porte do formulário da web: junta um cartão de crédito ou
// uma conta a uma instituição que já existe. Não pede nome (é o da instituição; o tipo
// desempata). Um só primário. O destino fixa-se ao abrir (o título não salta na saída); uma recusa
// deixa a folha aberta com a frase e deixa repetir. O formulário vive em `CorpoRegistarMetodo`, sem
// folha: o menu da conta mostra-o como passo dentro da sua folha (ver `MenuAcoesItem`).
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import type { TipoCartao } from "@partilhado/types";
import Botao from "../../componentes/Botao";
import EcraSobreposto from "../../componentes/EcraSobreposto";
import Segmentado from "../../componentes/Segmentado";
import { useGravacaoDaFolha } from "../../componentes/useGravacaoDaFolha";
import { registarMetodo } from "../../registo/registarContas";
import { espaco, letra, useTema } from "../../tema";
import Texto from "../../componentes/Texto";

export const OPCOES_TIPO_CONTA = [
  { valor: "credit", rotulo: "Crédito" },
  { valor: "debit", rotulo: "Conta" },
] as const;

/** O formulário, sem folha. O destino (`instituicaoId`) fixa-se enquanto está no ecrã. */
export function CorpoRegistarMetodo({
  instituicaoId,
  aoFechar,
}: {
  instituicaoId: string;
  aoFechar: () => void;
}) {
  const tema = useTema();
  // O corpo desmonta ao sair: um aviso de gravação tardio não pode fechar a abertura seguinte.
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
  const [tipo, setTipo] = useState<TipoCartao>("credit");

  return (
    <View style={{ gap: espaco.margem, paddingBottom: espaco.margem }}>
      <Segmentado
        rotulo="Tipo"
        estilo="pilulas"
        alto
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
          void gravarAgora((uid, avisar) => registarMetodo(uid, instituicaoId, tipo, avisar))
        }
      >
        Registar método
      </Botao>
    </View>
  );
}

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
  const [alvo, setAlvo] = useState({ id: "", nome: "" });

  // Fixa o destino ao abrir ("ajustar estado durante o render", como as outras folhas).
  const [abertaAntes, setAbertaAntes] = useState(false);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    if (aberta) setAlvo({ id: instituicaoId, nome: instituicaoNome });
  }

  return (
    <EcraSobreposto
      aberta={aberta}
      aoFechar={aoFechar}
      titulo={alvo.nome ? `Registar método em ${alvo.nome}` : "Registar método"}
    >
      <CorpoRegistarMetodo instituicaoId={alvo.id} aoFechar={aoFechar} />
    </EcraSobreposto>
  );
}
