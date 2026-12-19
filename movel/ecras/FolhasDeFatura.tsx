// Os três formulários de escrita do ecrã Cartões (P5d): pagar a fatura (total ou em parte), acertar o
// valor da fatura à mão e ajustar o saldo de uma conta. São os formulários da web
// (`submeterPagamento`, `submeterAjuste` e `submeterSaldo` de `pages/Cartoes.tsx`), com os mesmos
// textos. Cada um só guarda o que a pessoa escreve e entrega-o a quem o mostra: quem decide, grava
// e fecha é o ecrã (`EcraCartoes`), que também garante um só pedido de cada vez (`ocupado`). Não têm
// folha própria: aparecem como passo DENTRO da folha da conta (com seta de voltar), em vez de fechar
// a da conta e abrir outra por baixo. Nascem com os valores iniciais de cada vez que aparecem. Um só
// botão primário por formulário.
import { useState } from "react";
import { Keyboard, Pressable, View } from "react-native";
import type { Cents, IsoDate, YearMonth } from "@partilhado/types";
import { rotuloMes, somarMeses } from "@partilhado/utils/lancamentos/calculos";
import { formatMoney } from "@partilhado/utils/dinheiro/money";
import { numeros } from "../componentes/base";
import Botao from "../componentes/Botao";
import CampoMoeda from "../componentes/CampoMoeda";
import CampoValorDestaque from "../componentes/CampoValorDestaque";
import { VALOR_DISCRETO } from "../componentes/KpiCard";
import Seletor from "../componentes/Seletor";
import SeletorData from "../componentes/SeletorData";
import { espaco, letra, peso, raio, useTema } from "../tema";
import type { FaturaVista } from "../registo/registarFaturas";
import Texto from "../componentes/Texto";
import { adaptarAoIdioma } from "../idioma/idioma";
import { useAlturaDoCampo } from "../componentes/useLetraGrande";

// ---------------------------------------------------------------------------------------------
// Pagar a fatura
// ---------------------------------------------------------------------------------------------

export interface DadosDoPagamento {
  vista: FaturaVista;
  /** Título curto da barra superior do cartão flutuante. */
  titulo: string;
  /** Contexto da fatura (ex.: «Cartão principal · Dezembro 2026»). */
  subtitulo?: string;
  pago: Cents;
  restante: Cents;
  /** As contas de onde o dinheiro pode sair, e as que começam escolhidas. */
  contasDebito: string[];
  valorInicial: Cents;
  deInicial: string;
  dataInicial: IsoDate;
}

export function CorpoPagarFatura({
  dados,
  nomeDe,
  moeda,
  discreto,
  ocupado,
  aoPagar,
}: {
  dados: DadosDoPagamento;
  nomeDe: (id: string) => string;
  moeda: Parameters<typeof formatMoney>[1];
  discreto: boolean;
  /** Um pedido de escrita está a correr (esta ou outra operação): o botão fica desligado. */
  ocupado: boolean;
  aoPagar: (valor: Cents | null, de: string, data: IsoDate, juros: Cents | null) => void;
}) {
  const tema = useTema();
  const [valor, setValor] = useState<Cents | null>(dados.valorInicial);
  const [de, setDe] = useState(dados.deInicial);
  const [data, setData] = useState<IsoDate>(dados.dataInicial);
  const [juros, setJuros] = useState<Cents | null>(null);
  const alturaDoCampo = useAlturaDoCampo();
  const dinheiro = (c: Cents) => (discreto ? VALOR_DISCRETO : formatMoney(c, moeda));

  const colunasResumo = [
    ["Total", dados.vista.devido, tema.texto],
    ["Pago", dados.pago, tema.verde],
    ["Restante", dados.restante, tema.texto],
  ] as const;

  return (
    // O teclado numérico não tem tecla de concluir: um toque no espaço livre fecha-o.
    <Pressable
      accessible={false}
      onPress={Keyboard.dismiss}
      style={{ gap: espaco.margem, paddingBottom: espaco.margem }}
    >
      {dados.subtitulo ? (
        <Texto
          style={{
            color: tema.textoSuave,
            fontSize: letra.rotulo,
            fontWeight: peso.medio,
            textAlign: "center",
          }}
        >
          {dados.subtitulo}
        </Texto>
      ) : null}

      {dados.pago > 0 && (
        <View
          style={{
            backgroundColor: tema.superficie2,
            borderRadius: raio.pequeno,
            paddingVertical: espaco.medio,
            paddingHorizontal: espaco.bloco,
            flexDirection: "row",
            gap: espaco.medio,
          }}
        >
          {colunasResumo.map(([rotulo, quantia, cor]) => (
            <View
              key={rotulo}
              accessible
              accessibilityLabel={`${rotulo}: ${discreto ? "valor oculto" : dinheiro(quantia)}`}
              style={{ flex: 1, gap: espaco.fino }}
            >
              <Texto
                style={{
                  color: tema.textoSuave,
                  fontSize: letra.micro,
                  fontWeight: peso.medio,
                }}
              >
                {rotulo}
              </Texto>
              <Texto
                literal
                numberOfLines={1}
                adjustsFontSizeToFit
                style={{
                  color: quantia === 0 ? tema.textoSuave : cor,
                  fontSize: letra.titulo,
                  fontWeight: peso.forte,
                  ...numeros,
                }}
              >
                {dinheiro(quantia)}
              </Texto>
            </View>
          ))}
        </View>
      )}

      <CampoValorDestaque
        rotulo="Valor (€), pode ser parcial"
        valor={valor}
        aoMudar={setValor}
        disabled={ocupado}
      />

      <SeletorData rotulo="Data do pagamento" valor={data} aoMudar={setData} />

      <View style={{ gap: espaco.rotulo }}>
        <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
          Juros e encargos incluídos no valor (opcional)
        </Texto>
        <View
          style={{
            paddingHorizontal: espaco.bloco,
            borderWidth: 1,
            borderRadius: raio.pequeno,
            borderColor: tema.contorno,
            backgroundColor: tema.superficie2,
          }}
        >
          <CampoMoeda
            valor={juros}
            aoMudar={setJuros}
            accessibilityLabel={adaptarAoIdioma("Juros e encargos")}
            disabled={ocupado}
            estilo={{ fontSize: letra.titulo, ...alturaDoCampo }}
          />
        </View>
      </View>

      <View
        style={{
          backgroundColor: tema.superficie2,
          borderRadius: raio.pequeno,
          paddingHorizontal: espaco.bloco,
        }}
      >
        <Seletor
          rotulo="Sai de"
          variante="linha"
          valor={de}
          opcoes={dados.contasDebito}
          rotuloOpcao={nomeDe}
          aoMudar={setDe}
          desativado={ocupado}
        />
      </View>

      {dados.contasDebito.length === 0 && (
        <Texto style={{ color: tema.amarelo, fontSize: letra.rotulo }}>
          Adicione primeiro uma conta.
        </Texto>
      )}
      <Botao
        variante="primario"
        tamanho="grande"
        carregando={ocupado}
        desativado={dados.contasDebito.length === 0}
        aoTocar={() => aoPagar(valor, de, data, juros)}
      >
        Registar pagamento
      </Botao>
    </Pressable>
  );
}

// ---------------------------------------------------------------------------------------------
// Acertar o valor da fatura à mão
// ---------------------------------------------------------------------------------------------

export interface DadosDoValorManual {
  titulo: string;
  devidoAutomatico: Cents;
  /** O valor manual de agora, ou nulo se a fatura segue o cálculo automático. */
  valorInicial: Cents | null;
}

export function CorpoValorManual({
  dados,
  moeda,
  discreto,
  ocupado,
  aoGuardar,
}: {
  dados: DadosDoValorManual;
  moeda: Parameters<typeof formatMoney>[1];
  discreto: boolean;
  ocupado: boolean;
  /** `null` repõe o cálculo automático. */
  aoGuardar: (valor: Cents | null) => void;
}) {
  const tema = useTema();
  const alturaDoCampo = useAlturaDoCampo();
  const [valor, setValor] = useState<Cents | null>(dados.valorInicial);

  return (
    <Pressable
      accessible={false}
      onPress={Keyboard.dismiss}
      style={{ gap: espaco.margem, paddingBottom: espaco.margem }}
    >
      <View
        style={{
          backgroundColor: tema.superficie2,
          borderRadius: raio.pequeno,
          padding: espaco.bloco,
        }}
      >
        <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo, ...numeros }}>
          {`Cálculo automático: ${discreto ? VALOR_DISCRETO : formatMoney(dados.devidoAutomatico, moeda)}`}
        </Texto>
      </View>
      <View style={{ gap: espaco.rotulo }}>
        <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
          Valor manual (€), vazio volta ao automático
        </Texto>
        <View
          style={{
            paddingHorizontal: espaco.bloco,
            borderWidth: 1,
            borderRadius: raio.pequeno,
            borderColor: tema.contorno,
            backgroundColor: tema.superficie2,
          }}
        >
          <CampoMoeda
            valor={valor}
            aoMudar={setValor}
            placeholder="automático"
            accessibilityLabel={adaptarAoIdioma("Valor manual")}
            disabled={ocupado}
            // Altura fixa e sem folga (cresce com letra grande): o texto fica centrado e inteiro.
            estilo={{ fontSize: letra.titulo, ...alturaDoCampo }}
          />
        </View>
      </View>
      <Botao
        variante="primario"
        tamanho="grande"
        carregando={ocupado}
        aoTocar={() => aoGuardar(valor)}
      >
        Guardar
      </Botao>
    </Pressable>
  );
}

// ---------------------------------------------------------------------------------------------
// Ajustar o saldo de uma conta
// ---------------------------------------------------------------------------------------------

export function CorpoSaldo({
  saldoAtual,
  moeda,
  discreto,
  ocupado,
  aoGuardar,
}: {
  /** O saldo que a conta tem agora, calculado (vive: acompanha a conta enquanto o passo está à vista). */
  saldoAtual: Cents;
  moeda: Parameters<typeof formatMoney>[1];
  discreto: boolean;
  ocupado: boolean;
  aoGuardar: (alvo: Cents | null) => void;
}) {
  const tema = useTema();
  // Arranca no saldo calculado quando o passo aparece; depois só muda o que a pessoa escreve.
  const [valor, setValor] = useState<Cents | null>(saldoAtual);

  return (
    <Pressable
      accessible={false}
      onPress={Keyboard.dismiss}
      style={{ gap: espaco.margem, paddingBottom: espaco.margem }}
    >
      <View
        style={{
          backgroundColor: tema.superficie2,
          borderRadius: raio.pequeno,
          padding: espaco.bloco,
        }}
      >
        <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo, ...numeros }}>
          {`Calculado agora: ${discreto ? VALOR_DISCRETO : formatMoney(saldoAtual, moeda)}`}
        </Texto>
      </View>
      <CampoValorDestaque
        rotulo="Saldo que a conta tem hoje (€)"
        valor={valor}
        aoMudar={setValor}
        disabled={ocupado}
      />
      {/* Nota, não aviso: nada aqui corre mal, só se explica o que a gravação faz por baixo. */}
      <Texto style={{ color: tema.textoSuave, fontSize: letra.rotulo }}>
        Os lançamentos não mudam: o que se acerta é o ponto de partida da conta, para o saldo bater
        com o do banco.
      </Texto>
      <Botao
        variante="primario"
        tamanho="grande"
        carregando={ocupado}
        aoTocar={() => aoGuardar(valor)}
      >
        Guardar
      </Botao>
    </Pressable>
  );
}

// ---------------------------------------------------------------------------------------------
// Corrigir a data ou o valor de um pagamento
// ---------------------------------------------------------------------------------------------

export function CorpoCorrigirPagamento({
  valorInicial,
  dataInicial,
  ocupado,
  aoGuardar,
}: {
  valorInicial: Cents;
  dataInicial: IsoDate;
  ocupado: boolean;
  aoGuardar: (novo: { data: IsoDate; valor: Cents | null }) => void;
}) {
  const [valor, setValor] = useState<Cents | null>(valorInicial);
  const [data, setData] = useState<IsoDate>(dataInicial);
  return (
    <Pressable
      accessible={false}
      onPress={Keyboard.dismiss}
      style={{ gap: espaco.margem, paddingBottom: espaco.margem }}
    >
      <CampoValorDestaque
        rotulo="Valor pago (€)"
        valor={valor}
        aoMudar={setValor}
        disabled={ocupado}
      />
      <SeletorData rotulo="Data do pagamento" valor={data} aoMudar={setData} />
      <Botao
        variante="primario"
        tamanho="grande"
        carregando={ocupado}
        aoTocar={() => aoGuardar({ data, valor })}
      >
        Guardar
      </Botao>
    </Pressable>
  );
}

// ---------------------------------------------------------------------------------------------
// Passar o saldo para outro mês
// ---------------------------------------------------------------------------------------------

export function CorpoPassarSaldo({
  mes,
  restante,
  ocupado,
  aoGuardar,
}: {
  /** O mês em que o saldo vence agora. */
  mes: YearMonth;
  restante: Cents;
  ocupado: boolean;
  aoGuardar: (destino: YearMonth, valor: Cents | null) => void;
}) {
  const meses = [1, 2, 3, 4, 5, 6].map((n) => somarMeses(mes, n));
  const [destino, setDestino] = useState<YearMonth>(meses[0]);
  const [valor, setValor] = useState<Cents | null>(restante);
  const tema = useTema();
  return (
    <Pressable
      accessible={false}
      onPress={Keyboard.dismiss}
      style={{ gap: espaco.margem, paddingBottom: espaco.margem }}
    >
      <CampoValorDestaque
        rotulo="Saldo que passa (€)"
        valor={valor}
        aoMudar={setValor}
        disabled={ocupado}
      />
      <View
        style={{
          backgroundColor: tema.superficie2,
          borderRadius: raio.pequeno,
          paddingHorizontal: espaco.bloco,
        }}
      >
        <Seletor
          rotulo="Passa para"
          variante="linha"
          valor={destino}
          opcoes={meses}
          rotuloOpcao={(m) => rotuloMes(m as YearMonth)}
          aoMudar={(m) => setDestino(m as YearMonth)}
          desativado={ocupado}
        />
      </View>
      <Botao
        variante="primario"
        tamanho="grande"
        carregando={ocupado}
        aoTocar={() => aoGuardar(destino, valor)}
      >
        Passar saldo
      </Botao>
    </Pressable>
  );
}
