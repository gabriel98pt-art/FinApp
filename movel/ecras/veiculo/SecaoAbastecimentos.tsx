// Aba Abastecimentos do Veículo: o «+» (abre o registo rápido), a nota do tipo de veículo, a lista
// (com Editar e Apagar) e os locais de abastecimento (pílulas com menu e o campo para registar um
// novo, P8d).
import { View } from "react-native";
import { Fuel, Plus, Zap } from "lucide-react-native";
import type { TipoVeiculo } from "@partilhado/types";
import {
  TITULO_SECAO,
  notaDoTipoVeiculo,
  type LinhaVeiculo,
  type Vazio,
} from "@partilhado/utils/tvde-e-veiculo/textosVeiculo";
import Botao from "../../componentes/Botao";
import { espaco, letra, useTema, icones } from "../../tema";
import CabecalhoSecao from "../CabecalhoSecao";
import BlocoLocais from "./BlocoLocais";
import ListaVeiculo, { type AcoesDaLista } from "./ListaVeiculo";
import Texto from "../../componentes/Texto";
import { adaptarAoIdioma } from "../../idioma/idioma";

export default function SecaoAbastecimentos({
  linhas,
  vazio,
  carregado,
  tipoVeiculo,
  locais,
  aoRenomearLocal,
  aoApagarLocal,
  aoRegistarLocal,
  acoes,
  aoNovo,
}: {
  linhas: LinhaVeiculo[];
  vazio: Vazio;
  carregado: boolean;
  tipoVeiculo: TipoVeiculo;
  locais: string[];
  aoRenomearLocal: (nome: string) => void;
  aoApagarLocal: (nome: string) => void;
  aoRegistarLocal: (nome: string) => Promise<boolean>;
  acoes: AcoesDaLista;
  aoNovo: () => void;
}) {
  const tema = useTema();
  const eletrico = tipoVeiculo === "eletrico";
  return (
    <View style={{ gap: espaco.bloco }}>
      <CabecalhoSecao titulo={eletrico ? "Carregamentos" : TITULO_SECAO.cargas}>
        {/* Só o «+», ao lado do título que já diz do que se trata. */}
        <Botao
          variante="secundario"
          tamanho="pequeno"
          soIcone
          accessibilityLabel={adaptarAoIdioma(
            eletrico ? "Registar carregamento" : "Registar abastecimento",
          )}
          aoTocar={aoNovo}
        >
          <Plus size={icones.medio} color={tema.texto} />
        </Botao>
      </CabecalhoSecao>
      {/* A motorização decide os campos do registo: aqui só se lê (escolhe-se em Definições). */}
      <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
        {notaDoTipoVeiculo(tipoVeiculo)}
      </Texto>
      <ListaVeiculo
        linhas={linhas}
        vazio={vazio}
        carregado={carregado}
        acoes={acoes}
        Icone={tipoVeiculo === "combustao" ? Fuel : Zap}
      />
      <BlocoLocais
        locais={locais}
        aoRenomear={aoRenomearLocal}
        aoApagar={aoApagarLocal}
        aoRegistar={aoRegistarLocal}
      />
    </View>
  );
}
