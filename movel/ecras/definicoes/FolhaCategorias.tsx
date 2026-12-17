// A folha das categorias de despesa e das fontes de receita (P9e), porte de
// `pages/definicoes/FolhaCategorias.tsx`: serve as duas listas (`lista`). Cada item mostra a bolha
// e o nome e é um botão de 44 que abre um menu (Ícone, Cor, Renomear, Apagar), como as pílulas dos
// locais do Veículo; por baixo, o campo do nome novo e «Registar». Quem decide e grava são
// `registo/registarCategorias.ts` e `registo/acoesCategorias.ts`; aqui só se mostra e se pede.
// O campo só se esvazia quando o pedido seguiu: numa recusa o texto fica para corrigir.
//
// Diferenças para a web, de propósito (a web não muda): um menu por item em vez de quatro botões
// pequenos; o campo das fontes diz «Nova fonte…»; criar recusa `. # $ [ ] /`; apagar o último
// recusa; criar, apagar e renomear só com rede. O ícone e a cor vão pela caixa de saída.
import { useRef, useState } from "react";
import { Text, View } from "react-native";
import { MoreHorizontal, Palette, Pencil, Shapes, Trash2 } from "lucide-react-native";
import { useCfgStore } from "@partilhado/stores/cfgStore";
import { corDaCategoriaVisual } from "@partilhado/utils/interface/categoriaVisual";
import Botao from "../../componentes/Botao";
import EcraSobreposto from "../../componentes/EcraSobreposto";
import CampoTexto from "../../componentes/CampoTexto";
import CategoriaBolha from "../../componentes/CategoriaBolha";
import FolhaRenomear from "../../componentes/FolhaRenomear";
import MenuAcoesItem from "../../componentes/MenuAcoesItem";
import SeletorCor from "../../componentes/SeletorCor";
import SeletorIcone from "../../componentes/SeletorIcone";
import { excluirItem, registarItemComAviso } from "../../registo/acoesCategorias";
import {
  escolherCorCategoria,
  escolherIconeCategoria,
  grelhaDa,
  renomearItem,
  type ListaItens,
} from "../../registo/registarCategorias";
import { alvo, espaco, letra, raio, useTema, icones } from "../../tema";
import { useAlteracao } from "./useAlteracao";
import Toque from "../../componentes/Toque";
import { adaptarAoIdioma } from "../../idioma/idioma";

/** O item escolhido para uma folha e se ela está aberta. Fechar guarda o nome: o título não salta
 *  para o genérico enquanto a folha ainda sai. */
function useAlvo() {
  const [alvo, setAlvo] = useState({ nome: "", aberto: false });
  return {
    ...alvo,
    abrir: (nome: string) => setAlvo({ nome, aberto: true }),
    fechar: () => setAlvo((a) => ({ ...a, aberto: false })),
  };
}

/** Uma linha: a bolha, o nome e as reticências, tudo um botão de 44 que abre o menu do item. */
function LinhaItem({
  nome,
  aoIcone,
  aoCor,
  aoRenomear,
  aoApagar,
}: {
  nome: string;
  aoIcone: () => void;
  aoCor: () => void;
  aoRenomear: () => void;
  aoApagar: () => void;
}) {
  const tema = useTema();
  const [menuAberto, setMenuAberto] = useState(false);
  return (
    <>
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
          borderRadius: raio.pequeno,
          backgroundColor: tema.superficie2,
        }}
      >
        <CategoriaBolha categoria={nome} />
        <Text style={{ flex: 1, color: tema.texto, fontSize: letra.titulo }}>{nome}</Text>
        <MoreHorizontal size={icones.pequeno} color={tema.textoSuave} />
      </Toque>
      <MenuAcoesItem
        aberta={menuAberto}
        aoFechar={() => setMenuAberto(false)}
        titulo={nome}
        acoes={[
          { rotulo: "Ícone", Icone: Shapes, aoTocar: aoIcone },
          { rotulo: "Cor", Icone: Palette, aoTocar: aoCor },
          { rotulo: "Renomear", Icone: Pencil, aoTocar: aoRenomear },
          { rotulo: "Apagar", Icone: Trash2, aoTocar: aoApagar, tom: "perigo" },
        ]}
      />
    </>
  );
}

export default function FolhaCategorias({
  aberta,
  aoFechar,
  titulo,
  lista,
}: {
  aberta: boolean;
  aoFechar: () => void;
  titulo: string;
  lista: ListaItens;
}) {
  const cfg = useCfgStore((s) => s.cfg);
  const itens = cfg[lista];
  const [texto, setTexto] = useState("");
  const [registando, setRegistando] = useState(false);
  // Um segundo toque antes de o primeiro acabar não pede outra vez.
  const emCurso = useRef(false);
  // O item cujo ícone, cor ou nome se está a escolher (uma folha de cada vez: o menu sai antes).
  const iconeDe = useAlvo();
  const corDe = useAlvo();
  const renomeando = useAlvo();
  const icone = useAlteracao();
  const cor = useAlteracao();
  const fontes = lista === "fontesReceita";

  async function registar() {
    if (emCurso.current) return;
    emCurso.current = true;
    setRegistando(true);
    try {
      if (await registarItemComAviso(lista, texto)) setTexto("");
    } finally {
      emCurso.current = false;
      setRegistando(false);
    }
  }

  // Cores que já pertencem a OUTRO item desta mesma lista: avisa no seletor sem impedir repetir.
  const coresEmUso = itens.filter((i) => i !== corDe.nome).map((i) => corDaCategoriaVisual(cfg, i));

  return (
    <EcraSobreposto aberta={aberta} aoFechar={aoFechar} titulo={titulo} tamanho="grande">
      <View style={{ gap: espaco.medio, paddingBottom: espaco.margem }}>
        {itens.map((nome) => (
          <LinhaItem
            key={nome}
            nome={nome}
            aoIcone={() => iconeDe.abrir(nome)}
            aoCor={() => corDe.abrir(nome)}
            aoRenomear={() => renomeando.abrir(nome)}
            aoApagar={() => void excluirItem(lista, nome)}
          />
        ))}
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: espaco.medio }}>
          <CampoTexto
            rotulo={`Registar em ${titulo}`}
            rotuloOculto
            placeholder={fontes ? "Nova fonte…" : "Nova categoria…"}
            value={texto}
            onChangeText={setTexto}
            editable={!registando}
          />
          <Botao
            variante="neutro"
            tamanho="pequeno"
            carregando={registando}
            aoTocar={() => void registar()}
          >
            Registar
          </Botao>
        </View>
      </View>

      <SeletorIcone
        aberta={iconeDe.aberto}
        aoFechar={iconeDe.fechar}
        titulo={`Ícone de ${iconeDe.nome}`}
        valor={cfg.categoriaIcone?.[iconeDe.nome] ?? ""}
        aoEscolher={(i) => {
          const nome = iconeDe.nome;
          iconeDe.fechar();
          void icone.alterar((uid) => escolherIconeCategoria(uid, lista, nome, i));
        }}
      />
      <SeletorCor
        aberta={corDe.aberto}
        aoFechar={corDe.fechar}
        titulo={`Cor de ${corDe.nome}`}
        // A cor RESOLVIDA (escolha, semântica do nome ou paleta), não só a guardada: a maioria
        // nunca teve uma cor escolhida e mesmo assim mostra uma em todo o app.
        valor={corDaCategoriaVisual(cfg, corDe.nome)}
        coresEmUso={coresEmUso}
        // Só as fontes de receita têm o verde na grelha: "verde é de receita".
        cores={grelhaDa(lista)}
        aoEscolher={(c) => {
          const nome = corDe.nome;
          corDe.fechar();
          void cor.alterar((uid) => escolherCorCategoria(uid, lista, nome, c));
        }}
      />
      <FolhaRenomear
        aberta={renomeando.aberto}
        nomeAtual={renomeando.nome}
        aoFechar={renomeando.fechar}
        aviso={
          fontes
            ? "Receitas e o ícone/cor seguem para o nome novo."
            : "Lançamentos, orçamento e o ícone/cor seguem para o nome novo."
        }
        aoConfirmar={(uid, de, para, avisar) => renomearItem(uid, lista, de, para, avisar)}
      />
    </EcraSobreposto>
  );
}
