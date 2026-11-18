// Aba Semanas do TVDE: as semanas da mais recente para a mais antiga, 15 de cada vez («Ver mais»
// em vez das páginas da web, como nas Transações). Desde a P8e: o «+» («Registar semana») abre a
// folha da semana seguinte à última registada, e cada linha abre Editar e Apagar. Desde a P8f o menu
// da linha tem, entre os dois, «Registar receita» (semana ainda sem lançamento) ou «Desfazer
// lançamento» (semana já registada nas finanças), como na web. Um só pedido de cada vez no ecrã; se o
// servidor não responder em 15 s, fica ocupado até a resposta chegar (repetir lançaria duas vezes).
// O «+» fica desligado enquanto o TVDE não sincronizou: a semana seguinte sairia de uma lista
// incompleta.
import { useState } from "react";
import { View } from "react-native";
import { Check, CarTaxiFront, Plus, RotateCcw } from "lucide-react-native";
import {
  NOTA_EUR,
  linhasDasSemanas,
  type Formatadores,
} from "@partilhado/utils/tvde-e-veiculo/textosTvde";
import { proximaSemanaFalta } from "@partilhado/utils/tvde-e-veiculo/montarSemanaTvde";
import { numerosDasSemanas, semanaDeHoje } from "@partilhado/utils/tvde-e-veiculo/tvde";
import type { DadosTvde } from "@partilhado/types";
import { estiloVidro } from "../../componentes/base";
import Botao from "../../componentes/Botao";
import EstadoVazio from "../../componentes/EstadoVazio";
import { EsqueletoLista } from "../../componentes/Esqueleto";
import ItemComMenu from "../../componentes/ItemComMenu";
import { ITENS_POR_PAGINA } from "../../componentes/ListaLancamentos";
import { mostrarToast } from "@partilhado/stores/toastStore";
import {
  desfazerLancamento,
  excluirSemana,
  lancarReceitaComPergunta,
} from "../../registo/acoesTvde";
import type { ResultadoFatura } from "../../registo/registarFaturas";
import { MSG_RECEITA_EM_CURSO } from "../../registo/registarTvde";
import { espaco, letra, useTema } from "../../tema";
import CabecalhoSecao from "../CabecalhoSecao";
import FolhaSemana from "./FolhaSemana";
import SeloTeste from "./SeloTeste";
import { usePedidoUnico } from "./usePedidoUnico";
import Texto from "../../componentes/Texto";
import { adaptarAoIdioma } from "../../idioma/idioma";

export default function SecaoSemanas({
  dados,
  hoje,
  formatadores,
  carregado,
  erro,
}: {
  dados: DadosTvde;
  hoje: Date;
  formatadores: Formatadores;
  carregado: boolean;
  erro: boolean;
}) {
  const tema = useTema();
  const [visiveis, setVisiveis] = useState(ITENS_POR_PAGINA);
  // A folha: aberta ou não, e a semana que abriu (fixa-se ao abrir, dentro da folha).
  const [folha, setFolha] = useState({ aberta: false, n: 0 });
  const abrirFolha = (n: number) => setFolha({ aberta: true, n });
  const { correr } = usePedidoUnico();

  /** Registar ou desfazer o lançamento: um pedido de cada vez. Sem resposta do servidor continua
   *  ocupado até `fim`; um toque a mais nesse tempo diz que há um pedido em curso. */
  async function pedir(pedido: () => Promise<ResultadoFatura | null>) {
    const aceite = await correr(async () => {
      const r = await pedido();
      if (r?.estado === "semResposta") await r.fim;
      return true;
    });
    if (aceite === undefined) mostrarToast(MSG_RECEITA_EM_CURSO);
  }
  const { linhas, total, vazio } = linhasDasSemanas({ dados, hoje, formatadores, visiveis });

  let lista;
  if (linhas.length > 0) {
    lista = (
      <View style={{ gap: espaco.bloco }}>
        <View
          testID="tvde-semanas"
          style={[estiloVidro(tema), { paddingHorizontal: espaco.lista, paddingVertical: 2 }]}
        >
          {linhas.map((l, i) => {
            const lancada = Boolean(dados.lancamentos[String(l.n)]);
            return (
              <ItemComMenu
                key={l.n}
                fio={i > 0}
                nome={l.nome}
                detalhe={l.detalhe}
                valor={l.valor}
                rotuloLido={[l.nome, l.teste ? "teste" : null, l.detalheLido, l.valorLido]
                  .filter(Boolean)
                  .join(", ")}
                extra={l.teste ? <SeloTeste /> : undefined}
                aoEditar={() => abrirFolha(l.n)}
                acaoExtra={
                  lancada
                    ? {
                        rotulo: "Desfazer lançamento",
                        Icone: RotateCcw,
                        aoTocar: () => void pedir(() => desfazerLancamento(l.n)),
                      }
                    : {
                        rotulo: "Registar receita",
                        Icone: Check,
                        aoTocar: () => void pedir(() => lancarReceitaComPergunta(l.n)),
                      }
                }
                aoExcluir={() => void excluirSemana(l.n)}
              />
            );
          })}
        </View>
        {linhas.length < total && (
          <Botao
            variante="neutro"
            tamanho="pequeno"
            aoTocar={() => setVisiveis(visiveis + ITENS_POR_PAGINA)}
          >
            Ver mais
          </Botao>
        )}
      </View>
    );
  } else if (erro) {
    // Sem semanas e com erro de sincronização: o aviso (acima das abas) substitui o «vazio»,
    // porque «nada registado» seria afirmar o que não se sabe.
    lista = null;
  } else if (carregado && vazio) {
    lista = <EstadoVazio Icone={CarTaxiFront} mensagem={vazio.mensagem} sub={vazio.sub} />;
  } else {
    lista = <EsqueletoLista />;
  }

  return (
    <View style={{ gap: espaco.bloco }}>
      <CabecalhoSecao titulo="Semanas">
        <Botao
          variante="secundario"
          tamanho="pequeno"
          soIcone
          accessibilityLabel={adaptarAoIdioma("Registar semana")}
          desativado={!carregado || erro}
          aoTocar={() =>
            abrirFolha(
              proximaSemanaFalta(
                numerosDasSemanas(dados.semanas),
                semanaDeHoje(dados.cfg.inicioSemana1, hoje),
              ),
            )
          }
        >
          <Plus size={18} color={tema.texto} />
        </Botao>
      </CabecalhoSecao>
      {lista}
      <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo, textAlign: "center" }}>
        {NOTA_EUR}
      </Texto>
      <FolhaSemana
        aberta={folha.aberta}
        n={folha.n}
        aoFechar={() => setFolha((f) => ({ ...f, aberta: false }))}
        aoPedirApagar={(n) => void excluirSemana(n)}
      />
    </View>
  );
}
