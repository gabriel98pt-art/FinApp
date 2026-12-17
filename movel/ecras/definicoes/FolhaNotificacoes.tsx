// A folha «Notificações» (P9b), porte de `pages/definicoes/FolhaNotificacoes.tsx`: quais tipos
// aparecem no sino do cabeçalho. Só filtra o que o sino já mostra (`SinoNotificacoes`). Ausente em
// `cfg` quer dizer os quatro ligados.
//
// Avisos no telemóvel (F5): não há push, só avisos locais dos lançamentos agendados, e a licença do
// sistema pede-se uma vez, no 1.º «Agendar» (nunca aqui). Esta folha não tem interruptor para isso;
// só quando a licença foi recusada mostra «Avisos no iPhone desligados» com o atalho para os
// Ajustes, onde se volta a ligar.
import { useEffect, useState } from "react";
import { AppState, Linking, View } from "react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { tiposAtivos } from "@partilhado/utils/dados/montarDefinicoes";
import type { TipoNotificacao } from "@partilhado/utils/dados/notificacoes";
import { mostrarToast } from "@partilhado/stores/toastStore";
import { lerLicenca, type Licenca } from "../../agendadas/avisos";
import Botao from "../../componentes/Botao";
import EcraSobreposto from "../../componentes/EcraSobreposto";
import { useLetraGrande } from "../../componentes/useLetraGrande";
import LinhaInterruptor from "../../componentes/LinhaInterruptor";
import { POR_TIPO } from "../../componentes/SinoNotificacoes";
import { alternarNotificacao } from "../../registo/registarPersonalizacao";
import { espaco, letra, useTema } from "../../tema";
import { useAlteracao } from "./useAlteracao";
import Texto from "../../componentes/Texto";

/** Os textos da web, pela ordem dela. O ícone é o do sino (`POR_TIPO`). */
const ITENS: { tipo: TipoNotificacao; titulo: string }[] = [
  { tipo: "parcela", titulo: "Parcelas vencidas" },
  { tipo: "fixa", titulo: "Despesas fixas vencidas" },
  { tipo: "fatura", titulo: "Faturas vencidas" },
  { tipo: "orcamento", titulo: "Orçamento estourado" },
];

/** Um tipo: o interruptor com o seu próprio pedido (dois tipos seguidos não se esperam). */
function LinhaNotificacao({ tipo, titulo }: { tipo: TipoNotificacao; titulo: string }) {
  // Lê a lista guardada (estável) e calcula aqui: um seletor que devolvesse um array novo a cada
  // leitura faria o ecrã redesenhar-se sem parar.
  const guardados = useCfgStore((s) => s.cfg.notificacoesAtivas);
  const ativos = tiposAtivos(guardados);
  const gravar = useAlteracao();
  return (
    <LinhaInterruptor
      titulo={titulo}
      Icone={POR_TIPO[tipo].Icone}
      ligado={ativos.includes(tipo)}
      desativado={gravar.emCurso}
      aoAlternar={() => void gravar.alterar((uid) => alternarNotificacao(uid, tipo))}
    />
  );
}

export default function FolhaNotificacoes({
  aberta,
  aoFechar,
}: {
  aberta: boolean;
  aoFechar: () => void;
}) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  const [licenca, setLicenca] = useState<Licenca>("por-decidir");
  // Lê a licença ao abrir e ao voltar dos Ajustes. Se a leitura falhar, não se mostra nada.
  useEffect(() => {
    if (!aberta) return;
    let ativo = true;
    const ler = () =>
      lerLicenca().then(
        (l) => ativo && setLicenca(l),
        () => ativo && setLicenca("por-decidir"),
      );
    void ler();
    const ouvinte = AppState.addEventListener("change", (estado) => {
      if (estado === "active") void ler();
    });
    return () => {
      ativo = false;
      ouvinte.remove();
    };
  }, [aberta]);
  return (
    <EcraSobreposto
      tituloFixo
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Notificações"
      tamanho={letraGrande ? "grande" : "conteudo"}
    >
      <View style={{ gap: espaco.medio, paddingBottom: espaco.margem }}>
        <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
          Escolha o que deve aparecer no sino, no topo da app.
        </Texto>
        {ITENS.map(({ tipo, titulo }) => (
          <LinhaNotificacao key={tipo} tipo={tipo} titulo={titulo} />
        ))}
        {licenca === "recusada" ? (
          <View style={{ gap: espaco.medio }}>
            <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
              Avisos no iPhone desligados
            </Texto>
            <Botao
              variante="neutro"
              aoTocar={() =>
                void Linking.openSettings().catch(() =>
                  mostrarToast("Não foi possível abrir os Ajustes."),
                )
              }
            >
              Abrir Ajustes
            </Botao>
          </View>
        ) : null}
      </View>
    </EcraSobreposto>
  );
}
