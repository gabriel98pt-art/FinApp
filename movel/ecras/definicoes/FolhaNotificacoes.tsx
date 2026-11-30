// A folha «Notificações» (P9b), porte de `pages/definicoes/FolhaNotificacoes.tsx`: quais tipos
// aparecem no sino do cabeçalho. Só filtra o que o sino já mostra (`SinoNotificacoes`); não há
// notificações push, por isso não se pede nenhuma permissão ao sistema. Ausente em `cfg` quer dizer
// os quatro ligados.
import { View } from "react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { tiposAtivos } from "@partilhado/utils/dados/montarDefinicoes";
import type { TipoNotificacao } from "@partilhado/utils/dados/notificacoes";
import BottomSheet from "../../componentes/BottomSheet";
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
  return (
    <BottomSheet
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
      </View>
    </BottomSheet>
  );
}
