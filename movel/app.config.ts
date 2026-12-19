import type { ExpoConfig } from "expo/config";
import { withEntitlementsPlist } from "expo/config-plugins";
// Só iOS: expõe o AppIntent «Registar pagamento» no app Atalhos (Apple Wallet).
import comAtalhoWallet from "./plugins/comAtalhoWallet";

type Variante = "development" | "production";

const ID_PRODUCAO = "com.gabriel98pt.finapp";

// Sem APP_VARIANT assume desenvolvimento, para o dev client nunca substituir a app de produção.
export function lerVariante(valor: string | undefined): Variante {
  return valor === "production" ? "production" : "development";
}

// Declaração de privacidade da App Store (PrivacyInfo.xcprivacy). Tudo o que a conta guarda no
// Firebase, ligado ao utilizador, só para a app funcionar; sem rastreio. As razões de API que o
// Expo já gera (UserDefaults CA92.1, FileTimestamp C617.1, SystemBootTime 35F9.1) não se repetem
// aqui: o `mergePrivacyInfo` do Expo junta, não apaga. Só se acrescenta o que falta.
const PROPOSITO_FUNCIONAMENTO = "NSPrivacyCollectedDataTypePurposeAppFunctionality";
const recolhido = (tipo: string) => ({
  NSPrivacyCollectedDataType: tipo,
  NSPrivacyCollectedDataTypeLinked: true,
  NSPrivacyCollectedDataTypeTracking: false,
  NSPrivacyCollectedDataTypePurposes: [PROPOSITO_FUNCIONAMENTO],
});
export const MANIFESTO_DE_PRIVACIDADE = {
  NSPrivacyTracking: false,
  NSPrivacyTrackingDomains: [],
  // Razões de API de que o Expo não sabe: DiskSpace (E174.1 e 85F4.1, como o manifesto do próprio
  // `expo-file-system`) e, em FileTimestamp, 3B52.1, porque o `expo-document-picker` lê a data de
  // modificação dos ficheiros que o utilizador escolhe (a C617.1 já vem do Expo).
  NSPrivacyAccessedAPITypes: [
    {
      NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryDiskSpace",
      NSPrivacyAccessedAPITypeReasons: ["E174.1", "85F4.1"],
    },
    {
      NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryFileTimestamp",
      NSPrivacyAccessedAPITypeReasons: ["3B52.1"],
    },
  ],
  NSPrivacyCollectedDataTypes: [
    recolhido("NSPrivacyCollectedDataTypeEmailAddress"),
    recolhido("NSPrivacyCollectedDataTypeName"),
    recolhido("NSPrivacyCollectedDataTypeUserID"),
    recolhido("NSPrivacyCollectedDataTypeOtherFinancialInfo"),
    recolhido("NSPrivacyCollectedDataTypePhotosorVideos"),
    recolhido("NSPrivacyCollectedDataTypeOtherUserContent"),
    // `erros_app`: mensagem, pilha e rota do erro, na conta do utilizador (`erroService`).
    recolhido("NSPrivacyCollectedDataTypeOtherDiagnosticData"),
  ],
};

// Ecrã de arranque: um só para os 12 temas e para o claro e o escuro (o sistema mostra-o antes de a
// app saber qual está escolhido). O fundo é o do tema «anel-laranja» de `TEMAS` (em `tema.ts`, que
// não se pode importar aqui por puxar o React Native; o teste garante que coincidem). A imagem é o
// logótipo sem quadrado e com o papel em branco: é o primeiro quadro do arranque animado
// (`componentes/ArranqueAnimado.tsx`), por isso a passagem não tem salto.
export const FUNDO_ARRANQUE = "#0a1622";

// A frase do pedido de acesso às fotos, nas duas variantes do português (ver `locales`).
export const PERMISSAO_FOTOS = {
  ptPT: "A Control Fin usa as suas fotos só para escolher a foto de perfil.",
  ptBR: "O Control Fin usa suas fotos só para escolher a foto de perfil.",
};

export const INFO_PLIST_FICHEIROS = {
  CFBundleDocumentTypes: [
    {
      CFBundleTypeName: "Extrato ou carregamentos",
      CFBundleTypeRole: "Viewer",
      LSHandlerRank: "Alternate",
      LSItemContentTypes: [
        "public.json",
        "public.comma-separated-values-text",
        "public.plain-text",
        "com.adobe.pdf",
      ],
    },
  ],
  LSSupportsOpeningDocumentsInPlace: false,
};

export function criarConfig(
  variante: Variante,
  equipaApple: string | undefined,
  // Projeto do EAS Update (vem do .env). Só a variante dev tem OTA, e só com ele (ver `updates`).
  idProjetoEas?: string,
  // ID de cliente OAuth iOS invertido (com.googleusercontent.apps.…), um por variante (vem do .env).
  esquemaGoogle?: string,
  // IDs de cliente OAuth do Google: o do iOS e o da web (com que o Firebase valida o idToken).
  idsGoogle: { iosClientId?: string; webClientId?: string } = {},
): ExpoConfig {
  const dev = variante === "development";
  const id = dev ? `${ID_PRODUCAO}.dev` : ID_PRODUCAO;
  // O nome debaixo do ícone (30/11/2026: já há outra FinApp na loja). O `name` fica «FinApp»
  // porque dá o nome ao projeto e aos esquemas do Xcode (`ios/FinApp.xcworkspace`, `FinApp` e
  // `FinAppDev`) que os comandos de compilação usam.
  const nomeMostrado = dev ? "Control Fin Dev" : "Control Fin";
  // Só iOS: o InfoPlist.strings de cada língua (pastas `pt-PT.lproj` e `pt-BR.lproj`). Sem elas a
  // App Store mostrava a app como Inglês. Objeto e não ficheiro JSON, para o nome seguir a variante.
  const lingua = (fotos: string) => ({
    ios: { CFBundleDisplayName: nomeMostrado, NSPhotoLibraryUsageDescription: fotos },
  });
  return {
    name: dev ? "FinApp Dev" : "FinApp",
    slug: "finapp",
    owner: "gcastilho",
    // O esquema do link interno (`finapp://registo/...`, P4); o da variante dev difere para não colidir.
    scheme: dev ? "finapp-dev" : "finapp",
    // 1.0.0 saiu grátis na App Store (01/12/2026) e uma versão lançada não aceita compilações novas:
    // a 1.1.0 também já foi lançada: as mudanças seguintes vão na 1.2.0. `buildNumber` sobe a cada
    // envio para a Apple.
    version: "1.2.0",
    // O fingerprint inclui esta config: build e update têm de usar o mesmo ambiente (APP_VARIANT, APPLE_TEAM_ID).
    runtimeVersion: { policy: "fingerprint" },
    // Atualizações pela internet (OTA) só na variante dev. A da loja não as tem (30/11/2026): não
    // contacta os servidores da Expo (menos um rótulo de privacidade, sem dados enviados para os EUA)
    // e cada correção precisa de compilação nova. A dev procura ao abrir, sem esperar: arranca com o
    // que tem e a nova entra na abertura seguinte.
    updates:
      dev && idProjetoEas
        ? {
            url: `https://u.expo.dev/${idProjetoEas}`,
            requestHeaders: { "expo-channel-name": "development" },
            checkAutomatically: "ON_LOAD",
            fallbackToCacheTimeout: 0,
          }
        : { enabled: false },
    orientation: "portrait",
    icon: dev ? "./assets/icon-dev.png" : "./assets/icon.png",
    userInterfaceStyle: "automatic",
    ios: {
      bundleIdentifier: id,
      buildNumber: "11",
      supportsTablet: false,
      // Só a criptografia do sistema (HTTPS): ITSAppUsesNonExemptEncryption = false no Info.plist.
      config: { usesNonExemptEncryption: false },
      privacyManifests: MANIFESTO_DE_PRIVACIDADE,
      // Receber ficheiros (Partilhar › FinApp, app Ficheiros): o iOS dá à app uma CÓPIA em
      // `Documents/Inbox/` e abre-a por URL (ver `navegacao/ficheiroRecebido.ts`). Só tipos de
      // documento, sem extensão de partilha nem permissões; "Alternate" para a FinApp nunca ser a
      // app por omissão destes ficheiros. O Android entra depois, com intent-filters.
      infoPlist: {
        ...INFO_PLIST_FICHEIROS,
        CFBundleDisplayName: nomeMostrado,
        // A língua de base (era "en", do modelo do Expo).
        CFBundleDevelopmentRegion: "pt-PT",
      },
      // A equipa de assinatura nunca vai para o repositório.
      ...(equipaApple ? { appleTeamId: equipaApple } : {}),
      // Entrar com a Apple: sem equipa (conta gratuita) o entitlement partiria a assinatura.
      ...(equipaApple ? { usesAppleSignIn: true } : {}),
    },
    android: { package: id },
    locales: { "pt-PT": lingua(PERMISSAO_FOTOS.ptPT), "pt-BR": lingua(PERMISSAO_FOTOS.ptBR) },
    plugins: [
      // `expo-notifications` fica SEM plugin de propósito: só há avisos locais (F5) e o plugin
      // acrescentava `aps-environment` (push), que pode estragar a assinatura dos perfis.
      "expo-router",
      "expo-status-bar",
      "expo-asset",
      [
        "expo-splash-screen",
        {
          image: "./assets/splash-icon.png",
          imageWidth: 200,
          resizeMode: "contain",
          backgroundColor: FUNDO_ARRANQUE,
          dark: { image: "./assets/splash-icon.png", backgroundColor: FUNDO_ARRANQUE },
        },
      ],
      // Só a galeria, para a foto de perfil. Câmara e microfone ficam de fora (nem entram no
      // Info.plist, e no Android o plugin bloqueia as permissões).
      [
        "expo-image-picker",
        {
          photosPermission: PERMISSAO_FOTOS.ptPT,
          cameraPermission: false,
          microphonePermission: false,
        },
      ],
      // Entrar com a Apple e com o Google: cada plugin só entra com a sua configuração no .env
      // (sem ela a app compila na mesma, sem esse botão; ver `conta/entrarSocial.ts`).
      ...(equipaApple ? ["expo-apple-authentication"] : []),
      ...(esquemaGoogle
        ? [
            ["@react-native-google-signin/google-signin", { iosUrlScheme: esquemaGoogle }] as [
              string,
              object,
            ],
          ]
        : []),
    ],
    platforms: ["ios", "android"],
    // Lido no ecrã de prova para mostrar os botões de teste só na variante dev (não usar __DEV__).
    // `apple` e `google` dizem que botões de entrar mostrar; os IDs do Google são públicos.
    extra: {
      variante,
      apple: !!equipaApple,
      google: !!esquemaGoogle,
      googleIds: {
        iosClientId: idsGoogle.iosClientId ?? null,
        webClientId: idsGoogle.webClientId ?? null,
      },
      ...(idProjetoEas ? { eas: { projectId: idProjetoEas } } : {}),
    },
  };
}

function semPush(config: ExpoConfig): ExpoConfig {
  return withEntitlementsPlist(config, (m) => {
    delete m.modResults["aps-environment"];
    return m;
  });
}

export default (): ExpoConfig => {
  const variante = lerVariante(process.env.APP_VARIANT);
  const producao = variante === "production";
  // O prebuild do Expo acrescenta `aps-environment` (push) sozinho, mesmo sem o plugin do
  // expo-notifications (visto a 09/12/2026 no .entitlements gerado): tira-se aqui.
  return comAtalhoWallet(
    semPush(
      criarConfig(
        variante,
        process.env.APPLE_TEAM_ID || undefined,
        process.env.EAS_PROJECT_ID || undefined,
        (producao ? process.env.GOOGLE_IOS_URL_SCHEME : process.env.GOOGLE_IOS_URL_SCHEME_DEV) ||
          undefined,
        {
          iosClientId:
            (producao ? process.env.GOOGLE_IOS_CLIENT_ID : process.env.GOOGLE_IOS_CLIENT_ID_DEV) ||
            undefined,
          webClientId: process.env.GOOGLE_WEB_CLIENT_ID || undefined,
        },
      ),
    ),
  );
};
