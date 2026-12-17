// A folha «Contas e cartões» das Definições (P9f), porte de `pages/definicoes/FolhaContasCartoes.tsx`.
// Uma linha por conta ou cartão, um botão de 44 que abre o menu (Registar método, Renomear, Apagar);
// em dois grupos (Contas e Cartões de crédito; um grupo vazio não aparece); nos cartões de crédito,
// por baixo, os dois dias da fatura; no fim, o campo do nome, o tipo e «Registar». Quem decide e
// grava são `registo/registarContas.ts` e `registo/acoesContas.ts`; aqui só se mostra e se pede.
// O campo do nome só se esvazia quando o pedido seguiu: numa recusa o texto fica para corrigir.
//
// Diferenças para a web, de propósito (a web não muda): um menu por linha em vez de três botões
// pequenos; os dias da fatura gravam ao sair do campo (não a cada tecla) e só se mudaram, e fora de
// 1 a 31 recusam em vez de apagar o dia em silêncio; o aviso de apagar diz que os pagamentos de
// fatura, o saldo inicial e a fatura manual também se apagam; todas as ações só com rede.
import { useEffect, useRef, useState } from "react";
import { Keyboard, Pressable, Text, View } from "react-native";
import { MoreHorizontal, Pencil, Trash2, Wallet } from "lucide-react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import type { TipoCartao } from "@partilhado/types";
import {
  localizarMetodo,
  nomeAtualDoMetodo,
} from "@partilhado/utils/cartoes-e-parcelas/instituicoes";
import Botao from "../../componentes/Botao";
import EcraSobreposto from "../../componentes/EcraSobreposto";
import CampoTexto from "../../componentes/CampoTexto";
import CabecalhoSecao from "../CabecalhoSecao";
import { CorpoRenomear } from "../../componentes/FolhaRenomear";
import MenuAcoesItem, { type AcaoItem } from "../../componentes/MenuAcoesItem";
import Segmentado from "../../componentes/Segmentado";
import { useLetraGrande } from "../../componentes/useLetraGrande";
import {
  excluirContaOuCartao,
  guardarDiaComAviso,
  registarContaComAviso,
} from "../../registo/acoesContas";
import { agruparContasECartoes } from "../../registo/agruparContas";
import { renomearConta, type CampoDiaFatura } from "../../registo/registarContas";
import { alvo, espaco, letra, raio, useTema, icones } from "../../tema";
import { CorpoRegistarMetodo, OPCOES_TIPO_CONTA } from "./FolhaRegistarMetodo";
import TituloGrupo from "../../componentes/TituloGrupo";
import Toque from "../../componentes/Toque";
import Texto from "../../componentes/Texto";
import { adaptarAoIdioma } from "../../idioma/idioma";

/** Um dia da fatura: o texto fica no campo enquanto se escreve e grava-se ao sair dele. Vazio apaga
 *  o dia. Numa recusa, ou com a trava ocupada, o campo volta ao valor da conta. */
function CampoDia({
  id,
  nome,
  campo,
  valor,
}: {
  id: string;
  nome: string;
  campo: CampoDiaFatura;
  valor: number | undefined;
}) {
  const tema = useTema();
  // `null`: mostra o que a conta tem. Só há texto próprio enquanto se escreve e se grava.
  const [texto, setTexto] = useState<string | null>(null);
  const guardado = valor === undefined ? "" : String(valor);
  const fecho = campo === "fechamento";
  // O texto escrito que ainda não foi entregue. Sai daqui ao começar a entrega (sair do campo e
  // fechar a folha não o entregam duas vezes).
  const pendente = useRef<string | null>(null);

  async function sair() {
    const enviado = pendente.current;
    if (enviado === null) return;
    pendente.current = null;
    // Sem mudança não há pedido (nem aviso de rede).
    if (enviado.trim() !== guardado) await guardarDiaComAviso(id, campo, enviado);
    // Só limpa se a pessoa não escreveu mais entretanto.
    setTexto((atual) => (atual === enviado ? null : atual));
  }

  // Fechar a folha com o teclado aberto (arrastar, ou o «fechar» do cabeçalho) desmonta o campo, e o
  // `onEndEditing` pode já não chegar a JS: o dia escrito grava-se aqui, ao desmontar.
  const sairRef = useRef(sair);
  useEffect(() => {
    sairRef.current = sair;
  });
  useEffect(() => () => void sairRef.current(), []);

  return (
    <View style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: espaco.medio }}>
      {/* O nome acessível do campo é o completo (rotulo do CampoTexto); este é só o rótulo à vista. */}
      <Texto
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ color: tema.textoSuave, fontSize: letra.corpo }}
      >
        {fecho ? "fecha dia" : "vence dia"}
      </Texto>
      <CampoTexto
        rotulo={
          fecho
            ? `Dia de fechamento da fatura de ${nome}, vazio é o último dia do mês`
            : `Dia de vencimento da fatura de ${nome}`
        }
        rotuloOculto
        placeholder={fecho ? "fim do mês" : "1 a 31"}
        keyboardType="number-pad"
        maxLength={2}
        value={texto ?? guardado}
        onChangeText={(t) => {
          pendente.current = t;
          setTexto(t);
        }}
        onEndEditing={() => void sair()}
      />
    </View>
  );
}

/** Uma conta ou cartão: o nome e o tipo, o botão do menu e, no crédito, os dois dias. */
function LinhaConta({ id }: { id: string }) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  const cfg = useCfgStore((s) => s.cfg);
  const [menuAberto, setMenuAberto] = useState(false);
  const nome = nomeAtualDoMetodo(cfg, id);
  const instituicao = localizarMetodo(cfg, id)?.instituicao;
  const metodo = localizarMetodo(cfg, id)?.metodo;
  const credito = metodo?.tipo === "credito";
  // Registar método e Renomear são formulários: aparecem dentro da mesma folha do menu, sem
  // fechá-la e abrir outra por baixo. Sem instituição (a conta foi apagada noutro aparelho) só resta
  // Apagar.
  const acoes: AcaoItem[] = [];
  if (instituicao) {
    acoes.push(
      {
        rotulo: "Registar método",
        Icone: Wallet,
        passo: {
          titulo: `Registar método em ${instituicao.nome}`,
          corpo: ({ aoFechar }) => (
            <CorpoRegistarMetodo instituicaoId={instituicao.id} aoFechar={aoFechar} />
          ),
        },
      },
      {
        rotulo: "Renomear",
        Icone: Pencil,
        passo: {
          titulo: `Renomear ${instituicao.nome}`,
          corpo: ({ aoFechar, aoAlterar }) => (
            <CorpoRenomear
              nomeAtual={instituicao.nome}
              aviso="O nome novo aparece em tudo, no que já está registado também."
              aoFechar={aoFechar}
              aoAlterar={aoAlterar}
              aoConfirmar={(uid, _de, para, avisar) => renomearConta(uid, id, para, avisar)}
            />
          ),
        },
      },
    );
  }
  acoes.push({
    rotulo: "Apagar",
    Icone: Trash2,
    aoTocar: () => void excluirContaOuCartao(id),
    tom: "perigo",
  });
  return (
    <View style={{ borderRadius: raio.pequeno, backgroundColor: tema.superficie2 }}>
      <Toque
        resposta="fundo"
        accessibilityRole="button"
        accessibilityLabel={`Ações de ${nome}`}
        accessibilityHint={adaptarAoIdioma("Abre as ações")}
        onPress={() => setMenuAberto(true)}
        style={{
          minHeight: alvo,
          flexDirection: "row",
          alignItems: "center",
          gap: espaco.bloco,
          paddingHorizontal: espaco.bloco,
          paddingVertical: espaco.pequeno,
        }}
      >
        <View style={{ flex: 1 }}>
          <Text style={{ color: tema.texto, fontSize: letra.titulo }}>{nome}</Text>
          <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
            {credito ? "crédito" : "conta"}
          </Texto>
        </View>
        <MoreHorizontal size={icones.pequeno} color={tema.textoSuave} />
      </Toque>
      {/* Só o cartão de crédito tem fatura. */}
      {credito ? (
        <View
          style={{
            flexDirection: letraGrande ? "column" : "row",
            gap: espaco.medio,
            paddingHorizontal: espaco.bloco,
            paddingBottom: espaco.bloco,
          }}
        >
          <CampoDia id={id} nome={nome} campo="fechamento" valor={metodo?.diaFechamentoFatura} />
          <CampoDia id={id} nome={nome} campo="vencimento" valor={metodo?.diaVencimentoFatura} />
        </View>
      ) : null}
      <MenuAcoesItem
        aberta={menuAberto}
        aoFechar={() => setMenuAberto(false)}
        titulo={nome}
        acoes={acoes}
      />
    </View>
  );
}

export default function FolhaContasCartoes({
  aberta,
  aoFechar,
}: {
  aberta: boolean;
  aoFechar: () => void;
}) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  const cfg = useCfgStore((s) => s.cfg);
  const grupos = agruparContasECartoes(cfg);
  const [nome, setNome] = useState("");
  const [tipo, setTipo] = useState<TipoCartao>("credit");
  const [registando, setRegistando] = useState(false);

  async function registar() {
    if (registando) return;
    setRegistando(true);
    try {
      if (await registarContaComAviso(nome, tipo)) setNome("");
    } finally {
      setRegistando(false);
    }
  }

  return (
    <EcraSobreposto
      tituloFixo
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Contas e cartões"
      tamanho="grande"
    >
      <Pressable
        accessible={false}
        onPress={Keyboard.dismiss}
        style={{ gap: espaco.secao, paddingBottom: espaco.margem }}
      >
        <View style={{ gap: espaco.medio }}>
          <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
            Cada conta ou cartão fica disponível em Transações, Registo Rápido e nos filtros por
            conta.
          </Texto>
          {[
            { titulo: "Contas", ids: grupos.contas },
            { titulo: "Cartões de crédito", ids: grupos.cartoes },
          ].map(({ titulo, ids }) =>
            ids.length === 0 ? null : (
              <View key={titulo} style={{ gap: espaco.medio }}>
                <TituloGrupo titulo={titulo} />
                {ids.map((id) => (
                  <LinhaConta key={id} id={id} />
                ))}
              </View>
            ),
          )}
        </View>

        {/* O formulário Adicionar é um bloco à parte da lista: título, e espaço entre as peças. */}
        <View style={{ gap: espaco.margem }}>
          <CabecalhoSecao titulo="Adicionar" />
          <View style={{ flexDirection: "row" }}>
            <CampoTexto
              rotulo="Nome da conta ou cartão"
              rotuloOculto
              placeholder="Nome (ex. AB Gold)"
              value={nome}
              onChangeText={setNome}
              editable={!registando}
            />
          </View>
          <View
            style={{
              flexDirection: letraGrande ? "column" : "row",
              alignItems: letraGrande ? "stretch" : "center",
              justifyContent: "space-between",
              gap: espaco.margem,
            }}
          >
            <Segmentado
              rotulo="Tipo"
              estilo="pilulas"
              alto
              opcoes={OPCOES_TIPO_CONTA}
              valor={tipo}
              aoMudar={setTipo}
            />
            <Botao variante="neutro" carregando={registando} aoTocar={() => void registar()}>
              Registar
            </Botao>
          </View>
        </View>
      </Pressable>
    </EcraSobreposto>
  );
}
