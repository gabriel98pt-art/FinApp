// Definições. P3: a porta da Caixa de saída (a quarentena tem de se ver FORA do modo de
// desenvolvimento) e, na variante development, as ferramentas de prova. P9a a P9h: Geral, Registo,
// Veículo, Aparência (Tema, Claro ou escuro, Cores, Cor do botão, Número em destaque) e Dados.
// Remodelação de 01/12/2026 (lote A1, ver `docs/planos/remodelacao-definicoes-temas-copiloto.md`):
// a moeda sobe para a 1.ª linha de Geral, o Veículo é um interruptor aqui (as opções só aparecem
// ligado) e o ritmo é o comum (`espaco.secao` entre blocos). A conta chega ao seu ecrã no lote A2.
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
import Toque from "../componentes/Toque";
import { abrirApagarConta, abrirMinhaConta } from "../componentes/BotaoPerfil";
import LinhaDefinicao from "../componentes/LinhaDefinicao";
import LinhaInterruptor from "../componentes/LinhaInterruptor";
import Pagina from "../componentes/Pagina";
import Seletor from "../componentes/Seletor";
import { irPara } from "../navegacao/irPara";
import {
  alternarModoDiscreto,
  alternarModuloVeiculo,
  mudarInicioSemana,
  mudarMoeda,
} from "../registo/registarDefinicoes";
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
  const veiculo = useAlteracao();
  const semana = useAlteracao();
  const emDesenvolvimento = Constants.expoConfig?.extra?.variante === "development";
  const versao = versaoDaApp(Constants.expoConfig, Platform.OS);
  return (
    <Pagina titulo="Definições" style={{ paddingBottom: recuo }}>
      {/* Ritmo comum: `espaco.secao` entre blocos (o gap da Pagina é o de uma lista, mais curto). */}
      <View style={{ gap: espaco.secao }}>
        {/* O cartão da conta (como o topo da Meu TVDE): abre a folha «Minha conta». Um só elemento
          acessível; cresce em altura com a letra grande (o avatar não). */}
        <Toque
          resposta="encolher"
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
          <LinhaInterruptor
            titulo="Modo discreto"
            ligado={cfg.modoDiscreto}
            desativado={discreto.emCurso}
            aoAlternar={() => void discreto.alterar((uid) => alternarModoDiscreto(uid))}
          />
          <LinhaDefinicao titulo="Notificações" aoTocar={() => setNotificacoesAberto(true)} />
        </SecaoDefinicoes>

        <SecaoDefinicoes titulo="Registo">
          <LinhaDefinicao
            titulo="Categorias de despesa"
            valor={ativas(cfg.categoriasDespesa.length)}
            aoTocar={() => setCategoriasAberto(true)}
          />
          <LinhaDefinicao
            titulo="Fontes de receita"
            valor={ativas(cfg.fontesReceita.length)}
            aoTocar={() => setFontesAberto(true)}
          />
          <LinhaDefinicao
            titulo="Contas e cartões"
            valor={ativas(cfg.contasCartoes.length)}
            aoTocar={() => setContasAberto(true)}
          />
          {/* Sai no lote das semanas. */}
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

        <SecaoDefinicoes
          titulo="Veículo"
          rodape="Desligado, o Veículo sai da navegação e do registo rápido. Nada é apagado."
        >
          <LinhaInterruptor
            titulo="Veículo"
            ligado={cfg.showVeiculo}
            desativado={veiculo.emCurso}
            aoAlternar={() => void veiculo.alterar((uid) => alternarModuloVeiculo(uid))}
          />
          {cfg.showVeiculo ? (
            <LinhaDefinicao
              titulo="Opções do veículo"
              valor={rotuloTipoVeiculo(cfg.tipoVeiculo)}
              aoTocar={() => setVeiculoAberto(true)}
            />
          ) : null}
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
            titulo="Claro ou escuro"
            controlo={
              <Seletor
                variante="inline"
                rotulo="Claro ou escuro"
                valor={temaEscolhido}
                opcoes={OPCOES_TEMA.map((t) => t.valor)}
                rotuloOpcao={(v) => OPCOES_TEMA.find((t) => t.valor === v)?.rotulo ?? v}
                aoMudar={(v) => definirTema(v as Theme)}
                // No demo a app segue sempre o aparelho: escolher aqui não mudaria nada.
                desativado={demoLigado()}
                dica={
                  demoLigado() ? "No modo demonstração a aparência segue o aparelho" : undefined
                }
              />
            }
          />
          {temaCores === "terracota" && (
            <LinhaDefinicao titulo="Cores do aplicativo" aoTocar={() => setCoresAberto(true)} />
          )}
          <LinhaDefinicao titulo="Cor do botão flutuante" aoTocar={() => setCorBotaoAberto(true)} />
          <LinhaDefinicao titulo="Número em destaque" aoTocar={() => setDestaqueAberto(true)} />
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
          <LinhaDefinicao
            titulo="Ajuda e suporte"
            descricao="Resposta em 2 dias úteis"
            aoTocar={abrirSuporte}
          />
          <LinhaDefinicao titulo="Política de privacidade" aoTocar={abrirPrivacidade} />
          {versao ? <LinhaDefinicao titulo="Versão" valor={versao} /> : null}
          {/* Sai no lote A2: passa para o ecrã da conta. */}
          <LinhaDefinicao titulo="Apagar a conta" aoTocar={abrirApagarConta} />
        </SecaoDefinicoes>

        {emDesenvolvimento && (
          <SecaoDefinicoes titulo="Desenvolvimento">
            <LinhaDefinicao titulo="Ecrã de prova" aoTocar={() => irPara("prova")} />
            <LinhaDefinicao titulo="Vitrine dos componentes" aoTocar={() => irPara("vitrine")} />
          </SecaoDefinicoes>
        )}
      </View>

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
