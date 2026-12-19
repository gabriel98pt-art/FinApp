// A folha «Backup» das Definições (P9h), porte de `pages/definicoes/FolhaBackup.tsx`: exportar os
// dados da conta (partilha o ficheiro), escolher um ficheiro de backup, ver o resumo e restaurar, e
// repor os dados de antes da última restauração. Quem decide e grava é `registo/backup.ts`; aqui só
// se mostra e se pede. Nenhum botão primário (são ações raras e uma delas substitui a conta).
//
// Diferenças para a web, de propósito (a web não muda): sem arrastar nem colar (não existem no
// telemóvel); o ficheiro sai pela folha de partilha em vez de descarregar; restaurar e repor só com
// rede e com um alerta a vermelho depois do resumo; «Repor os dados de antes», que a web não tem
// (pergunta 58).
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";
import { getDocumentAsync } from "expo-document-picker";
import { estadoDaCopiaAntesDaContagem } from "@partilhado/services/contagemService";
import { useAuthStore } from "@partilhado/stores/authStore";
import { descreverResumo } from "@partilhado/utils/dados/resumoBackup";
import Botao from "../../componentes/Botao";
import EcraSobreposto from "../../componentes/EcraSobreposto";
import { useLetraGrande } from "../../componentes/useLetraGrande";
import {
  exportarEPartilhar,
  lerBackupEscolhido,
  reporDadosDeAntes,
  restaurar,
  restaurarAntesDaContagem,
  type EtapaRestauracao,
} from "../../registo/backup";
import { espaco, letra, raio, useTema, peso } from "../../tema";
import Texto from "../../componentes/Texto";
import { adaptarAoIdioma, fraseComDado } from "../../idioma/idioma";

/** O que está a correr agora (para o botão certo dizer «A…» e os outros só desligarem). */
type Acao = "exportar" | "verificar" | "restaurar" | "repor" | "contagem";

export default function FolhaBackup({
  aberta,
  aoFechar,
}: {
  aberta: boolean;
  aoFechar: () => void;
}) {
  const tema = useTema();
  const letraGrande = useLetraGrande();
  const uid = useAuthStore((s) => s.sessao?.uid);
  const [etapa, setEtapa] = useState<EtapaRestauracao>({ tipo: "ocioso" });
  const [acao, setAcao] = useState<Acao | null>(null);
  // Um toque de cada vez, mesmo antes de o estado desenhar o botão desligado.
  const ocupado = useRef(false);

  // Quando foi guardada a cópia de antes da contagem nova do cartão; `null` se não há.
  const [copiaDe, setCopiaDe] = useState<string | null>(null);
  useEffect(() => {
    if (!aberta || !uid) return;
    let vivo = true;
    void (async () => {
      try {
        const copia = await estadoDaCopiaAntesDaContagem(uid);
        if (vivo) setCopiaDe(copia && !copia.reposta ? copia.criadoEm : null);
      } catch {
        // Sem rede não se sabe se há cópia: o botão fica de fora até à próxima abertura.
      }
    })();
    return () => {
      vivo = false;
    };
  }, [aberta, uid]);

  // Cada abertura recomeça sem ficheiro escolhido ("ajustar estado durante o render").
  const [abertaAntes, setAbertaAntes] = useState(false);
  if (aberta !== abertaAntes) {
    setAbertaAntes(aberta);
    if (aberta) setEtapa({ tipo: "ocioso" });
  }

  async function correr<T>(qual: Acao, pedido: () => Promise<T>): Promise<T | undefined> {
    if (ocupado.current) return undefined;
    ocupado.current = true;
    setAcao(qual);
    try {
      return await pedido();
    } finally {
      ocupado.current = false;
      setAcao(null);
    }
  }

  async function escolher() {
    await correr("verificar", async () => {
      const r = await getDocumentAsync({
        type: ["application/json", "text/plain"],
        copyToCacheDirectory: true,
        multiple: false,
      });
      // Cancelar o seletor não muda nada.
      if (r.canceled || r.assets.length === 0) return;
      setEtapa(await lerBackupEscolhido(r.assets[0]));
    });
  }

  async function aoExportar() {
    if (uid) await correr("exportar", () => exportarEPartilhar(uid));
  }

  async function aoRepor() {
    if (uid) await correr("repor", () => reporDadosDeAntes(uid));
  }

  async function aoRestaurarContagem() {
    if (uid && (await correr("contagem", () => restaurarAntesDaContagem(uid)))) setCopiaDe(null);
  }

  async function aoRestaurar() {
    if (etapa.tipo !== "valido" || !uid) return;
    const json = etapa.json;
    if (await correr("restaurar", () => restaurar(uid, json))) setEtapa({ tipo: "ocioso" });
  }

  const resumo = etapa.tipo === "valido" ? descreverResumo(etapa.resumo) : null;
  const aberto = acao !== null;

  return (
    <EcraSobreposto
      tituloFixo
      aberta={aberta}
      aoFechar={aoFechar}
      titulo="Backup"
      tamanho={letraGrande ? "grande" : "conteudo"}
    >
      <View style={{ gap: espaco.margem }}>
        <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
          Exporte todos os dados desta conta, ou restaure de um ficheiro.
        </Texto>
        <View style={{ flexDirection: letraGrande ? "column" : "row", gap: espaco.medio }}>
          <Botao
            variante="neutro"
            tamanho="pequeno"
            desativado={aberto}
            aoTocar={() => void aoExportar()}
          >
            {acao === "exportar" ? "A exportar…" : "Exportar dados"}
          </Botao>
          {resumo === null ? (
            <Botao
              variante="neutro"
              tamanho="pequeno"
              desativado={aberto}
              aoTocar={() => void escolher()}
            >
              {acao === "verificar" ? "A verificar…" : "Escolher ficheiro"}
            </Botao>
          ) : null}
        </View>

        {etapa.tipo === "invalido" ? (
          <Texto
            accessibilityRole="alert"
            style={{ color: tema.vermelho, fontSize: letra.corpo, fontWeight: peso.medio }}
          >
            {etapa.erro}
          </Texto>
        ) : null}

        {resumo !== null ? (
          <View
            accessibilityRole="summary"
            accessibilityLabel={adaptarAoIdioma("Confirmar restauração")}
            style={{
              gap: espaco.rotulo,
              padding: espaco.margem,
              borderRadius: raio.pequeno,
              borderWidth: 1,
              borderColor: tema.contorno,
            }}
          >
            <Texto style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.forte }}>
              {resumo.titulo}
            </Texto>
            <Texto style={{ color: tema.texto, fontSize: letra.titulo }}>{resumo.detalhe}</Texto>
            <Texto style={{ color: tema.textoSuave, fontSize: letra.corpo }}>
              Isto substitui os dados atuais desta conta. Antes, é criada uma cópia de segurança
              automática dos dados atuais, recuperável. Se já restaurou antes, a cópia de segurança
              anterior é substituída. Exporte um backup antes, se quiser guardar os dados atuais.
            </Texto>
            <View
              style={{
                flexDirection: letraGrande ? "column" : "row",
                justifyContent: "flex-end",
                gap: espaco.medio,
                marginTop: espaco.rotulo,
              }}
            >
              <Botao
                variante="fantasma"
                tamanho="pequeno"
                desativado={aberto}
                aoTocar={() => setEtapa({ tipo: "ocioso" })}
              >
                Cancelar
              </Botao>
              <Botao
                variante="perigo"
                tamanho="pequeno"
                desativado={aberto}
                aoTocar={() => void aoRestaurar()}
              >
                {acao === "restaurar" ? "A restaurar…" : "Restaurar backup"}
              </Botao>
            </View>
          </View>
        ) : null}

        <Botao
          variante="neutro"
          tamanho="pequeno"
          desativado={aberto}
          aoTocar={() => void aoRepor()}
        >
          {acao === "repor" ? "A repor…" : "Repor os dados de antes"}
        </Botao>

        {copiaDe ? (
          <Botao
            variante="neutro"
            tamanho="pequeno"
            desativado={aberto}
            aoTocar={() => void aoRestaurarContagem()}
            // O rótulo ocupa duas linhas: precisa de folga em cima e em baixo.
            style={{ paddingVertical: espaco.medio }}
          >
            {acao === "contagem"
              ? "A restaurar…"
              : fraseComDado(
                  "Restaurar dados de antes da contagem nova ({})",
                  `${copiaDe.slice(8, 10)}/${copiaDe.slice(5, 7)}`,
                )}
          </Botao>
        ) : null}
      </View>
    </EcraSobreposto>
  );
}
