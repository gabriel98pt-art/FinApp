// «Transferências entre contas» (P5e): a lista do mês mostrado, com o «+» para registar, em Cartões.
// Porte da secção de `pages/Cartoes.tsx` (`LinhaTransferencia`): cada linha é «{de} ⇄ {para}», a
// descrição, a nota e o dia, e o valor; tocar abre o menu Editar e Apagar. Aqui só se desenha: a
// folha, a pergunta e a escrita são do ecrã (`FolhaTransferencia`, `registo/registarTransferencias`).
// Nomes pelo nome atual da conta; a mais recente primeiro; modo discreto mostra `••••`.
import { View } from "react-native";
import { ArrowLeftRight, Plus } from "lucide-react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { useTransferenciasStore } from "@partilhado/stores/lancamentosStore";
import { useMesVisivelStore } from "@partilhado/stores/mesVisivelStore";
import type { Id } from "@partilhado/types";
import { nomeAtualDoMetodo } from "@partilhado/utils/cartoes-e-parcelas/instituicoes";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { doMes, ordenarPorDataDesc, rotuloMes } from "@partilhado/utils/lancamentos/calculos";
import AvisoDados from "../componentes/AvisoDados";
import { estiloVidro } from "../componentes/base";
import Botao from "../componentes/Botao";
import EstadoVazio from "../componentes/EstadoVazio";
import ItemComMenu from "../componentes/ItemComMenu";
import { VALOR_DISCRETO } from "../componentes/KpiCard";
import { espaco, useTema, icones } from "../tema";
import CabecalhoSecao from "./CabecalhoSecao";
import { adaptarAoIdioma } from "../idioma/idioma";

export default function SecaoTransferencias({
  aoNova,
  aoEditar,
  aoApagar,
}: {
  aoNova: () => void;
  aoEditar: (id: Id) => void;
  aoApagar: (id: Id) => void;
}) {
  const tema = useTema();
  const cfg = useCfgStore((s) => s.cfg);
  const itens = useTransferenciasStore((s) => s.itens);
  const erro = useTransferenciasStore((s) => s.erro);
  const mes = useMesVisivelStore((s) => s.mes);
  const noMes = ordenarPorDataDesc(doMes(itens, mes));
  const nomeDe = (id: string) => nomeAtualDoMetodo(cfg, id);

  return (
    <View style={{ gap: espaco.bloco }}>
      <CabecalhoSecao titulo="Transferências entre contas">
        {/* Só o «+», ao lado do título que já diz do que se trata. */}
        <Botao
          variante="secundario"
          tamanho="pequeno"
          soIcone
          accessibilityLabel={adaptarAoIdioma("Registar transferência")}
          aoTocar={aoNova}
        >
          <Plus size={icones.medio} color={tema.texto} />
        </Botao>
      </CabecalhoSecao>

      {erro && noMes.length > 0 && <AvisoDados />}
      {erro && noMes.length === 0 ? (
        <AvisoDados />
      ) : noMes.length === 0 ? (
        <EstadoVazio
          Icone={ArrowLeftRight}
          mensagem={`Nenhuma transferência em ${rotuloMes(mes)}`}
          sub="Toque em + para registar."
        />
      ) : (
        <View
          style={[
            estiloVidro(tema),
            { paddingHorizontal: espaco.margem, paddingVertical: espaco.fino },
          ]}
        >
          {noMes.map((t, i) => (
            <ItemComMenu
              key={t.id}
              fio={i > 0}
              edicaoDireta
              nome={`${nomeDe(t.de)} ⇄ ${nomeDe(t.para)}`}
              detalhe={[t.descricao, t.nota, `${t.data.slice(8, 10)}/${t.data.slice(5, 7)}`]
                .filter(Boolean)
                .join(" · ")}
              valor={cfg.modoDiscreto ? VALOR_DISCRETO : formatMoney(t.valor, cfg.currency)}
              aoEditar={() => aoEditar(t.id)}
              aoExcluir={() => aoApagar(t.id)}
            />
          ))}
        </View>
      )}
    </View>
  );
}
