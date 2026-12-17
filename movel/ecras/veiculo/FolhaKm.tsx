// A folha de um registo de quilometragem (P8c), a mesma para registar e editar: porte da caixa de
// km de `pages/Veiculo.tsx`, com os campos pela ordem e os textos da web (Km, data, descrição). Um
// só primário («Registar» ou «Guardar alterações»); na edição, «Apagar registo» (perigo). Apagar não
// pergunta por cima da folha: pede ao ecrã (`aoPedirApagar`), que fecha esta folha e só depois de
// ela sair faz a pergunta (um alerta por cima de uma folha aberta falha no iOS). Fechar com
// alterações pergunta «Descartar alterações?» (é o `BottomSheet`). Quem decide e grava é
// `registo/registarVeiculo.ts`. Diferença para a web: os km só aceitam um número escrito
// normalmente («12abc» e «1e2» recusam-se).
import { useRef, useState } from "react";
import { Keyboard, Pressable } from "react-native";
import { Trash2 } from "lucide-react-native";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import type { Id, IsoDate } from "@partilhado/types";
import { hojeIso } from "@partilhado/utils/lancamentos/calculos";
import { kmParaEditar } from "@partilhado/utils/tvde-e-veiculo/montarEdicaoVeiculo";
import Botao from "../../componentes/Botao";
import PainelFlutuante from "../../componentes/PainelFlutuante";
import SeletorData from "../../componentes/SeletorData";
import { adaptarAoIdioma } from "../../idioma/idioma";
import { editarKm, registarKm } from "../../registo/registarVeiculo";
import { espaco, icones, letra, useTema } from "../../tema";
import AvisoGuardado from "../planeamento/AvisoGuardado";
import CampoTexto from "../../componentes/CampoTexto";
import { useGravacaoDaFolha } from "../../componentes/useGravacaoDaFolha";
import Texto from "../../componentes/Texto";

interface Campos {
  km: string;
  data: IsoDate;
  nota: string;
}

const camposVazios = (): Campos => ({ km: "", data: hojeIso(), nota: "" });

export default function FolhaKm({
  aberta,
  editandoId,
  aoFechar,
  aoPedirApagar,
}: {
  aberta: boolean;
  /** O registo a editar; `null` regista um novo. Fixa-se ao abrir. */
  editandoId: Id | null;
  aoFechar: () => void;
  /** «Apagar registo»: o ecrã faz a pergunta e apaga depois de esta folha sair. */
  aoPedirApagar: (id: Id) => void;
}) {
  const tema = useTema();
  const quilometragem = useVeiculoStore((s) => s.dados.quilometragem);
  const { erro, salvando, guardadoNoTelemovel, recomecar, gravarAgora } =
    useGravacaoDaFolha(aoFechar);
  const [campos, setCampos] = useState<Campos>(camposVazios);
  const [inicial, setInicial] = useState<Campos>(camposVazios);
  // O que a folha é (registar ou editar este id) fixa-se ao abrir: o título não pode saltar na saída.
  const [editandoAtual, setEditandoAtual] = useState<Id | null>(null);
  const apagarDepois = useRef<Id | null>(null);

  // Recomeça ao abrir ("ajustar estado durante o render", como as outras folhas).
  const [abertaAntes, setAbertaAntes] = useState(false);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    if (aberta) {
      const k = editandoId === null ? undefined : quilometragem.find((x) => x.id === editandoId);
      const doRegisto: Campos = k
        ? { km: kmParaEditar(k), data: k.data, nota: k.nota ?? "" }
        : camposVazios();
      recomecar();
      setEditandoAtual(editandoId);
      setCampos(doRegisto);
      setInicial(doRegisto);
    }
  }

  const sujo =
    campos.km !== inicial.km || campos.data !== inicial.data || campos.nota !== inicial.nota;
  const mudar = (parte: Partial<Campos>) => setCampos((c) => ({ ...c, ...parte }));

  function guardar() {
    void gravarAgora((uid, avisar) =>
      editandoAtual === null
        ? registarKm(uid, campos, avisar)
        : editarKm(uid, editandoAtual, campos, avisar),
    );
  }

  function pedirApagar() {
    if (editandoAtual === null || salvando) return;
    apagarDepois.current = editandoAtual;
    aoFechar();
  }

  return (
    <PainelFlutuante
      tituloFixo
      aberta={aberta}
      aoFechar={aoFechar}
      titulo={editandoAtual === null ? "Registar quilometragem" : "Editar quilometragem"}
      tamanho="grande"
      temAlteracoes={aberta && sujo && !salvando && !guardadoNoTelemovel}
      aoFicarFechada={() => {
        const id = apagarDepois.current;
        apagarDepois.current = null;
        if (id !== null) aoPedirApagar(id);
      }}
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
          <CampoTexto
            rotulo="Km"
            value={campos.km}
            onChangeText={(km) => mudar({ km })}
            editable={!salvando}
            keyboardType="decimal-pad"
          />
          <SeletorData valor={campos.data} aoMudar={(data) => mudar({ data })} />
          <CampoTexto
            rotulo="Descrição (opcional)"
            value={campos.nota}
            onChangeText={(nota) => mudar({ nota })}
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
          <Botao variante="primario" tamanho="grande" carregando={salvando} aoTocar={guardar}>
            {editandoAtual === null ? "Registar" : "Guardar alterações"}
          </Botao>
          {editandoAtual !== null ? (
            <Botao
              variante="perigo"
              tamanho="pequeno"
              soIcone
              accessibilityLabel={adaptarAoIdioma("Apagar registo")}
              desativado={salvando}
              aoTocar={pedirApagar}
              style={{ alignSelf: "center", marginTop: espaco.fino }}
            >
              <Trash2 size={icones.pequeno} color={tema.vermelho} />
            </Botao>
          ) : null}
        </Pressable>
      )}
    </PainelFlutuante>
  );
}
