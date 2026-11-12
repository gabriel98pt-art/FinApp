// TVDE (P8b leitura, P8e a gravar): porte de `pages/Tvde.tsx`. O destaque da semana (a de hoje ou a
// mais recente registada), os 4 quadros e as abas Semanas, Meses, Períodos e Extras. Desde a P8e
// grava semanas (registar, editar, apagar), a Segurança Social por mês, as despesas do TVDE, a conta
// destino e a fonte; desde a P8f o menu de cada semana também regista a receita nas finanças e
// desfaz o lançamento (só com rede, ver `registo/registarTvde.ts`: o ecrã nunca importa
// `lancarReceitaSemana` nem `desfazerLancamentoSemana`). Os números e os textos vêm de `textosTvde`
// (lógica pura, provada contra a web em `testes/casosTvde.ts`); aqui só se desenha. O TVDE é SEMPRE
// em euros, seja qual for a moeda da conta. Com `cfg.showTvde` desligado vai para o Início, como a
// web (`RotaTvde`).
import { useState } from "react";
import { Redirect } from "expo-router";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import { useTvdeStore } from "@partilhado/stores/tvdeStore";
import { hojeIso } from "@partilhado/utils/lancamentos/calculos";
import {
  ABAS_TVDE,
  FORMATADORES_TVDE,
  destaqueDoTvde,
  hojeComoData,
  kpisDoTvde,
  type AbaTvde,
} from "@partilhado/utils/tvde-e-veiculo/textosTvde";
import AvisoDados from "../componentes/AvisoDados";
import Pagina from "../componentes/Pagina";
import { Kpis } from "../componentes/QuadroResumo";
import Segmentado from "../componentes/Segmentado";
import HeroSemana from "./tvde/HeroSemana";
import SecaoExtras from "./tvde/SecaoExtras";
import SecaoMeses from "./tvde/SecaoMeses";
import SecaoPeriodos from "./tvde/SecaoPeriodos";
import SecaoSemanas from "./tvde/SecaoSemanas";
import { formatadoresDoTvde } from "./tvde/formatadores";

const OPCOES = ABAS_TVDE.map(([valor, rotulo]) => ({ valor, rotulo }));

export default function EcraTvde(props: { recuo?: number }) {
  const showTvde = useCfgStore((s) => s.cfg.showTvde);
  const cfgCarregada = useCfgStore((s) => s.carregado);
  // Enquanto a configuração carrega não redireciona (a de omissão tem o TVDE ligado).
  if (cfgCarregada && !showTvde) return <Redirect href="/" />;
  return <ConteudoTvde {...props} />;
}

function ConteudoTvde({ recuo = 0 }: { recuo?: number }) {
  const cfg = useCfgStore((s) => s.cfg);
  const dados = useTvdeStore((s) => s.dados);
  const carregado = useTvdeStore((s) => s.carregado);
  const erro = useTvdeStore((s) => s.erro);
  const mes = useMesVisivelStore((s) => s.mes);
  const hoje = hojeComoData(hojeIso());
  const [aba, setAba] = useState<AbaTvde>("semanas");

  // Moeda FIXA em euros (a da conta não conta). O modo discreto dos quadros é do próprio `Kpis`
  // (lê a configuração): aqui o dinheiro vai por inteiro; o resto esconde-se pelos formatadores.
  const formatadores = formatadoresDoTvde(cfg.modoDiscreto);
  const destaque = destaqueDoTvde(dados, hoje, formatadores);
  const kpis = kpisDoTvde(dados, FORMATADORES_TVDE.ver);

  return (
    <Pagina titulo="TVDE" style={{ paddingBottom: recuo }}>
      {destaque && <HeroSemana destaque={destaque} />}
      <Kpis kpis={kpis} />
      <Segmentado rolavel rotulo="TVDE" opcoes={OPCOES} valor={aba} aoMudar={setAba} />
      {/* As quatro abas vêm da mesma store: o aviso é um só, acima delas. */}
      {erro && <AvisoDados />}
      {aba === "semanas" && (
        <SecaoSemanas
          dados={dados}
          hoje={hoje}
          formatadores={formatadores}
          carregado={carregado}
          erro={erro}
        />
      )}
      {aba === "meses" && (
        <SecaoMeses
          dados={dados}
          formatadores={formatadores}
          mesVisivel={mes}
          carregado={carregado}
        />
      )}
      {aba === "periodos" && (
        <SecaoPeriodos dados={dados} formatadores={formatadores} carregado={carregado} />
      )}
      {aba === "extras" && <SecaoExtras dados={dados} cfgConta={cfg} formatadores={formatadores} />}
    </Pagina>
  );
}
