// A folha «Editar linha» (porte de `EditorLinha`): UMA folha `grande` com todos os campos da linha do
// extrato. Cada mudança aplica-se logo à linha, sem botão «Guardar» (como na web). Os seletores
// dentro dela abrem o 2.º nível de folhas, que é o máximo. Sendo duplicata, mostra o que vem no
// extrato ao lado do que já está registado; sendo transferência, o «Ver detalhes» da outra ponta.
// Modo discreto: os valores viram ••••. Os campos são os da web, com os mesmos rótulos.
import { useAcessorioConcluir } from "../componentes/AcessorioConcluir";
import { useState, type ReactNode } from "react";
import { Keyboard, Pressable, Text, TextInput, View } from "react-native";
import { TriangleAlert } from "lucide-react-native";
import {
  descricaoExistente,
  mesesDaFatura,
  ROTULO_CONFIANCA,
  ROTULO_DECISAO,
  ROTULO_ORIGEM,
  rotuloTipoLinha,
  tipoDaLinha,
  tiposPossiveis,
  type TipoLinha,
} from "@partilhado/pages/importar/rotulos";
import type {
  Abastecimento,
  ConfigConta,
  ExistenteParaDedup,
  LinhaAnalisada,
} from "@partilhado/types";
import { rotuloContaComTipo } from "../registo/rotuloConta";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { estimarKwh } from "@partilhado/utils/importacao/importacao";
import { nomeDoMes, rotuloMes } from "@partilhado/utils/lancamentos/calculos";
import { numeros } from "../componentes/base";
import PainelFlutuante from "../componentes/PainelFlutuante";
import { VALOR_DISCRETO } from "../componentes/KpiCard";
import Seletor from "../componentes/Seletor";
import { alvo, espaco, letra, raio, useTema, peso, icones } from "../tema";
import { ICONE_DECISAO } from "./iconesImportacao";
import type { OpcoesImportacao } from "./opcoesImportacao";
import { pendenciasNativas } from "./textosImportacao";
import type { Pendencia } from "@partilhado/pages/importar/agrupamento";
import Toque from "../componentes/Toque";
import Texto from "../componentes/Texto";
import { adaptarAoIdioma } from "../idioma/idioma";
import { useAlturaDoCampo } from "../componentes/useLetraGrande";

const AVISO_CONTAS = "Nenhuma conta guardada. As contas vêm de Definições.";
const dataLonga = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const dataCurta = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;

/** Um campo: rótulo em cima, o controlo e, quando há, o aviso da pendência por baixo. */
function Campo({
  rotulo,
  pendencia,
  children,
}: {
  rotulo: string;
  pendencia?: Pendencia;
  children: ReactNode;
}) {
  const tema = useTema();
  return (
    <View style={{ gap: espaco.rotulo }}>
      <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }} accessible={false}>
        {rotulo}
      </Texto>
      {children}
      {pendencia?.mensagem ? (
        <Texto accessibilityRole="alert" style={{ color: tema.amarelo, fontSize: letra.corpo }}>
          {pendencia.mensagem}
        </Texto>
      ) : null}
    </View>
  );
}

export default function FolhaLinhaImportacao({
  aberta,
  linha,
  cfg,
  cargasVeiculo,
  opcoes,
  discreto,
  aoMudar,
  aoFechar,
}: {
  aberta: boolean;
  linha: LinhaAnalisada | undefined;
  cfg: ConfigConta;
  cargasVeiculo: Abastecimento[];
  opcoes: OpcoesImportacao;
  discreto: boolean;
  aoMudar: (id: number, mudancas: Partial<LinhaAnalisada>) => void;
  aoFechar: () => void;
}) {
  const tema = useTema();
  const alturaDoCampo = useAlturaDoCampo();
  const { propsCampo, acessorio } = useAcessorioConcluir();
  const [outraPontaAberta, setOutraPontaAberta] = useState(false);
  // Recomeça ao abrir ("ajustar estado durante o render", como as outras folhas).
  const [abertaAntes, setAbertaAntes] = useState(false);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    if (aberta) setOutraPontaAberta(false);
  }

  const moeda = cfg.currency;
  const dinheiro = (v: number) => (discreto ? VALOR_DISCRETO : formatMoney(v, moeda));
  // A descrição de uma carga traz o valor por extenso: no modo discreto fica só o local.
  const existente = (ex: ExistenteParaDedup) =>
    discreto && ex.origem === "carga"
      ? `Carga elétrica em ${ex.descricao}`
      : descricaoExistente(ex, moeda);
  const estiloCampo = {
    ...alturaDoCampo,
    borderWidth: 1,
    borderRadius: raio.pequeno,
    paddingHorizontal: espaco.bloco,
    fontSize: letra.titulo,
    backgroundColor: tema.superficie2,
    color: tema.texto,
    borderColor: tema.contorno,
  } as const;

  const corpo = (() => {
    if (!linha) return null;
    const l: LinhaAnalisada = linha;
    const pendencias = pendenciasNativas(l, cfg.contasCartoes.length > 0);
    const de = (campo: Pendencia["campo"]) => pendencias.find((p) => p.campo === campo);
    const erroDe = (campo: Pendencia["campo"]) => ({
      invalido: Boolean(de(campo)?.bloqueia),
    });
    const atualizar = (m: Partial<LinhaAnalisada>) => aoMudar(l.id, m);
    const nomeConta = (c: string) => rotuloContaComTipo(cfg, c);
    const ehReceita = l.tipoEscolhido === "receita";
    const Icone = ICONE_DECISAO[l.decisao];
    const dup = l.duplicata.status !== "new" ? l.duplicata.correspondencia : null;

    function mudarTipo(t: TipoLinha) {
      if (t === "despesa" || t === "receita") {
        // Trocar de lado troca a lista: um valor da lista antiga não pode ficar para trás.
        const lista = t === "receita" ? opcoes.fontes : opcoes.categorias;
        atualizar({
          destino: "lancamento",
          tipoEscolhido: t,
          categoriaEscolhida: lista.includes(l.categoriaEscolhida) ? l.categoriaEscolhida : "",
        });
      } else {
        atualizar({ destino: t });
      }
    }

    return (
      // O teclado decimal não tem tecla de concluir: um toque no espaço livre fecha-o.
      <Pressable
        accessible={false}
        onPress={Keyboard.dismiss}
        style={{ gap: espaco.margem, paddingBottom: espaco.margem }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: espaco.bloco }}>
          <View style={{ flex: 1, gap: espaco.fino }}>
            <Text style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
              {dataLonga(l.data)}
            </Text>
            <View style={{ flexDirection: "row", alignItems: "center", gap: espaco.pequeno }}>
              <Icone size={icones.pequeno} color={tema.textoSuave} />
              <Texto
                style={{ color: tema.textoSuave, fontSize: letra.corpo }}
                accessibilityLabel={`${ROTULO_DECISAO[l.decisao]}, ${ROTULO_CONFIANCA[l.classificacao.confianca]}`}
              >
                {ROTULO_DECISAO[l.decisao]}
              </Texto>
            </View>
          </View>
          <Text
            style={{
              color: l.valor >= 0 ? tema.verde : tema.texto,
              fontSize: letra.cabecalho,
              fontWeight: peso.forte,
              ...numeros,
            }}
          >
            {dinheiro(l.valor)}
          </Text>
        </View>

        {dup ? (
          <View
            style={{
              gap: espaco.medio,
              padding: espaco.bloco,
              borderRadius: raio.pequeno,
              backgroundColor: tema.suaveAmarelo,
            }}
          >
            {l.duplicata.motivos.length > 0 ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: espaco.rotulo }}>
                <TriangleAlert size={icones.pequeno} color={tema.amarelo} />
                <Texto style={{ flex: 1, color: tema.amarelo, fontSize: letra.corpo }}>
                  {l.duplicata.motivos.join(", ")}
                </Texto>
              </View>
            ) : null}
            <View style={{ gap: espaco.fino }}>
              <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
                Novo no extrato
              </Texto>
              <Text style={{ color: tema.texto, fontSize: letra.titulo }}>{l.descricao}</Text>
              <Text style={{ color: tema.textoSuave, fontSize: letra.corpo, ...numeros }}>
                {`${dataCurta(l.data)} · ${dinheiro(l.valor)}`}
              </Text>
            </View>
            <View style={{ gap: espaco.fino }}>
              <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>Já registado</Texto>
              <Text style={{ color: tema.texto, fontSize: letra.titulo }}>{existente(dup)}</Text>
              <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo, ...numeros }}>
                {`${dataCurta(dup.data)} · ${dinheiro(Math.abs(dup.valor))} · ${ROTULO_ORIGEM[dup.origem]}`}
              </Texto>
            </View>
          </View>
        ) : null}

        {/* O extrato traz nomes cifrados («COMPRA 1234 PT»): dá para corrigir aqui. */}
        <Campo rotulo="Descrição">
          <TextInput
            accessibilityLabel={adaptarAoIdioma("Descrição")}
            value={l.descricao}
            onChangeText={(descricao) => atualizar({ descricao })}
            returnKeyType="done"
            placeholderTextColor={tema.textoSuave}
            style={estiloCampo}
          />
        </Campo>

        <Campo rotulo="Tipo">
          <Seletor
            variante="inline"
            rotulo="Tipo"
            valor={tipoDaLinha(l)}
            opcoes={tiposPossiveis(l.valor)}
            rotuloOpcao={(t) => rotuloTipoLinha(t as TipoLinha)}
            aoMudar={(t) => mudarTipo(t as TipoLinha)}
          />
        </Campo>

        {l.destino === "pagamento_fatura" ? (
          <>
            <Campo rotulo="Cartão da fatura" pendencia={de("cartaoFatura")}>
              <Seletor
                variante="inline"
                rotulo="Cartão da fatura"
                valor={l.fatCartaoEscolhido}
                opcoes={opcoes.cartoesCredito}
                rotuloOpcao={nomeConta}
                rotuloVazio="Escolher cartão"
                aviso="Nenhum cartão de crédito guardado. Os cartões vêm de Definições."
                aoMudar={(v) => atualizar({ fatCartaoEscolhido: v })}
                {...erroDe("cartaoFatura")}
              />
            </Campo>
            <Campo rotulo="Mês da fatura">
              <Seletor
                variante="inline"
                rotulo="Mês da fatura"
                valor={l.fatMesEscolhido}
                opcoes={mesesDaFatura(l.data)}
                rotuloOpcao={rotuloMes}
                aoMudar={(v) => atualizar({ fatMesEscolhido: v })}
              />
            </Campo>
            <Campo rotulo="Conta que pagou" pendencia={de("contaPagou")}>
              <Seletor
                variante="inline"
                rotulo="Conta que pagou"
                valor={l.contaOrigem}
                opcoes={cfg.contasCartoes}
                rotuloOpcao={nomeConta}
                rotuloVazio="Escolher conta"
                aviso={AVISO_CONTAS}
                aoMudar={(v) => atualizar({ contaOrigem: v })}
                {...erroDe("contaPagou")}
              />
            </Campo>
          </>
        ) : l.destino === "transferencia_cartao" ? (
          <>
            <Campo rotulo="De onde veio" pendencia={de("contaOrigem")}>
              <Seletor
                variante="inline"
                rotulo="De onde veio"
                valor={l.contaOrigem}
                opcoes={cfg.contasCartoes}
                rotuloOpcao={nomeConta}
                rotuloVazio="Escolher conta ou cartão"
                aviso={AVISO_CONTAS}
                aoMudar={(v) => atualizar({ contaOrigem: v })}
                {...erroDe("contaOrigem")}
              />
            </Campo>
            <Campo rotulo="Conta que recebeu" pendencia={de("contaDestino")}>
              <Seletor
                variante="inline"
                rotulo="Conta que recebeu"
                valor={l.contaDestino}
                opcoes={cfg.contasCartoes}
                rotuloOpcao={nomeConta}
                rotuloVazio="Escolher conta"
                aviso={AVISO_CONTAS}
                aoMudar={(v) => atualizar({ contaDestino: v })}
                {...erroDe("contaDestino")}
              />
            </Campo>
          </>
        ) : l.destino === "carga" ? (
          <>
            <Campo rotulo="Local" pendencia={de("local")}>
              <Seletor
                variante="inline"
                rotulo="Local"
                valor={l.localCarga}
                // O nome da rede vindo do extrato pode não estar na lista: sem isto não aparecia escolhido.
                opcoes={
                  l.localCarga && !cfg.locaisCarregamento.includes(l.localCarga)
                    ? [...cfg.locaisCarregamento, l.localCarga]
                    : cfg.locaisCarregamento
                }
                rotuloVazio="Escolher local"
                aviso="Nenhum local de carregamento guardado. Os locais vêm da aba Veículo."
                aoMudar={(v) =>
                  atualizar({
                    localCarga: v,
                    // Outro posto, outro preço por kWh: a estimativa refaz-se com o mesmo histórico.
                    kwhCarga: estimarKwh(Math.abs(l.valor), v, cargasVeiculo),
                  })
                }
                {...erroDe("local")}
              />
            </Campo>
            {/* O extrato não traz os kWh e a app não os pode deduzir: o único campo digitado. */}
            <Campo rotulo="Energia (kWh)" pendencia={de("kwh")}>
              <TextInput
                accessibilityLabel={adaptarAoIdioma("Energia (kWh)")}
                value={l.kwhCarga}
                onChangeText={(kwhCarga) => atualizar({ kwhCarga })}
                {...propsCampo}
                keyboardType="decimal-pad"
                placeholder="0,0"
                placeholderTextColor={tema.textoSuave}
                style={estiloCampo}
              />
              {acessorio}
            </Campo>
          </>
        ) : (
          <>
            <Campo rotulo="Conta ou cartão" pendencia={de("conta")}>
              <Seletor
                variante="inline"
                rotulo="Conta ou cartão"
                valor={l.contaEscolhida}
                opcoes={cfg.contasCartoes}
                rotuloOpcao={nomeConta}
                rotuloVazio="Escolher conta ou cartão"
                aviso={AVISO_CONTAS}
                aoMudar={(v) => atualizar({ contaEscolhida: v })}
                {...erroDe("conta")}
              />
            </Campo>
            {/* Só sugestão: a fixa só fica paga se a pessoa escolher. */}
            {!ehReceita && l.sugestaoFixa ? (
              <Campo rotulo="Despesa fixa">
                <Seletor
                  variante="inline"
                  rotulo="Despesa fixa"
                  valor={l.fixaMarcada ? l.sugestaoFixa.id : ""}
                  opcoes={[l.sugestaoFixa.id]}
                  rotuloOpcao={() =>
                    `Pagar ${l.sugestaoFixa!.descricao} de ${nomeDoMes(l.sugestaoFixa!.mes)}`
                  }
                  rotuloVazio="Não é uma despesa fixa"
                  aoMudar={(v) => atualizar({ fixaMarcada: v !== "" })}
                />
              </Campo>
            ) : null}
            {/* Receita não tem categoria, tem FONTE: outro conceito e outra lista. */}
            <Campo rotulo={ehReceita ? "Fonte" : "Categoria"} pendencia={de("categoria")}>
              <Seletor
                variante="inline"
                rotulo={ehReceita ? "Fonte" : "Categoria"}
                valor={l.categoriaEscolhida}
                opcoes={ehReceita ? opcoes.fontes : opcoes.categorias}
                rotuloVazio="Sem categoria"
                aoMudar={(c) => atualizar({ categoriaEscolhida: c })}
                {...erroDe("categoria")}
              />
            </Campo>
          </>
        )}

        {/* A outra ponta da mesma transferência, já lançada do lado contrário. */}
        {l.outraPonta?.correspondencia ? (
          <View
            style={{
              gap: espaco.medio,
              padding: espaco.bloco,
              borderRadius: raio.pequeno,
              backgroundColor: tema.superficie2,
            }}
          >
            <Text style={{ color: tema.texto, fontSize: letra.corpo }}>
              {`O outro lado desta transferência já pode estar registado como "${existente(l.outraPonta.correspondencia)}": ${l.outraPonta.motivos.join(", ")}. Se for a mesma, desmarque esta linha para não contar o dinheiro duas vezes.`}
            </Text>
            <Toque
              resposta="encolher"
              accessibilityRole="button"
              accessibilityState={{ expanded: outraPontaAberta }}
              onPress={() => setOutraPontaAberta((a) => !a)}
              style={{ minHeight: alvo, justifyContent: "center" }}
            >
              <Texto
                style={{ color: tema.destaqueTexto, fontSize: letra.corpo, fontWeight: peso.medio }}
              >
                {outraPontaAberta ? "Ocultar detalhes" : "Ver detalhes"}
              </Texto>
            </Toque>
            {outraPontaAberta ? (
              <View style={{ gap: espaco.fino }}>
                <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
                  {`Data: ${dataLonga(l.outraPonta.correspondencia.data)}`}
                </Texto>
                <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo, ...numeros }}>
                  {`Valor: ${dinheiro(Math.abs(l.outraPonta.correspondencia.valor))}`}
                </Texto>
                <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
                  {`Onde está: ${ROTULO_ORIGEM[l.outraPonta.correspondencia.origem]}`}
                </Texto>
              </View>
            ) : null}
          </View>
        ) : null}
      </Pressable>
    );
  })();

  return (
    <PainelFlutuante
      tituloFixo
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Editar linha"
      tamanho="grande"
    >
      {corpo}
    </PainelFlutuante>
  );
}
