// Definições. P3: a porta da Caixa de saída (a quarentena tem de se ver FORA do modo de
// desenvolvimento) e, na variante development, as ferramentas de prova. P9a: Geral (Modo discreto,
// Veículo; o Módulo TVDE saiu a 28/11/2026), Aparência (Tema e Aparência) e Registo (Moeda da conta, Início
// da semana). P9b: a Cor do botão flutuante e o Número em destaque (Aparência) e as Notificações
// (Geral; eram secções de uma linha, juntadas a 28/11/2026). P9c: as Cores do aplicativo (Aparência, antes da cor do botão). P9e: as Categorias de
// despesa e as Fontes de receita (Registo). P9f: Contas e cartões (Registo, entre as categorias e as
// fontes, como na web). P9h: Backup (Dados, antes da Caixa de saída). O resto (conta) chega na P9i.
import { useState } from "react";
import { Platform, View } from "react-native";
import Constants from "expo-constants";
import { ChevronRight } from "lucide-react-native";
import { useAuthStore } from "@partilhado/stores/authStore";
import { rotuloTipoVeiculo } from "@partilhado/constants/veiculoPadrao";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useThemeStore } from "@partilhado/stores/themeStore";
import { demoLigado } from "../sessao/modoDemo";
import type { Theme } from "@partilhado/types";
import { DIAS_SEMANA_NOMES, MOEDAS, OPCOES_TEMA } from "@partilhado/utils/dados/montarDefinicoes";
import { OPCOES_IDIOMA, useIdioma, type PreferenciaIdioma } from "../idioma/idioma";
import Avatar from "../componentes/Avatar";
import { estiloVidro } from "../componentes/base";
import Botao from "../componentes/Botao";
import Toque from "../componentes/Toque";
import { abrirApagarConta, abrirMinhaConta } from "../componentes/BotaoPerfil";
import LinhaDefinicao from "../componentes/LinhaDefinicao";
import LinhaInterruptor from "../componentes/LinhaInterruptor";
import Pagina from "../componentes/Pagina";
import Seletor from "../componentes/Seletor";
import { irPara } from "../navegacao/irPara";
import { alternarModoDiscreto, mudarInicioSemana, mudarMoeda } from "../registo/registarDefinicoes";
import { useCaixaDeSaida } from "../sessao/useCaixaDeSaida";
import { espaco, icones, letra, peso, useTema } from "../tema";
import { OPCOES_TEMA_CORES, useTemaEscolhidoStore, type NomeTema } from "../temaEscolhido";
import FolhaBackup from "./definicoes/FolhaBackup";
import FolhaCorBotao from "./definicoes/FolhaCorBotao";
import FolhaCategorias from "./definicoes/FolhaCategorias";
import FolhaContasCartoes from "./definicoes/FolhaContasCartoes";
import FolhaCoresApp from "./definicoes/FolhaCoresApp";
import FolhaKpiDestaque from "./definicoes/FolhaKpiDestaque";
import FolhaNotificacoes from "./definicoes/FolhaNotificacoes";
import FolhaVeiculo from "./definicoes/FolhaVeiculo";
import SecaoDefinicoes from "./definicoes/SecaoDefinicoes";
import { useAlteracao } from "./definicoes/useAlteracao";
import Texto from "../componentes/Texto";
import { abrirPrivacidade, abrirSuporte } from "../conta/ligacoes";

/** A frase de estado da caixa de saída, no resumo da linha das Definições. */
export function resumoDaCaixa(pendentes: number, recusados: number): string {
  if (pendentes === 0 && recusados === 0) return "Tudo enviado";
  const partes = [];
  if (pendentes > 0) partes.push(pendentes === 1 ? "1 por enviar" : `${pendentes} por enviar`);
  if (recusados > 0) partes.push(recusados === 1 ? "1 recusado" : `${recusados} recusados`);
  return partes.join(" · ");
}

/** «1.0.0 (2)»: a versão e o número da compilação de cada sistema, como estão no `app.config.ts`.
 *  Sem versão devolve "" (a linha não aparece). */
export function versaoDaApp(
  config: typeof Constants.expoConfig,
  sistema: typeof Platform.OS,
): string {
  if (!config?.version) return "";
  const compilacao = sistema === "android" ? config.android?.versionCode : config.ios?.buildNumber;
  return compilacao ? `${config.version} (${compilacao})` : config.version;
}

const OPCOES_INICIO_SEMANA = DIAS_SEMANA_NOMES.map((_, i) => String(i));

/** «N ativas» (a web diz «1 ativas»; aqui concorda-se, e como o último item não se apaga pode haver 1). */
const ativas = (n: number) => `${n} ${n === 1 ? "ativa" : "ativas"}`;

export default function EcraDefinicoes({ recuo = 0 }: { recuo?: number }) {
  const tema = useTema();
  const { pendentes, quarentena } = useCaixaDeSaida();
  const cfg = useCfgStore((s) => s.cfg);
  const email = useAuthStore((s) => s.sessao?.email);
  // O tema é só do aparelho: não grava nada na conta.
  const temaGuardado = useThemeStore((s) => s.theme);
  // No demo a app segue o aparelho (ver `useModoTema`): o seletor diz o mesmo, não o tema guardado.
  const temaEscolhido = demoLigado() ? "system" : temaGuardado;
  const definirTema = useThemeStore((s) => s.definirTema);
  // O tema de cores também é só do aparelho. As cores do aplicativo só valem no Terracota.
  const temaCores = useTemaEscolhidoStore((s) => s.tema);
  const definirTemaCores = useTemaEscolhidoStore((s) => s.definirTema);
  // O idioma é só do aparelho (MMKV): nada vai para a conta.
  const { preferencia: idioma, definir: definirIdioma } = useIdioma();
  const [veiculoAberto, setVeiculoAberto] = useState(false);
  const [coresAberto, setCoresAberto] = useState(false);
  const [corBotaoAberto, setCorBotaoAberto] = useState(false);
  const [destaqueAberto, setDestaqueAberto] = useState(false);
  const [notificacoesAberto, setNotificacoesAberto] = useState(false);
  const [categoriasAberto, setCategoriasAberto] = useState(false);
  const [contasAberto, setContasAberto] = useState(false);
  const [fontesAberto, setFontesAberto] = useState(false);
  const [backupAberto, setBackupAberto] = useState(false);
  // Um pedido de cada vez por controlo.
  const discreto = useAlteracao();
  const moeda = useAlteracao();
  const semana = useAlteracao();
  const emDesenvolvimento = Constants.expoConfig?.extra?.variante === "development";
  const versao = versaoDaApp(Constants.expoConfig, Platform.OS);
  return (
    <Pagina titulo="Definições" style={{ paddingBottom: recuo }}>
      {/* O cartão da conta (como o topo da Meu TVDE): abre a folha «Minha conta». Um só elemento
          acessível; cresce em altura com a letra grande (o avatar não). */}
      <Toque
        resposta="fundo"
        accessibilityRole="button"
        accessibilityLabel={[cfg.nome ? `Minha conta, ${cfg.nome}` : "Minha conta", email]
          .filter(Boolean)
          .join(", ")}
        onPress={abrirMinhaConta}
        style={[
          estiloVidro(tema),
          {
            flexDirection: "row",
            alignItems: "center",
            gap: espaco.bloco,
            padding: espaco.margem,
          },
        ]}
      >
        <Avatar foto={cfg.foto} nome={cfg.nome} email={email} tamanho={56} />
        <View style={{ flex: 1, gap: espaco.fino }}>
          <Texto
            literal={!!cfg.nome}
            numberOfLines={1}
            style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.forte }}
          >
            {cfg.nome || "Minha conta"}
          </Texto>
          {email ? (
            <Texto
              literal
              numberOfLines={1}
              style={{ color: tema.textoSuave, fontSize: letra.corpo }}
            >
              {email}
            </Texto>
          ) : null}
        </View>
        <ChevronRight size={icones.pequeno} color={tema.textoSuave} />
      </Toque>

      <SecaoDefinicoes titulo="Geral">
        <LinhaInterruptor
          titulo="Modo discreto"
          ligado={cfg.modoDiscreto}
          desativado={discreto.emCurso}
          aoAlternar={() => void discreto.alterar((uid) => alternarModoDiscreto(uid))}
        />
        <LinhaDefinicao
          titulo="Veículo"
          valor={rotuloTipoVeiculo(cfg.tipoVeiculo)}
          aoTocar={() => setVeiculoAberto(true)}
        />
        <LinhaDefinicao titulo="Notificações" aoTocar={() => setNotificacoesAberto(true)} />
      </SecaoDefinicoes>

      <SecaoDefinicoes titulo="Aparência">
        <LinhaDefinicao
          titulo="Tema"
          controlo={
            <Seletor
              variante="inline"
              rotulo="Tema"
              valor={temaCores}
              opcoes={OPCOES_TEMA_CORES.map((t) => t.valor)}
              rotuloOpcao={(v) => OPCOES_TEMA_CORES.find((t) => t.valor === v)?.rotulo ?? v}
              aoMudar={(v) => definirTemaCores(v as NomeTema)}
            />
          }
        />
        <LinhaDefinicao
          titulo="Aparência"
          controlo={
            <Seletor
              variante="inline"
              rotulo="Aparência"
              valor={temaEscolhido}
              opcoes={OPCOES_TEMA.map((t) => t.valor)}
              rotuloOpcao={(v) => OPCOES_TEMA.find((t) => t.valor === v)?.rotulo ?? v}
              aoMudar={(v) => definirTema(v as Theme)}
              // No demo a app segue sempre o aparelho: escolher aqui não mudaria nada.
              desativado={demoLigado()}
              dica={demoLigado() ? "No modo demonstração a aparência segue o aparelho" : undefined}
            />
          }
        />
        <LinhaDefinicao
          titulo="Idioma"
          controlo={
            <Seletor
              variante="inline"
              rotulo="Idioma"
              valor={idioma}
              opcoes={OPCOES_IDIOMA.map((o) => o.valor)}
              rotuloOpcao={(v) => OPCOES_IDIOMA.find((o) => o.valor === v)?.rotulo ?? v}
              aoMudar={(v) => definirIdioma(v as PreferenciaIdioma)}
            />
          }
        />
        {temaCores === "terracota" && (
          <LinhaDefinicao titulo="Cores do aplicativo" aoTocar={() => setCoresAberto(true)} />
        )}
        <LinhaDefinicao titulo="Cor do botão flutuante" aoTocar={() => setCorBotaoAberto(true)} />
        <LinhaDefinicao titulo="Número em destaque" aoTocar={() => setDestaqueAberto(true)} />
      </SecaoDefinicoes>

      <SecaoDefinicoes titulo="Registo">
        <LinhaDefinicao
          titulo="Categorias de despesa"
          valor={ativas(cfg.categoriasDespesa.length)}
          aoTocar={() => setCategoriasAberto(true)}
        />
        <LinhaDefinicao
          titulo="Contas e cartões"
          valor={ativas(cfg.contasCartoes.length)}
          aoTocar={() => setContasAberto(true)}
        />
        <LinhaDefinicao
          titulo="Fontes de receita"
          valor={ativas(cfg.fontesReceita.length)}
          aoTocar={() => setFontesAberto(true)}
        />
        <LinhaDefinicao
          titulo="Moeda da conta"
          controlo={
            <Seletor
              variante="inline"
              rotulo="Moeda da conta"
              valor={cfg.currency}
              opcoes={MOEDAS.map((m) => m.valor)}
              rotuloOpcao={(v) => MOEDAS.find((m) => m.valor === v)?.rotulo ?? v}
              aoMudar={(v) => void moeda.alterar((uid) => mudarMoeda(uid, v))}
              desativado={moeda.emCurso}
            />
          }
        />
        <LinhaDefinicao
          titulo="Início da semana"
          controlo={
            <Seletor
              variante="inline"
              rotulo="Início da semana"
              valor={String(cfg.diaInicioSemana)}
              opcoes={OPCOES_INICIO_SEMANA}
              rotuloOpcao={(v) => DIAS_SEMANA_NOMES[Number(v)] ?? v}
              aoMudar={(v) => void semana.alterar((uid) => mudarInicioSemana(uid, v))}
              desativado={semana.emCurso}
            />
          }
        />
      </SecaoDefinicoes>

      <SecaoDefinicoes titulo="Dados">
        <LinhaDefinicao titulo="Backup" aoTocar={() => setBackupAberto(true)} />
        <LinhaDefinicao
          titulo="Caixa de saída"
          descricao={resumoDaCaixa(pendentes, quarentena.length)}
          aoTocar={() => irPara("caixa")}
        />
      </SecaoDefinicoes>

      <SecaoDefinicoes titulo="Sobre">
        <LinhaDefinicao titulo="Política de privacidade" aoTocar={abrirPrivacidade} />
        <LinhaDefinicao
          titulo="Ajuda e suporte"
          descricao="Resposta em 2 dias úteis"
          aoTocar={abrirSuporte}
        />
        {versao ? <LinhaDefinicao titulo="Versão" valor={versao} /> : null}
        <LinhaDefinicao titulo="Apagar a conta" aoTocar={abrirApagarConta} />
      </SecaoDefinicoes>

      {emDesenvolvimento && (
        <View style={{ gap: espaco.medio }}>
          <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
            Só na versão de desenvolvimento
          </Texto>
          <Botao variante="neutro" aoTocar={() => irPara("prova")}>
            Ecrã de prova
          </Botao>
          <Botao variante="neutro" aoTocar={() => irPara("vitrine")}>
            Vitrine dos componentes
          </Botao>
        </View>
      )}

      <FolhaCategorias
        aberta={categoriasAberto}
        aoFechar={() => setCategoriasAberto(false)}
        titulo="Categorias de despesa"
        lista="categoriasDespesa"
      />
      <FolhaContasCartoes aberta={contasAberto} aoFechar={() => setContasAberto(false)} />
      <FolhaCategorias
        aberta={fontesAberto}
        aoFechar={() => setFontesAberto(false)}
        titulo="Fontes de receita"
        lista="fontesReceita"
      />
      <FolhaBackup aberta={backupAberto} aoFechar={() => setBackupAberto(false)} />
      <FolhaVeiculo aberta={veiculoAberto} aoFechar={() => setVeiculoAberto(false)} />
      <FolhaCoresApp aberta={coresAberto} aoFechar={() => setCoresAberto(false)} />
      <FolhaCorBotao aberta={corBotaoAberto} aoFechar={() => setCorBotaoAberto(false)} />
      <FolhaKpiDestaque aberta={destaqueAberto} aoFechar={() => setDestaqueAberto(false)} />
      <FolhaNotificacoes
        aberta={notificacoesAberto}
        aoFechar={() => setNotificacoesAberto(false)}
      />
    </Pagina>
  );
}
