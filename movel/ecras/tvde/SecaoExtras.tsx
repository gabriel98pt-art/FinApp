// Aba Extras do TVDE (P8e: a gravar): a conta destino da receita e a fonte (dois seletores, como na
// web), a Segurança Social por mês de pagamento (mês, valor e «Guardar») e as despesas do TVDE
// (valor, descrição e «Registar», com apagar em cada linha). As frases são as da web. Nada aqui
// regista a receita nas finanças (P8f). Quem valida e grava é `registo/registarTvde.ts`.
import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { X } from "lucide-react-native";
import type { ConfigConta, DadosTvde } from "@partilhado/types";
import {
  extrasDoTvde,
  type Formatadores,
  type ItemExtra,
} from "@partilhado/utils/tvde-e-veiculo/textosTvde";
import { nomeAtualDoMetodo } from "@partilhado/utils/cartoes-e-parcelas/instituicoes";
import Botao from "../../componentes/Botao";
import Seletor from "../../componentes/Seletor";
import { estiloVidro, numeros } from "../../componentes/base";
import { useLetraGrande } from "../../componentes/useLetraGrande";
import { dizer, uidAtual } from "../../registo/acoesVeiculo";
import { excluirDespesaTvde } from "../../registo/acoesTvde";
import { escolherContaDestino, escolherFonte } from "../../registo/registarTvde";
import type { ResultadoRegisto } from "../../registo/registarLancamento";
import { altura, espaco, letra, peso, useTema } from "../../tema";
import { FormDespesaTvde, FormSegSocial } from "./FormulariosExtras";
import { usePedidoUnico } from "./usePedidoUnico";
import Texto from "../../componentes/Texto";

function Bloco({
  testID,
  titulo,
  nota,
  children,
}: {
  testID: string;
  titulo: string;
  nota: string;
  children?: ReactNode;
}) {
  const tema = useTema();
  return (
    <View
      testID={testID}
      style={[
        estiloVidro(tema),
        { paddingHorizontal: espaco.margem, paddingVertical: espaco.lista, gap: espaco.medio },
      ]}
    >
      <Texto
        accessibilityRole="header"
        style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.forte }}
      >
        {titulo}
      </Texto>
      <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>{nota}</Texto>
      {children}
    </View>
  );
}

/** Uma linha «nome ... valor» (a escolha atual, um mês de Seg. Social, uma despesa). */
function LinhaExtra({ nome, valor, lido }: { nome: string; valor: string; lido: string }) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  return (
    <View
      accessible
      accessibilityLabel={`${nome}, ${lido}`}
      style={{
        // Com letra muito grande o valor fica por baixo do nome.
        flexDirection: letraGrande ? "column" : "row",
        alignItems: letraGrande ? "flex-start" : "center",
        justifyContent: "space-between",
        gap: espaco.bloco,
        minHeight: altura.linhaCompacta,
      }}
    >
      <Text style={{ flex: letraGrande ? undefined : 1, color: tema.texto, fontSize: letra.corpo }}>
        {nome}
      </Text>
      <Text
        style={{
          color: tema.texto,
          fontSize: letra.corpo,
          fontWeight: peso.medio,
          ...numeros,
        }}
      >
        {valor}
      </Text>
    </View>
  );
}

const lista = (itens: ItemExtra[], testID: string) => (
  <View testID={testID} style={{ gap: espaco.pequeno }}>
    {itens.map((i) => (
      <LinhaExtra key={i.id} nome={i.nome} valor={i.valor} lido={i.valorLido} />
    ))}
  </View>
);

export default function SecaoExtras({
  dados,
  cfgConta,
  formatadores,
}: {
  dados: DadosTvde;
  cfgConta: Pick<ConfigConta, "contasCartoes" | "instituicoes" | "fontesReceita">;
  formatadores: Formatadores;
}) {
  const tema = useTema();
  const e = extrasDoTvde({ dados, cfgConta, formatadores });
  const { emCurso, correr } = usePedidoUnico();
  const { contasCartoes, instituicoes, fontesReceita } = cfgConta;

  // Uma conta guardada que já foi apagada não conta como escolhida: o seletor diz «Escolher conta…»
  // (a web mostrava a primeira da lista, o que engana).
  const contaAtual = dados.cfg.contaReceita;
  const contaValida =
    contaAtual !== undefined && contasCartoes.includes(contaAtual) ? contaAtual : "";
  // A fonte atual entra na lista mesmo que já não exista nas fontes (senão o seletor ficava sem
  // seleção visível), como na web.
  const fonteAtual = dados.cfg.fonteReceita ?? "TVDE";
  const opcoesFonte = fontesReceita.includes(fonteAtual)
    ? fontesReceita
    : [...fontesReceita, fonteAtual];

  function escolher(pedido: (uid: string) => Promise<ResultadoRegisto>) {
    void correr(async () => {
      const uid = uidAtual();
      if (uid) dizer(await pedido(uid));
    });
  }

  return (
    <View style={{ gap: espaco.bloco }}>
      <Bloco testID="tvde-conta" titulo={e.conta.titulo} nota={e.conta.nota}>
        {e.conta.aviso !== undefined ? (
          <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>{e.conta.aviso}</Texto>
        ) : (
          <Seletor
            variante="inline"
            rotulo={e.conta.titulo}
            valor={contaValida}
            opcoes={contasCartoes}
            rotuloOpcao={(id) => nomeAtualDoMetodo({ instituicoes }, id)}
            semEscolha="Escolher conta…"
            desativado={emCurso}
            aoMudar={(conta) => escolher((uid) => escolherContaDestino(uid, conta))}
          />
        )}
      </Bloco>
      <Bloco testID="tvde-fonte" titulo={e.fonte.titulo} nota={e.fonte.nota}>
        <Seletor
          variante="inline"
          rotulo={e.fonte.titulo}
          valor={fonteAtual}
          opcoes={opcoesFonte}
          desativado={emCurso}
          aoMudar={(fonte) => escolher((uid) => escolherFonte(uid, fonte))}
        />
      </Bloco>
      <Bloco testID="tvde-seg" titulo={e.segSocial.titulo} nota={e.segSocial.nota}>
        <FormSegSocial />
        {lista(e.segSocial.itens, "tvde-seg-lista")}
      </Bloco>
      <Bloco testID="tvde-despesas" titulo={e.despesas.titulo} nota={e.despesas.nota}>
        <FormDespesaTvde />
        <View testID="tvde-despesas-lista" style={{ gap: espaco.pequeno }}>
          {e.despesas.itens.map((i) => (
            <View
              key={i.id}
              style={{ flexDirection: "row", alignItems: "center", gap: espaco.medio }}
            >
              <View style={{ flex: 1 }}>
                <LinhaExtra nome={i.nome} valor={i.valor} lido={i.valorLido} />
              </View>
              <Botao
                variante="perigo"
                tamanho="pequeno"
                soIcone
                accessibilityLabel={`Apagar ${dados.despesas.find((d) => d.id === i.id)?.descricao ?? ""}`}
                aoTocar={() => void excluirDespesaTvde(i.id)}
              >
                <X size={16} color={tema.vermelho} />
              </Botao>
            </View>
          ))}
        </View>
      </Bloco>
    </View>
  );
}
