// Gravar na nativa a personalização (P9b): cor e ícone do Veículo, cor do botão flutuante (Despesa,
// Receita, Veículo), número em destaque de cada página e notificações do sino. Vai pelo mesmo caminho
// do registo (`gravar`: caixa de saída e limite de 2 s) e pelos MESMOS serviços da web, sem
// mudanças. Push locais não entram: a web só filtra o sino, por isso não há permissão a pedir.
//
// Dois tipos de gravação:
//  - valor absoluto de uma folha de `cfg` (cor e ícone: `categoriaCor/{nome}`, `categoriaIcone/{nome}`).
//    Reenviar dá o mesmo. Estes dois serviços tiram o ponto de desfazer (`snapshotHistorico`), como
//    na web; é a pergunta 47.
//  - cores do aplicativo (P9c): `coresApp/{modo}/{token}`, também um valor absoluto de uma folha
//    (`definirCorApp`, com ponto de desfazer como a cor da categoria; pergunta 47).
//  - valor calculado sobre a store NESTE instante (notificações e número em destaque): a lista ou
//    o mapa inteiros, como a web (pergunta 45), mas sempre a partir da `cfg` de agora e não da do
//    ecrã. Sem rede, dois toques seguidos acabam com os dois efeitos: o segundo lê a store que o
//    SDK já atualizou com o primeiro. Estes não deixam ponto de desfazer (a web também não).
//
// A configuração por carregar ou com erro recusa-se (`MSG_SEM_SINCRONIZAR`), como nas definições
// gerais. Escolhas fora da lista recusam-se antes de gravar (`montarDefinicoes`).
import {
  atualizarConfig,
  definirCorApp,
  definirCorCategoria,
  definirIconeCategoria,
} from "@partilhado/services/cfgService";
import { mostrarToast } from "@partilhado/stores/toastStore";
import type { TokenCorApp } from "@partilhado/types";
import {
  MSG_VALOR_INVALIDO,
  PAGINAS_COR_BOTAO,
  montarCorApp,
  montarCorCategoria,
  montarIcone,
  montarKpiDestaque,
  montarNotificacoesAtivas,
} from "@partilhado/utils/dados/montarDefinicoes";
import { ICONES_CATEGORIA } from "../componentes/iconesCategoria";
import { terracotaDoModo } from "../tema";
import { cfgAgora, semSincronizar, type Avisar } from "./registarDefinicoes";
import { gravar, type ResultadoRegisto } from "./registarLancamento";

// As frases de erro da web, uma por controlo (a web mostra-as sempre que a gravação falha).
export const MSG_ERRO_COR = "Não foi possível guardar a cor.";
export const MSG_ERRO_ICONE = "Não foi possível guardar o ícone.";
export const MSG_ERRO_GUARDAR = "Não foi possível guardar.";

export const IDS_ICONES = ICONES_CATEGORIA.map((i) => i.id);

const invalido = (erro = MSG_VALOR_INVALIDO): Promise<ResultadoRegisto> =>
  Promise.resolve({ estado: "invalido", erro });

/** Sem aviso de sucesso (a web não tem): só o «Guardado no telemóvel...» de quando não há rede.
 *  Exportada: o ícone e a cor das categorias e das fontes (`registarCategorias.ts`) gravam assim. */
export function guardar(
  uid: string,
  escrita: () => Promise<unknown>,
  avisar: Avisar,
  mensagemErro: string,
): Promise<ResultadoRegisto> {
  const aviso = (mensagem: string) => {
    if (mensagem !== "") (avisar ?? mostrarToast)(mensagem);
  };
  return gravar(uid, escrita, "", aviso, mensagemErro);
}

/** A cor de «Despesa», «Receita» ou «Veículo» (a do botão flutuante e a do Veículo são a mesma:
 *  `categoriaCor/{nome}`). `null` volta à cor automática. */
export function escolherCor(
  uid: string,
  nome: string,
  cor: string | null,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  if (cfgAgora() === null) return semSincronizar();
  if (!PAGINAS_COR_BOTAO.some((p) => p === nome)) return invalido();
  const r = montarCorCategoria(cor);
  if (!r.ok) return invalido(r.erro);
  return guardar(uid, () => definirCorCategoria(uid, nome, r.valor), avisar, MSG_ERRO_COR);
}

/** O ícone das despesas do Veículo (`categoriaIcone/Veículo`). `null` tira-o. */
export function escolherIconeVeiculo(
  uid: string,
  id: string | null,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  if (cfgAgora() === null) return semSincronizar();
  const r = montarIcone(id, IDS_ICONES);
  if (!r.ok) return invalido(r.erro);
  return guardar(uid, () => definirIconeCategoria(uid, "Veículo", r.valor), avisar, MSG_ERRO_ICONE);
}

/** Liga ou desliga um tipo no sino: grava a lista completa, a partir da que a store tem AGORA. */
export function alternarNotificacao(
  uid: string,
  tipo: string,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const cfg = cfgAgora();
  if (cfg === null) return semSincronizar();
  const r = montarNotificacoesAtivas(cfg.notificacoesAtivas, tipo);
  if (!r.ok) return invalido(r.erro);
  return guardar(
    uid,
    () => atualizarConfig(uid, { notificacoesAtivas: r.valor }),
    avisar,
    MSG_ERRO_GUARDAR,
  );
}

/** O número em destaque de uma página: grava o mapa `kpiDestaque` inteiro, a partir do que a
 *  store tem AGORA. Escolher o que já está grava o mesmo mapa (como na web). */
export function escolherDestaque(
  uid: string,
  pagina: string,
  chave: string,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  const cfg = cfgAgora();
  if (cfg === null) return semSincronizar();
  const r = montarKpiDestaque(cfg.kpiDestaque, pagina, chave);
  if (!r.ok) return invalido(r.erro);
  return guardar(
    uid,
    () => atualizarConfig(uid, { kpiDestaque: r.valor }),
    avisar,
    MSG_ERRO_GUARDAR,
  );
}

/** Uma das 5 cores do aplicativo, num dos dois temas (`cfg/coresApp/{modo}/{token}`; `null` volta ao
 *  padrão). Recusa-se o que o painel não oferece: um tema que não é `dark` ou `light`, um token fora
 *  dos 5, uma cor fora da grelha ou com contraste abaixo de 4,5 contra os dois fundos do tema. */
export function escolherCorApp(
  uid: string,
  modo: string,
  token: string,
  cor: string | null,
  avisar?: Avisar,
): Promise<ResultadoRegisto> {
  if (cfgAgora() === null) return semSincronizar();
  // As cores da conta só valem no Terracota: é contra os fundos dele que se medem.
  const base = terracotaDoModo(modo === "dark" ? "dark" : "light");
  const r = montarCorApp(modo, token, cor, [base.superficie, base.superficie2]);
  if (!r.ok) return invalido(r.erro);
  // `montarCorApp` já provou que o tema e o token são dos permitidos.
  return guardar(
    uid,
    () => definirCorApp(uid, modo as "dark" | "light", token as TokenCorApp, r.valor),
    avisar,
    MSG_ERRO_COR,
  );
}
