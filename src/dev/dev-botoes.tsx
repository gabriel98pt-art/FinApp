// SÓ PARA PRÉVIA (não vai para o git): vitrine dos 5 estilos × 3 tamanhos.
import { createRoot } from "react-dom/client";
import { Plus, Trash2 } from "lucide-react";
import Botao, { type TamanhoBotao, type VarianteBotao } from "../components/Botao";
import "../styles/index.css";

const tema = new URLSearchParams(location.search).get("tema") ?? "light";
document.documentElement.dataset.theme = tema;

const VARIANTES: VarianteBotao[] = ["primario", "secundario", "neutro", "fantasma", "perigo"];
const TAMANHOS: TamanhoBotao[] = ["pequeno", "normal", "grande"];
const linha = { display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" as const };
const nome = { fontSize: 12, color: "var(--mut)", margin: "14px 0 6px", fontWeight: 600 };

function Vitrine() {
  return (
    <div style={{ padding: 16, maxWidth: 560, margin: "0 auto", background: "var(--s1)" }}>
      {VARIANTES.map((v) => (
        <div key={v}>
          <p style={nome}>{v}</p>
          <div style={linha}>
            {TAMANHOS.map((t) => (
              <Botao key={t} variante={v} tamanho={t}>
                {v === "perigo" ? <Trash2 size={16} aria-hidden /> : null} {t}
              </Botao>
            ))}
            <Botao variante={v} tamanho="pequeno" soIcone aria-label="Registar">
              <Plus size={18} aria-hidden />
            </Botao>
            <Botao variante={v} carregando>
              Guardar
            </Botao>
            <Botao variante={v} disabled>
              Desativado
            </Botao>
          </div>
        </div>
      ))}
      <p style={nome}>diálogo</p>
      <div style={{ ...linha, justifyContent: "flex-end" }}>
        <Botao variante="neutro">Cancelar</Botao>
        <Botao variante="perigo">Apagar</Botao>
      </div>
      <div style={{ ...linha, justifyContent: "flex-end", marginTop: 8 }}>
        <Botao variante="neutro">Cancelar</Botao>
        <Botao variante="primario">Pagar</Botao>
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<Vitrine />);
