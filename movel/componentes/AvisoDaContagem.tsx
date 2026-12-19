// Na primeira abertura da v1.2.0 (porte de `src/components/AvisoContagem.tsx`): o aviso da contagem
// nova e, uma única vez, a confirmação das faturas antigas vencidas sem pagamento registado. Montado
// uma vez na casca da app; é o `useContagemDoCartao` que guarda a cópia de segurança e regista os
// débitos automáticos vencidos. Fechar sem confirmar deixa para a próxima abertura.
import { useState } from "react";
import { View } from "react-native";
import { useContagemDoCartao } from "@partilhado/hooks/useContagemDoCartao";
import { useAuthStore } from "@partilhado/stores/authStore";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { mostrarToast } from "@partilhado/stores/toastStore";
import type { IsoDate } from "@partilhado/types";
import type { FaturaPorPagar } from "@partilhado/utils/cartoes-e-parcelas/debitoAutomatico";
import { nomeAtualDoMetodo } from "@partilhado/utils/cartoes-e-parcelas/instituicoes";
import { mensagemDeErroDados } from "@partilhado/utils/dados/erroDados";
import { rotuloMes } from "@partilhado/utils/lancamentos/calculos";
import { formatadoresDaAnalise } from "../ecras/analise/formatadores";
import { fraseComDado } from "../idioma/idioma";
import { espaco, letra, useTema } from "../tema";
import Botao from "./Botao";
import LinhaInterruptor from "./LinhaInterruptor";
import PainelFlutuante from "./PainelFlutuante";
import SeletorData from "./SeletorData";
import Texto from "./Texto";

const chaveDe = (f: FaturaPorPagar) => `${f.cartao}|${f.mes}`;

export default function AvisoDaContagem({ ativo }: { ativo: boolean }) {
  const tema = useTema();
  const uid = useAuthStore((s) => s.sessao?.uid);
  const cfg = useCfgStore((s) => s.cfg);
  const { mostrarAviso, porConfirmar, concluir } = useContagemDoCartao(uid, ativo);
  const [adiado, setAdiado] = useState(false);
  const [excluidas, setExcluidas] = useState<Record<string, boolean>>({});
  const [datas, setDatas] = useState<Record<string, IsoDate>>({});
  const [gravando, setGravando] = useState(false);
  const { exato } = formatadoresDaAnalise(cfg.currency, cfg.modoDiscreto);
  const texto = { color: tema.texto, fontSize: letra.corpo };

  async function confirmar() {
    if (gravando) return;
    setGravando(true);
    try {
      await concluir(
        porConfirmar
          .filter((f) => !excluidas[chaveDe(f)])
          .map((f) => ({ ...f, data: datas[chaveDe(f)] ?? f.data })),
      );
    } catch (err) {
      mostrarToast(mensagemDeErroDados(err, "Não foi possível guardar. Tente de novo."));
    } finally {
      setGravando(false);
    }
  }

  return (
    <PainelFlutuante
      aberta={mostrarAviso && !adiado}
      aoFechar={() => setAdiado(true)}
      titulo="Contagem do cartão"
      tamanho={porConfirmar.length > 0 ? "grande" : "conteudo"}
    >
      <View style={{ gap: espaco.margem, paddingBottom: espaco.margem }}>
        <Texto style={texto}>
          Mudámos a forma de contar o cartão: agora conta quando a fatura é paga
        </Texto>
        {porConfirmar.length > 0 && (
          <>
            <Texto style={texto}>
              Estas faturas já venceram e não têm pagamento registado. As marcadas ficam pagas na
              data indicada. Desmarque as que continuam em aberto.
            </Texto>
            {porConfirmar.map((f) => {
              const chave = chaveDe(f);
              const nome = `${nomeAtualDoMetodo(cfg, f.cartao)} · ${rotuloMes(f.mes)}`;
              return (
                <View key={chave} style={{ gap: espaco.pequeno }}>
                  <LinhaInterruptor
                    titulo={`${nome}, ${exato(f.valor).replace(" ", "\u00a0")}`}
                    ligado={!excluidas[chave]}
                    desativado={gravando}
                    aoAlternar={() => setExcluidas((e) => ({ ...e, [chave]: !e[chave] }))}
                  />
                  {!excluidas[chave] && (
                    <SeletorData
                      rotulo={fraseComDado("Data do pagamento, {}", nome)}
                      valor={datas[chave] ?? f.data}
                      aoMudar={(data) => setDatas((d) => ({ ...d, [chave]: data }))}
                    />
                  )}
                </View>
              );
            })}
          </>
        )}
        <Botao
          variante="primario"
          tamanho="grande"
          carregando={gravando}
          aoTocar={() => void confirmar()}
        >
          {porConfirmar.length > 0 ? "Confirmar" : "Entendi"}
        </Botao>
      </View>
    </PainelFlutuante>
  );
}
