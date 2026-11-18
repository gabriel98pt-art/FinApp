// Ações em massa sobre todas as linhas (porte de `ImportacaoToolbar`), à vista: «Aceitar
// auto-classificadas» (a que se usa quase sempre, secundário), o par de recurso «Marcar tudo p/
// importar» e «Marcar tudo p/ pular» (neutros, pequenos) e a conta de todas as linhas no fim. Os
// textos são os da web.
import { View } from "react-native";
import type { ConfigConta } from "@partilhado/types";
import { nomeAtualDoMetodo } from "@partilhado/utils/cartoes-e-parcelas/instituicoes";
import Botao from "../componentes/Botao";
import Seletor from "../componentes/Seletor";
import { espaco } from "../tema";
import { adaptarAoIdioma } from "../idioma/idioma";

export default function AcoesEmMassa({
  cfg,
  contaEmMassa,
  aoAceitarAutoClassificadas,
  aoMarcarTodas,
  aoMarcarContaParaTodas,
}: {
  cfg: ConfigConta;
  contaEmMassa: string;
  aoAceitarAutoClassificadas: () => void;
  aoMarcarTodas: (acao: "import" | "skip") => void;
  aoMarcarContaParaTodas: (conta: string) => void;
}) {
  return (
    <View
      accessibilityLabel={adaptarAoIdioma("Ações em todas as linhas")}
      style={{ gap: espaco.medio }}
    >
      <Botao variante="secundario" tamanho="normal" aoTocar={aoAceitarAutoClassificadas}>
        Aceitar auto-classificadas
      </Botao>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: espaco.medio }}>
        <Botao variante="neutro" tamanho="pequeno" aoTocar={() => aoMarcarTodas("import")}>
          Marcar tudo p/ importar
        </Botao>
        <Botao variante="neutro" tamanho="pequeno" aoTocar={() => aoMarcarTodas("skip")}>
          Marcar tudo p/ pular
        </Botao>
      </View>
      <Seletor
        variante="inline"
        rotulo="Conta de todas as linhas"
        valor={contaEmMassa}
        opcoes={cfg.contasCartoes}
        rotuloOpcao={(c) => nomeAtualDoMetodo(cfg, c)}
        rotuloVazio="Conta de todas…"
        aviso="Nenhuma conta guardada — as contas vêm de Definições."
        aoMudar={aoMarcarContaParaTodas}
      />
    </View>
  );
}
