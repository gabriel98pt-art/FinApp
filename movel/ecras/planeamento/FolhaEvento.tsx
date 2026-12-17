// A folha «Novo evento» do Calendário: porte da folha de `pages/Calendario.tsx`, com os campos pela
// ordem e os textos da web (Quanto? (opcional), Descrição, Data) e um só primário («Registar
// evento»). Cada abertura recomeça em branco, com a data de hoje. Quem valida e grava é
// `registo/registarEventos.ts`.
import { useState } from "react";
import { Keyboard, Pressable } from "react-native";
import type { Cents, IsoDate } from "@partilhado/types";
import { hojeIso } from "@partilhado/utils/lancamentos/calculos";
import Botao from "../../componentes/Botao";
import PainelFlutuante from "../../componentes/PainelFlutuante";
import CampoTexto from "../../componentes/CampoTexto";
import CampoValorDestaque from "../../componentes/CampoValorDestaque";
import SeletorData from "../../componentes/SeletorData";
import Texto from "../../componentes/Texto";
import { useGravacaoDaFolha } from "../../componentes/useGravacaoDaFolha";
import { registarEvento } from "../../registo/registarEventos";
import { espaco, letra, useTema } from "../../tema";
import AvisoGuardado from "./AvisoGuardado";

export default function FolhaEvento({
  aberta,
  aoFechar,
}: {
  aberta: boolean;
  aoFechar: () => void;
}) {
  const tema = useTema();
  const { erro, salvando, guardadoNoTelemovel, recomecar, gravarAgora } =
    useGravacaoDaFolha(aoFechar);
  const [titulo, setTitulo] = useState("");
  const [data, setData] = useState<IsoDate>(hojeIso);
  const [valor, setValor] = useState<Cents | null>(null);

  // Recomeça ao abrir ("ajustar estado durante o render", como as outras folhas).
  const [abertaAntes, setAbertaAntes] = useState(false);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    if (aberta) {
      recomecar();
      setTitulo("");
      setData(hojeIso());
      setValor(null);
    }
  }

  const sujo = titulo !== "" || valor !== null || data !== hojeIso();

  return (
    <PainelFlutuante
      tituloFixo
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Novo evento"
      tamanho="grande"
      temAlteracoes={aberta && sujo && !salvando && !guardadoNoTelemovel}
    >
      {guardadoNoTelemovel ? (
        <AvisoGuardado aoConcluir={aoFechar} />
      ) : (
        // O teclado numérico não tem tecla de concluir: um toque no espaço livre fecha-o.
        <Pressable
          accessible={false}
          onPress={Keyboard.dismiss}
          style={{ gap: espaco.margem, paddingBottom: espaco.margem }}
        >
          <CampoValorDestaque
            rotulo="Quanto? (opcional)"
            valor={valor}
            aoMudar={setValor}
            disabled={salvando}
          />
          <CampoTexto
            rotulo="Descrição"
            value={titulo}
            onChangeText={setTitulo}
            editable={!salvando}
            maxLength={120}
          />
          <SeletorData valor={data} aoMudar={setData} />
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
              void gravarAgora((uid, avisar) =>
                registarEvento(uid, { titulo, data, valor }, avisar),
              )
            }
          >
            Registar evento
          </Botao>
        </Pressable>
      )}
    </PainelFlutuante>
  );
}
