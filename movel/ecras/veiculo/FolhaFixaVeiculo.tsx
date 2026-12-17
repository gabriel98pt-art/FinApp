// A folha de uma despesa fixa do veículo (P8d), a mesma para criar e editar: porte da caixa «Nova
// despesa fixa» e «Editar despesa fixa» de `pages/Veiculo.tsx`, com os campos pela ordem e os textos
// da web (Quanto por mês?, Descrição, Dia do vencimento). Um só primário («Criar fixa» ou «Guardar
// alterações»); na edição, «Apagar despesa fixa» (perigo) no fim. Apagar não pergunta por cima da
// folha: pede ao ecrã (`aoPedirApagar`), que fecha esta folha e só depois de ela sair faz a pergunta
// (apagar aqui só ENCERRA a fixa: o histórico de meses pagos fica). Uma fixa antiga com nome e nota
// abre com os dois juntos no campo único de descrição (a nota sai ao guardar). Guardar a edição só
// muda a descrição, o valor, o dia, a nota e a categoria: a marca de paga, a conta e o débito
// automático nunca se tocam. Quem decide e grava é `registo/registarVeiculo.ts`. Diferença para a
// web: o dia só aceita algarismos.
import { useRef, useState } from "react";
import { Keyboard, Pressable, View } from "react-native";
import { Trash2 } from "lucide-react-native";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import type { Cents, Id } from "@partilhado/types";
import { juntarDescricao } from "@partilhado/utils/tvde-e-veiculo/montarEdicaoVeiculo";
import Botao from "../../componentes/Botao";
import PainelFlutuante from "../../componentes/PainelFlutuante";
import CampoValorDestaque from "../../componentes/CampoValorDestaque";
import { adaptarAoIdioma } from "../../idioma/idioma";
import { criarFixa, editarFixa } from "../../registo/registarVeiculo";
import { espaco, icones, letra, useTema } from "../../tema";
import AvisoGuardado from "../planeamento/AvisoGuardado";
import CampoTexto from "../../componentes/CampoTexto";
import { useGravacaoDaFolha } from "../../componentes/useGravacaoDaFolha";
import { useLetraGrande } from "../../componentes/useLetraGrande";
import Texto from "../../componentes/Texto";

interface Campos {
  valor: Cents | null;
  descricao: string;
  dia: string;
}

const camposVazios = (): Campos => ({ valor: null, descricao: "", dia: "" });

export default function FolhaFixaVeiculo({
  aberta,
  editandoId,
  aoFechar,
  aoPedirApagar,
}: {
  aberta: boolean;
  /** A fixa a editar; `null` cria uma nova. Fixa-se ao abrir. */
  editandoId: Id | null;
  aoFechar: () => void;
  /** «Apagar despesa fixa»: o ecrã faz a pergunta e encerra depois de esta folha sair. */
  aoPedirApagar: (id: Id) => void;
}) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  const fixas = useVeiculoStore((s) => s.dados.despesasFixas);
  const { erro, salvando, guardadoNoTelemovel, recomecar, gravarAgora } =
    useGravacaoDaFolha(aoFechar);
  const [campos, setCampos] = useState<Campos>(camposVazios);
  const [inicial, setInicial] = useState<Campos>(camposVazios);
  // O que a folha é (criar ou editar este id) fixa-se ao abrir: o título não pode saltar na saída.
  const [editandoAtual, setEditandoAtual] = useState<Id | null>(null);
  const apagarDepois = useRef<Id | null>(null);

  // Recomeça ao abrir ("ajustar estado durante o render", como as outras folhas).
  const [abertaAntes, setAbertaAntes] = useState(false);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    if (aberta) {
      const f = editandoId === null ? undefined : fixas.find((x) => x.id === editandoId);
      const doRegisto: Campos = f
        ? {
            valor: f.valor,
            descricao: juntarDescricao(f.descricao, f.nota),
            dia: f.diaVencimento ? String(f.diaVencimento) : "",
          }
        : camposVazios();
      recomecar();
      setEditandoAtual(editandoId);
      setCampos(doRegisto);
      setInicial(doRegisto);
    }
  }

  const sujo =
    campos.valor !== inicial.valor ||
    campos.descricao !== inicial.descricao ||
    campos.dia !== inicial.dia;
  const mudar = (parte: Partial<Campos>) => setCampos((c) => ({ ...c, ...parte }));

  function guardar() {
    void gravarAgora((uid, avisar) =>
      editandoAtual === null
        ? criarFixa(uid, campos, avisar)
        : editarFixa(uid, editandoAtual, campos, avisar),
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
      titulo={editandoAtual === null ? "Nova despesa fixa" : "Editar despesa fixa"}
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
        <Pressable accessible={false} onPress={Keyboard.dismiss} style={{ gap: espaco.bloco }}>
          <CampoValorDestaque
            rotulo="Quanto por mês?"
            valor={campos.valor}
            aoMudar={(valor) => mudar({ valor })}
            disabled={salvando}
          />
          <View
            style={{
              flexDirection: letraGrande ? "column" : "row",
              gap: espaco.bloco,
            }}
          >
            <View style={letraGrande ? undefined : { flex: 1 }}>
              <CampoTexto
                rotulo="Descrição"
                value={campos.descricao}
                onChangeText={(descricao) => mudar({ descricao })}
                editable={!salvando}
                maxLength={120}
              />
            </View>
            <View style={letraGrande ? undefined : { width: 108 }}>
              <CampoTexto
                rotulo="Vencimento"
                accessibilityLabel="Dia do vencimento"
                value={campos.dia}
                onChangeText={(dia) => mudar({ dia })}
                editable={!salvando}
                keyboardType="number-pad"
                placeholder="1-31"
              />
            </View>
          </View>
          {erro !== null ? (
            <Texto
              accessibilityRole="alert"
              style={{ color: tema.vermelho, fontSize: letra.corpo, textAlign: "center" }}
            >
              {erro}
            </Texto>
          ) : null}
          <Botao variante="primario" tamanho="grande" carregando={salvando} aoTocar={guardar}>
            {editandoAtual === null ? "Criar fixa" : "Guardar alterações"}
          </Botao>
          {editandoAtual !== null ? (
            <Botao
              variante="perigo"
              tamanho="pequeno"
              soIcone
              accessibilityLabel={adaptarAoIdioma("Apagar despesa fixa")}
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
