// A folha de editar uma despesa do veículo (P8c): porte da caixa «Editar despesa» de
// `pages/Veiculo.tsx`, com os campos pela ordem e os textos da web (valor, data, conta ou cartão e
// descrição). Criar é pelo registo rápido. Um só primário («Guardar alterações»); «Apagar despesa»
// (perigo) no fim. Apagar não pergunta por cima da folha: pede ao ecrã (`aoPedirApagar`), que fecha
// esta folha e só depois de ela sair faz a pergunta. Um registo antigo com nome e nota abre com os
// dois juntos no campo único de descrição (a nota sai ao guardar). Se a despesa é o espelho de uma
// fixa paga, guardar mantém essa ligação (a web perdia-a e o espelho passava a contar duas vezes).
// Quem decide e grava é `registo/registarVeiculo.ts`.
import { useRef, useState } from "react";
import { Keyboard, Pressable, View } from "react-native";
import { Trash2 } from "lucide-react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import type { Cents, Id, IsoDate } from "@partilhado/types";
import { rotuloContaComTipo } from "../../registo/rotuloConta";
import { hojeIso } from "@partilhado/utils/lancamentos/calculos";
import { juntarDescricao } from "@partilhado/utils/tvde-e-veiculo/montarEdicaoVeiculo";
import Botao from "../../componentes/Botao";
import PainelFlutuante from "../../componentes/PainelFlutuante";
import CampoValorDestaque from "../../componentes/CampoValorDestaque";
import Seletor from "../../componentes/Seletor";
import SeletorData from "../../componentes/SeletorData";
import { adaptarAoIdioma } from "../../idioma/idioma";
import { editarDespesaVeiculo } from "../../registo/registarVeiculo";
import { espaco, icones, letra, raio, useTema } from "../../tema";
import AvisoGuardado from "../planeamento/AvisoGuardado";
import CampoTexto from "../../componentes/CampoTexto";
import { useGravacaoDaFolha } from "../../componentes/useGravacaoDaFolha";
import Texto from "../../componentes/Texto";

interface Campos {
  valor: Cents | null;
  data: IsoDate;
  conta: string;
  descricao: string;
}

const camposVazios = (): Campos => ({ valor: null, data: hojeIso(), conta: "", descricao: "" });

export default function FolhaDespesaVeiculo({
  aberta,
  editandoId,
  aoFechar,
  aoPedirApagar,
}: {
  aberta: boolean;
  /** A despesa a editar. Fixa-se ao abrir. */
  editandoId: Id | null;
  aoFechar: () => void;
  /** «Apagar despesa»: o ecrã faz a pergunta e apaga depois de esta folha sair. */
  aoPedirApagar: (id: Id) => void;
}) {
  const tema = useTema();
  const cfg = useCfgStore((s) => s.cfg);
  const despesas = useVeiculoStore((s) => s.dados.despesas);
  const { erro, salvando, guardadoNoTelemovel, recomecar, gravarAgora } =
    useGravacaoDaFolha(aoFechar);
  const [campos, setCampos] = useState<Campos>(camposVazios);
  const [inicial, setInicial] = useState<Campos>(camposVazios);
  const [editandoAtual, setEditandoAtual] = useState<Id | null>(null);
  const apagarDepois = useRef<Id | null>(null);

  // Recomeça ao abrir ("ajustar estado durante o render", como as outras folhas).
  const [abertaAntes, setAbertaAntes] = useState(false);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    if (aberta) {
      const d = editandoId === null ? undefined : despesas.find((x) => x.id === editandoId);
      const doRegisto: Campos = d
        ? {
            valor: d.valor,
            data: d.data,
            conta: d.contaCartao ?? "",
            descricao: juntarDescricao(d.descricao, d.nota),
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
    campos.data !== inicial.data ||
    campos.conta !== inicial.conta ||
    campos.descricao !== inicial.descricao;
  const mudar = (parte: Partial<Campos>) => setCampos((c) => ({ ...c, ...parte }));

  function guardar() {
    if (editandoAtual === null) return;
    void gravarAgora((uid, avisar) => editarDespesaVeiculo(uid, editandoAtual, campos, avisar));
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
      titulo="Editar despesa"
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
            valor={campos.valor}
            aoMudar={(valor) => mudar({ valor })}
            disabled={salvando}
          />
          <View
            style={{
              borderWidth: 1,
              borderColor: tema.contorno,
              borderRadius: raio.cartao,
              paddingHorizontal: espaco.medio,
            }}
          >
            <View style={{ paddingVertical: espaco.medio }}>
              <SeletorData ocultarRotulo valor={campos.data} aoMudar={(data) => mudar({ data })} />
            </View>
            {cfg.contasCartoes.length > 0 ? (
              <View style={{ borderTopWidth: 1, borderTopColor: tema.separador }}>
                <Seletor
                  variante="linha"
                  rotulo="Origem"
                  valor={campos.conta}
                  opcoes={cfg.contasCartoes}
                  rotuloOpcao={(c) => rotuloContaComTipo(cfg, c)}
                  aoMudar={(conta) => mudar({ conta })}
                  rotuloVazio="Sem conta"
                  desativado={salvando}
                />
              </View>
            ) : null}
          </View>
          <CampoTexto
            rotulo="Descrição"
            value={campos.descricao}
            onChangeText={(descricao) => mudar({ descricao })}
            editable={!salvando}
            maxLength={120}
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
            Guardar alterações
          </Botao>
          <Botao
            variante="perigo"
            tamanho="pequeno"
            soIcone
            accessibilityLabel={adaptarAoIdioma("Apagar despesa")}
            desativado={salvando}
            aoTocar={pedirApagar}
            style={{ alignSelf: "center", marginTop: espaco.fino }}
          >
            <Trash2 size={icones.pequeno} color={tema.vermelho} />
          </Botao>
        </Pressable>
      )}
    </PainelFlutuante>
  );
}
