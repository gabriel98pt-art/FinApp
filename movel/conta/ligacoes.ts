// As páginas públicas da FinApp (servidas pela Vercel a partir de `public/`), abertas no navegador
// do sistema. Partilhadas pelo login (criar conta) e por Definições › Sobre.
import { Linking } from "react-native";
import { mostrarToast } from "@partilhado/stores/toastStore";

/** A política de privacidade pública (exigida pela App Store), `public/privacidade.html`. */
export const URL_PRIVACIDADE = "https://finapp-brown.vercel.app/privacidade.html";
/** A página de ajuda e suporte, `public/suporte.html`. */
export const URL_SUPORTE = "https://finapp-brown.vercel.app/suporte.html";

export function abrirPrivacidade() {
  Linking.openURL(URL_PRIVACIDADE).catch(() =>
    mostrarToast("Não foi possível abrir a política de privacidade."),
  );
}

export function abrirSuporte() {
  Linking.openURL(URL_SUPORTE).catch(() => mostrarToast("Não foi possível abrir a ajuda."));
}
