// A folha de uma despesa fixa de Despesas › Fixas, a mesma para criar e editar: porte da caixa
// «Nova despesa fixa» e «Editar despesa fixa» de `pages/Despesas.tsx`, com os campos pela ordem e os
// textos da web (Quanto por mês?, Descrição, Dia do vencimento, Categoria, Conta/cartão, Início e Fim,
// Débito direto). Um só primário («Criar fixa» ou «Guardar alterações»); na edição, «Apagar despesa
// fixa» (perigo) no fim, que pede ao ecrã (`aoPedirApagar`): esta folha fecha e só depois de sair
// se faz a pergunta (apagar só ENCERRA a fixa). Mesma estrutura de `veiculo/FolhaFixaVeiculo.tsx`.
// Quem valida e grava é `registo/registarDespesaFixa.ts`. Diferenças para a web: o dia só aceita
// algarismos, e Início e Fim escolhem-se numa lista de meses (de um ano antes a dois anos depois de
// hoje, mais o mês já guardado) em vez do campo de mês do navegador.
import { useRef, useState } from "react";
import { Keyboard, Pressable, View } from "react-native";
import { Check, RotateCcw, Trash2 } from "lucide-react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useDespesasFixasStore } from "@partilhado/stores/lancamentosStore";
import type { Id, YearMonth } from "@partilhado/types";
import { rotuloContaComTipo } from "../registo/rotuloConta";
import { mesAtual, rotuloMes, somarMeses } from "@partilhado/utils/lancamentos/calculos";
import Botao from "../componentes/Botao";
import PainelFlutuante from "../componentes/PainelFlutuante";
import CampoTexto from "../componentes/CampoTexto";
import CampoValorDestaque from "../componentes/CampoValorDestaque";
import LinhaInterruptor from "../componentes/LinhaInterruptor";
import Seletor from "../componentes/Seletor";
import SeletorCategoria from "../componentes/SeletorCategoria";
import Texto from "../componentes/Texto";
import { useGravacaoDaFolha } from "../componentes/useGravacaoDaFolha";
import { useLetraGrande } from "../componentes/useLetraGrande";
import { adaptarAoIdioma } from "../idioma/idioma";
import { descricaoAoAbrir, type EntradaFixaGeral } from "../registo/montarFixaGeral";
import { criarFixaGeral, editarFixaGeral } from "../registo/registarDespesaFixa";
import { espaco, icones, letra, peso, raio, useTema } from "../tema";
import AvisoGuardado from "./planeamento/AvisoGuardado";

const vazios = (categoria: string): EntradaFixaGeral => ({
  valor: null,
  descricao: "",
  dia: "",
  categoria,
  conta: "",
  inicio: "",
  fim: "",
  autoDebit: false,
});

/** Os meses que Início e Fim oferecem: de 12 antes a 24 depois de hoje, mais o já guardado. */
function mesesParaEscolher(guardado: YearMonth | ""): YearMonth[] {
  const hoje = mesAtual();
  const meses = Array.from({ length: 37 }, (_, i) => somarMeses(hoje, i - 12));
  if (guardado && !meses.includes(guardado)) meses.push(guardado);
  return meses.sort();
}

export default function FolhaFixaGeral({
  aberta,
  editandoId,
  aoFechar,
  aoPedirApagar,
  pagaNoMes,
  podeAlternarPago = false,
  aoAlternarPago,
}: {
  aberta: boolean;
  /** A fixa a editar; `null` cria uma nova. Fixa-se ao abrir. */
  editandoId: Id | null;
  aoFechar: () => void;
  /** «Apagar despesa fixa»: o ecrã faz a pergunta e encerra depois de esta folha sair. */
  aoPedirApagar: (id: Id) => void;
  /** Estado pago no mês visível, para a pílula rápida de marcar/desmarcar paga. */
  pagaNoMes?: boolean;
  podeAlternarPago?: boolean;
  aoAlternarPago?: (id: Id) => void;
}) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  const cfg = useCfgStore((s) => s.cfg);
  const fixas = useDespesasFixasStore((s) => s.itens);
  const { erro, salvando, guardadoNoTelemovel, recomecar, gravarAgora } =
    useGravacaoDaFolha(aoFechar);
  const [campos, setCampos] = useState<EntradaFixaGeral>(() => vazios(""));
  const [inicial, setInicial] = useState<EntradaFixaGeral>(() => vazios(""));
  const [editandoAtual, setEditandoAtual] = useState<Id | null>(null);
  const apagarDepois = useRef<Id | null>(null);

  // Recomeça ao abrir ("ajustar estado durante o render", como as outras folhas).
  const [abertaAntes, setAbertaAntes] = useState(false);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    if (aberta) {
      const f = editandoId === null ? undefined : fixas.find((x) => x.id === editandoId);
      const doRegisto: EntradaFixaGeral = f
        ? {
            valor: f.valor,
            descricao: descricaoAoAbrir(f),
            dia: f.diaVencimento ? String(f.diaVencimento) : "",
            categoria: f.categoria,
            conta: f.contaCartao ?? "",
            inicio: f.inicio ?? "",
            fim: f.fim ?? "",
            autoDebit: !!f.autoDebit,
          }
        : // Criar: o Início já vem no mês de hoje (pode mudar-se ou limpar-se).
          { ...vazios(cfg.categoriasDespesa[0] ?? ""), inicio: mesAtual() };
      recomecar();
      setEditandoAtual(editandoId);
      setCampos(doRegisto);
      setInicial(doRegisto);
    }
  }

  const sujo = (Object.keys(campos) as (keyof EntradaFixaGeral)[]).some(
    (k) => campos[k] !== inicial[k],
  );
  const mudar = (parte: Partial<EntradaFixaGeral>) => setCampos((c) => ({ ...c, ...parte }));

  function guardar() {
    void gravarAgora((uid, avisar) =>
      editandoAtual === null
        ? criarFixaGeral(uid, campos, cfg.categoriasDespesa, avisar)
        : editarFixaGeral(uid, editandoAtual, campos, cfg.categoriasDespesa, avisar),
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
          <View
            style={{
              borderWidth: 1,
              borderColor: tema.contorno,
              borderRadius: raio.cartao,
              paddingHorizontal: espaco.medio,
            }}
          >
            <SeletorCategoria
              variante="linha"
              valor={campos.categoria}
              opcoes={cfg.categoriasDespesa}
              aoMudar={(categoria) => mudar({ categoria })}
              desativado={salvando}
            />
            <View style={{ borderTopWidth: 1, borderTopColor: tema.separador }}>
              <Seletor
                variante="linha"
                rotulo="Conta/cartão (opcional; se for crédito, entra na fatura)"
                rotuloVisivel="Conta/cartão"
                valor={campos.conta}
                opcoes={cfg.contasCartoes}
                aoMudar={(conta) => mudar({ conta })}
                rotuloOpcao={(c) => rotuloContaComTipo(cfg, c)}
                rotuloVazio="Sem conta"
                desativado={salvando}
              />
            </View>
            <View style={{ borderTopWidth: 1, borderTopColor: tema.separador }}>
              <Seletor
                variante="linha"
                rotulo="Início (opcional)"
                rotuloVisivel="Início"
                valor={campos.inicio}
                opcoes={mesesParaEscolher(campos.inicio)}
                aoMudar={(inicio) => mudar({ inicio })}
                rotuloOpcao={rotuloMes}
                rotuloVazio="Sem início"
                desativado={salvando}
              />
            </View>
            <View style={{ borderTopWidth: 1, borderTopColor: tema.separador }}>
              <Seletor
                variante="linha"
                rotulo="Fim (opcional)"
                rotuloVisivel="Fim"
                valor={campos.fim}
                opcoes={mesesParaEscolher(campos.fim)}
                aoMudar={(fim) => mudar({ fim })}
                rotuloOpcao={rotuloMes}
                rotuloVazio="Sem fim"
                desativado={salvando}
              />
            </View>
            <View
              style={{
                borderTopWidth: 1,
                borderTopColor: tema.separador,
                paddingHorizontal: espaco.pequeno,
              }}
            >
              <LinhaInterruptor
                titulo="Débito direto"
                ligado={campos.autoDebit}
                aoAlternar={() => mudar({ autoDebit: !campos.autoDebit })}
                desativado={salvando}
              />
            </View>
          </View>
          {editandoAtual !== null ? (
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: espaco.medio,
              }}
            >
              {podeAlternarPago && aoAlternarPago ? (
                <Botao
                  tamanho="pequeno"
                  variante="neutro"
                  desativado={salvando}
                  aoTocar={() => aoAlternarPago(editandoAtual)}
                >
                  {pagaNoMes ? (
                    <RotateCcw size={icones.pequeno} color={tema.texto} />
                  ) : (
                    <Check size={icones.pequeno} color={tema.verde} />
                  )}
                  <Texto
                    style={{
                      color: tema.texto,
                      fontSize: letra.corpo,
                      fontWeight: peso.medio,
                    }}
                  >
                    {pagaNoMes ? "Desmarcar paga" : "Marcar como paga"}
                  </Texto>
                </Botao>
              ) : (
                <View />
              )}
              <Botao
                variante="perigo"
                tamanho="pequeno"
                soIcone
                accessibilityLabel={adaptarAoIdioma("Apagar despesa fixa")}
                desativado={salvando}
                aoTocar={pedirApagar}
              >
                <Trash2 size={icones.pequeno} color={tema.vermelho} />
              </Botao>
            </View>
          ) : null}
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
        </Pressable>
      )}
    </PainelFlutuante>
  );
}
