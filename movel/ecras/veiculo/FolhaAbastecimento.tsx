// A folha de editar um abastecimento (P8c): porte da caixa «Editar abastecimento» de
// `pages/Veiculo.tsx`, com os campos pela ordem e os textos da web e os mesmos componentes do
// registo rápido (custo total ou preço por unidade, kWh ou litros, data, local, cartão, sessão,
// descrição e recarga da frota). Criar é pelo registo rápido. Um só primário («Guardar
// alterações»); «Apagar abastecimento» (perigo) no fim. Apagar não pergunta por cima da folha: pede
// ao ecrã (`aoPedirApagar`), que fecha esta folha e só depois de ela sair faz a pergunta.
//
// A dimensão (elétrico ou combustível) é a do próprio registo e não se troca: a web deixa trocá-la
// num híbrido, o que só serve para esvaziar o registo. Quem decide e grava é
// `registo/registarVeiculo.ts`. Modo discreto: o valor que se escreve mostra-se sempre.
import { useMemo, useRef, useState } from "react";
import { Keyboard, Pressable, View } from "react-native";
import { Trash2 } from "lucide-react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useVeiculoStore } from "@partilhado/stores/veiculoStore";
import type { Cents, Id, IsoDate } from "@partilhado/types";
import { rotuloContaComTipo } from "../../registo/rotuloConta";
import { CURRENCY_SYMBOLS } from "@partilhado/utils/dinheiro/money";
import { hojeIso } from "@partilhado/utils/lancamentos/calculos";
import { ordenarLocaisPorUso } from "@partilhado/utils/tvde-e-veiculo/locais";
import {
  dimensaoDoAbastecimento,
  quantidadeParaEditar,
} from "@partilhado/utils/tvde-e-veiculo/montarEdicaoVeiculo";
import {
  palpiteDeQuantidade,
  type ModoCusto,
} from "@partilhado/utils/tvde-e-veiculo/montarVeiculo";
import Botao from "../../componentes/Botao";
import PainelFlutuante from "../../componentes/PainelFlutuante";
import CampoValorDestaque from "../../componentes/CampoValorDestaque";
import Segmentado from "../../componentes/Segmentado";
import Seletor from "../../componentes/Seletor";
import SeletorData from "../../componentes/SeletorData";
import { adaptarAoIdioma } from "../../idioma/idioma";
import { editarCarga } from "../../registo/registarVeiculo";
import { espaco, icones, letra, raio, useTema } from "../../tema";
import AvisoGuardado from "../planeamento/AvisoGuardado";
import CampoTexto from "../../componentes/CampoTexto";
import { useGravacaoDaFolha } from "../../componentes/useGravacaoDaFolha";
import Texto from "../../componentes/Texto";
import LinhaInterruptor from "../../componentes/LinhaInterruptor";

interface Campos {
  modo: ModoCusto;
  /** O custo total (modo `total`). */
  custo: Cents | null;
  /** O preço por kWh ou litro (modo `unidade`). */
  preco: Cents | null;
  quantidade: string;
  data: IsoDate;
  local: string;
  conta: string;
  sessao: string;
  nota: string;
  frota: boolean;
}

const camposVazios = (): Campos => ({
  modo: "total",
  custo: null,
  preco: null,
  quantidade: "",
  data: hojeIso(),
  local: "",
  conta: "",
  sessao: "",
  nota: "",
  frota: false,
});

export default function FolhaAbastecimento({
  aberta,
  editandoId,
  aoFechar,
  aoPedirApagar,
}: {
  aberta: boolean;
  /** O abastecimento a editar. Fixa-se ao abrir. */
  editandoId: Id | null;
  aoFechar: () => void;
  /** «Apagar abastecimento»: o ecrã faz a pergunta e apaga depois de esta folha sair. */
  aoPedirApagar: (id: Id) => void;
}) {
  const tema = useTema();
  const cfg = useCfgStore((s) => s.cfg);
  const cargas = useVeiculoStore((s) => s.dados.cargas);
  const { erro, salvando, guardadoNoTelemovel, recomecar, gravarAgora } =
    useGravacaoDaFolha(aoFechar);
  const [campos, setCampos] = useState<Campos>(camposVazios);
  const [inicial, setInicial] = useState<Campos>(camposVazios);
  const [editandoAtual, setEditandoAtual] = useState<Id | null>(null);
  const [eletrico, setEletrico] = useState(true);
  // Num abastecimento já gravado a quantidade é dado, não palpite: só volta a ser recalculada se a
  // pessoa mudar o local de propósito (e deixa de ser assim que ela toca no campo).
  const [quantidadeTocada, setQuantidadeTocada] = useState(true);
  const apagarDepois = useRef<Id | null>(null);

  // Recomeça ao abrir ("ajustar estado durante o render", como as outras folhas).
  const [abertaAntes, setAbertaAntes] = useState(false);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    if (aberta) {
      const c = editandoId === null ? undefined : cargas.find((x) => x.id === editandoId);
      const doRegisto: Campos = c
        ? {
            modo: "total",
            custo: c.custo,
            preco: (c.kwh !== undefined ? c.precoKwh : c.precoLitro) ?? null,
            // kWh 0 é uma carga por completar (vinda do extrato): o campo abre vazio, não «0».
            quantidade: c.kwh === 0 ? "" : quantidadeParaEditar(c),
            data: c.data,
            local: c.local,
            conta: c.contaCartao ?? "",
            sessao: c.sessao ?? "",
            nota: c.nota ?? "",
            frota: c.frota === true,
          }
        : camposVazios();
      recomecar();
      setEditandoAtual(editandoId);
      setEletrico(c ? dimensaoDoAbastecimento(c) === "eletrico" : true);
      setQuantidadeTocada(true);
      setCampos(doRegisto);
      setInicial(doRegisto);
    }
  }

  const sujo = (Object.keys(campos) as (keyof Campos)[]).some((k) => campos[k] !== inicial[k]);
  const mudar = (parte: Partial<Campos>) => setCampos((c) => ({ ...c, ...parte }));
  const simbolo = CURRENCY_SYMBOLS[cfg.currency];
  const unidade = eletrico ? "kWh" : "litro";
  // O local do registo entra na lista mesmo que já não esteja nas definições (renomeado ou apagado).
  const locais = useMemo(() => {
    const todos = ordenarLocaisPorUso(cfg.locaisCarregamento, cargas);
    return campos.local && !todos.includes(campos.local) ? [campos.local, ...todos] : todos;
  }, [cfg.locaisCarregamento, cargas, campos.local]);

  /** O palpite de kWh ou litros com o custo e o local de agora (só no modo «Custo total»); vazio
   *  quando não há como adivinhar, e então a quantidade escrita fica como está. */
  function palpite(custo: Cents | null, local: string): Partial<Campos> {
    const p = palpiteDeQuantidade(
      cargas,
      local,
      custo,
      eletrico ? "eletrico" : "combustao",
      campos.modo,
    );
    return p === undefined ? {} : { quantidade: p };
  }

  function guardar() {
    if (editandoAtual === null) return;
    void gravarAgora((uid, avisar) =>
      editarCarga(
        uid,
        editandoAtual,
        {
          modo: campos.modo,
          valor: campos.modo === "total" ? campos.custo : campos.preco,
          quantidade: campos.quantidade,
          data: campos.data,
          local: campos.local,
          conta: campos.conta,
          sessao: campos.sessao,
          nota: campos.nota,
          frota: campos.frota,
        },
        avisar,
      ),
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
      titulo="Editar abastecimento"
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
          <Segmentado
            rotulo="Como informar o custo"
            estilo="pilulas"
            opcoes={[
              { valor: "total", rotulo: "Custo total" },
              { valor: "unidade", rotulo: `${simbolo}/${unidade}` },
            ]}
            valor={campos.modo}
            aoMudar={(modo) => mudar({ modo })}
          />
          <CampoValorDestaque
            rotulo={campos.modo === "unidade" ? `Preço por ${unidade} (${simbolo})` : undefined}
            valor={campos.modo === "total" ? campos.custo : campos.preco}
            aoMudar={(v) => {
              if (campos.modo === "unidade") return mudar({ preco: v });
              mudar({ custo: v, ...(quantidadeTocada ? {} : palpite(v, campos.local)) });
            }}
            disabled={salvando}
          />
          <CampoTexto
            rotulo={eletrico ? "kWh" : "Litros"}
            value={campos.quantidade}
            onChangeText={(quantidade) => {
              setQuantidadeTocada(true);
              mudar({ quantidade });
            }}
            editable={!salvando}
            keyboardType="decimal-pad"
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
            <View style={{ borderTopWidth: 1, borderTopColor: tema.separador }}>
              <Seletor
                variante="linha"
                rotulo="Local"
                valor={campos.local}
                opcoes={locais}
                aoMudar={(local) => {
                  // Outro local, outro preço: o palpite volta a valer.
                  setQuantidadeTocada(false);
                  mudar({ local, ...palpite(campos.custo, local) });
                }}
                aviso="Sem locais. Adicione um em Veículo"
                desativado={salvando}
              />
            </View>
            {cfg.contasCartoes.length > 0 ? (
              <View style={{ borderTopWidth: 1, borderTopColor: tema.separador }}>
                <Seletor
                  variante="linha"
                  rotulo="Cartão"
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
            rotulo="Sessão (opcional)"
            value={campos.sessao}
            onChangeText={(sessao) => mudar({ sessao })}
            editable={!salvando}
          />
          <CampoTexto
            rotulo="Descrição (opcional)"
            value={campos.nota}
            onChangeText={(nota) => mudar({ nota })}
            editable={!salvando}
          />
          {/* Interruptor, como no registo novo (`RegistoRapido`). */}
          <LinhaInterruptor
            titulo="Recarga da frota"
            ligado={campos.frota}
            aoAlternar={() => mudar({ frota: !campos.frota })}
            desativado={salvando}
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
            accessibilityLabel={adaptarAoIdioma("Apagar abastecimento")}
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
