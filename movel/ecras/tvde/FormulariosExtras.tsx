// Os dois formulários da aba Extras do TVDE (P8e): a Segurança Social de um mês de pagamento e uma
// despesa do TVDE. Cada um tem o seu botão neutro (o primário do ecrã não existe aqui: nada se
// guarda por obrigação). O campo só se esvazia quando o pedido seguiu (pedido ou guardado no
// telemóvel); numa recusa o texto fica para a pessoa corrigir e o toast diz porquê. O valor que se
// escreve mostra-se sempre, também no modo discreto. Quem valida e grava é `registo/registarTvde.ts`.
import { useState } from "react";
import { View } from "react-native";
import { mesAtual } from "@partilhado/utils/lancamentos/calculos";
import { MAX_DESCRICAO_DESPESA_TVDE } from "@partilhado/utils/tvde-e-veiculo/montarSemanaTvde";
import Botao from "../../componentes/Botao";
import CampoTexto from "../../componentes/CampoTexto";
import CampoValorDestaque from "../../componentes/CampoValorDestaque";
import SeletorMes from "../../componentes/SeletorMes";
import { dizer, uidAtual } from "../../registo/acoesVeiculo";
import { criarDespesaTvde, definirSegSocial } from "../../registo/registarTvde";
import type { ResultadoRegisto } from "../../registo/registarLancamento";
import { espaco } from "../../tema";
import CampoEuros from "./CampoEuros";
import { usePedidoUnico } from "./usePedidoUnico";

/** Diz o resultado e devolve se o pedido seguiu (o campo pode esvaziar-se). */
function seguiu(r: ResultadoRegisto): boolean {
  dizer(r);
  return r.estado === "pedido" || r.estado === "guardado";
}

export function FormSegSocial() {
  // Por omissão o mês de hoje (a web faz o mesmo).
  const [mes, setMes] = useState(mesAtual);
  const [valor, setValor] = useState<number | null>(null);
  const { emCurso, correr } = usePedidoUnico();

  function guardar() {
    void correr(async () => {
      const uid = uidAtual();
      if (uid && seguiu(await definirSegSocial(uid, { mes, valor }))) setValor(null);
    });
  }

  return (
    <View style={{ gap: espaco.medio }}>
      <SeletorMes mes={mes} aoMudar={setMes} />
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: espaco.medio }}>
        <CampoEuros
          rotulo="Valor da Segurança Social"
          rotuloOculto
          valor={valor}
          aoMudar={setValor}
          desativado={emCurso}
        />
        <Botao variante="neutro" tamanho="pequeno" carregando={emCurso} aoTocar={guardar}>
          Guardar
        </Botao>
      </View>
    </View>
  );
}

export function FormDespesaTvde() {
  const [valor, setValor] = useState<number | null>(null);
  const [descricao, setDescricao] = useState("");
  const { emCurso, correr } = usePedidoUnico();

  function registar() {
    void correr(async () => {
      const uid = uidAtual();
      if (uid && seguiu(await criarDespesaTvde(uid, { valor, descricao }))) {
        setValor(null);
        setDescricao("");
      }
    });
  }

  return (
    <View style={{ gap: espaco.medio }}>
      <CampoValorDestaque valor={valor} aoMudar={setValor} disabled={emCurso} />
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: espaco.medio }}>
        <CampoTexto
          rotulo="Descrição"
          rotuloOculto
          placeholder="Descrição"
          value={descricao}
          onChangeText={setDescricao}
          editable={!emCurso}
          maxLength={MAX_DESCRICAO_DESPESA_TVDE}
        />
        <Botao variante="neutro" tamanho="pequeno" carregando={emCurso} aoTocar={registar}>
          Registar
        </Botao>
      </View>
    </View>
  );
}
