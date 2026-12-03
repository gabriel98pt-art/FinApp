import { getResolvedLocalesAsync } from "@expo/config-plugins/build/utils/locales";
import { getUpdatesEnabled } from "@expo/config-plugins/build/utils/Updates";
import config, { criarConfig, FUNDO_ARRANQUE, lerVariante } from "./app.config";
import { CORES_ARRANQUE, TEMAS } from "./tema";

describe("app.config", () => {
  it("desenvolvimento usa o id .dev e o nome Dev", () => {
    const c = criarConfig("development", undefined);
    expect(c.name).toBe("FinApp Dev");
    expect(c.ios?.infoPlist?.CFBundleDisplayName).toBe("Control Fin Dev");
    expect(c.ios?.bundleIdentifier).toBe("com.gabriel98pt.finapp.dev");
    expect(c.android?.package).toBe("com.gabriel98pt.finapp.dev");
    expect(c.scheme).toBe("finapp-dev");
    expect(c.icon).toBe("./assets/icon-dev.png");
  });

  it("produção usa o id real", () => {
    const c = criarConfig("production", undefined);
    // O `name` dá o nome ao projeto e ao esquema do Xcode; debaixo do ícone aparece o CFBundleDisplayName.
    expect(c.name).toBe("FinApp");
    expect(c.ios?.infoPlist?.CFBundleDisplayName).toBe("Control Fin");
    expect(c.ios?.bundleIdentifier).toBe("com.gabriel98pt.finapp");
    expect(c.android?.package).toBe("com.gabriel98pt.finapp");
    expect(c.scheme).toBe("finapp");
    expect(c.icon).toBe("./assets/icon.png");
  });

  it("o slug é igual nas duas variantes", () => {
    expect(criarConfig("development", undefined).slug).toBe(
      criarConfig("production", undefined).slug,
    );
  });

  it("extra.variante acompanha a variante", () => {
    expect(criarConfig("development", undefined).extra?.variante).toBe("development");
    expect(criarConfig("production", undefined).extra?.variante).toBe("production");
  });

  it("sem variável, a omissão é desenvolvimento", () => {
    expect(lerVariante(undefined)).toBe("development");
    expect(lerVariante("outra")).toBe("development");
    expect(lerVariante("production")).toBe("production");
  });

  it("as notificações dos agendados são só locais: o plugin do expo-notifications não entra", () => {
    // O plugin acrescentava `aps-environment` (push) e podia estragar a assinatura dos perfis; os
    // avisos locais funcionam com a ligação automática do Expo.
    for (const variante of ["development", "production"] as const) {
      for (const equipa of [undefined, "EQUIPA123"]) {
        const plugins = (criarConfig(variante, equipa).plugins ?? []).map((p) =>
          Array.isArray(p) ? p[0] : p,
        );
        expect(plugins).not.toContain("expo-notifications");
      }
    }
  });

  it("a equipa Apple só entra quando existe", () => {
    expect(criarConfig("development", undefined).ios).not.toHaveProperty("appleTeamId");
    expect(criarConfig("development", "EQUIPA123").ios?.appleTeamId).toBe("EQUIPA123");
  });

  it("entrar com a Apple só com a equipa: o plugin, o entitlement e o botão", () => {
    const sem = criarConfig("production", undefined);
    expect(sem.ios).not.toHaveProperty("usesAppleSignIn");
    expect(sem.plugins).not.toContain("expo-apple-authentication");
    expect(sem.extra?.apple).toBe(false);
    const com = criarConfig("production", "EQUIPA123");
    expect(com.ios?.usesAppleSignIn).toBe(true);
    expect(com.plugins).toContain("expo-apple-authentication");
    expect(com.extra?.apple).toBe(true);
  });

  it("entrar com o Google só com o esquema: o plugin leva só o esquema, e o extra os IDs", () => {
    const sem = criarConfig("development", undefined);
    const nomes = (sem.plugins ?? []).map((p) => (Array.isArray(p) ? p[0] : p));
    expect(nomes).not.toContain("@react-native-google-signin/google-signin");
    expect(sem.extra?.google).toBe(false);
    expect(sem.extra?.googleIds).toEqual({ iosClientId: null, webClientId: null });
    const com = criarConfig("development", undefined, undefined, "com.googleusercontent.apps.x", {
      iosClientId: "ios-x",
      webClientId: "web-x",
    });
    expect(com.plugins).toContainEqual([
      "@react-native-google-signin/google-signin",
      { iosUrlScheme: "com.googleusercontent.apps.x" },
    ]);
    expect(com.extra?.google).toBe(true);
    expect(com.extra?.googleIds).toEqual({ iosClientId: "ios-x", webClientId: "web-x" });
  });

  it("o seletor de fotos só pede a galeria, sem câmara nem microfone", () => {
    for (const v of ["development", "production"] as const) {
      const plugin = criarConfig(v, undefined).plugins?.find(
        (p) => Array.isArray(p) && p[0] === "expo-image-picker",
      );
      expect(plugin).toEqual([
        "expo-image-picker",
        {
          photosPermission: "A Control Fin usa as suas fotos só para escolher a foto de perfil.",
          cameraPermission: false,
          microphonePermission: false,
        },
      ]);
    }
  });

  it("partilhar o backup não pede plugin nem permissões (P9h)", () => {
    for (const v of ["development", "production"] as const) {
      const c = criarConfig(v, undefined);
      // O plugin do `expo-sharing` serve só para RECEBER partilhas, que a FinApp não quer.
      const nomes = (c.plugins ?? []).map((p) => (Array.isArray(p) ? p[0] : p));
      expect(nomes).toEqual([
        "expo-router",
        "expo-status-bar",
        "expo-asset",
        "expo-splash-screen",
        "expo-image-picker",
      ]);
      // Nenhuma chave de permissão escrita à mão (a única é a da galeria, do plugin da foto): o
      // Info.plist só leva os tipos de documento que a FinApp recebe (Partilhar › FinApp).
      expect(c.ios?.infoPlist).toEqual({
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
        CFBundleDisplayName: v === "production" ? "Control Fin" : "Control Fin Dev",
        CFBundleDevelopmentRegion: "pt-PT",
      });
      expect(Object.keys(c.ios?.infoPlist ?? {}).filter((k) => k.startsWith("NS"))).toEqual([]);
      expect(c.android).not.toHaveProperty("permissions");
    }
  });

  it("a app é em português: base pt-PT e, em pt-PT e pt-BR, o nome e a frase das fotos", async () => {
    const c = criarConfig("production", undefined);
    // Lido pela função do Expo que escreve os InfoPlist.strings no prebuild (aceita o objeto direto).
    const { localesMap } = await getResolvedLocalesAsync(__dirname, c.locales ?? {}, "ios");
    expect(localesMap).toEqual({
      "pt-PT": {
        CFBundleDisplayName: "Control Fin",
        NSPhotoLibraryUsageDescription:
          "A Control Fin usa as suas fotos só para escolher a foto de perfil.",
      },
      "pt-BR": {
        CFBundleDisplayName: "Control Fin",
        NSPhotoLibraryUsageDescription:
          "O Control Fin usa suas fotos só para escolher a foto de perfil.",
      },
    });
    // Nada vai para o Android, que entra depois com as suas chaves.
    const android = await getResolvedLocalesAsync(__dirname, c.locales ?? {}, "android");
    expect(android.localesMap).toEqual({ "pt-PT": {}, "pt-BR": {} });
    const dev = criarConfig("development", undefined).locales?.["pt-BR"];
    expect(dev).toEqual({
      ios: expect.objectContaining({ CFBundleDisplayName: "Control Fin Dev" }),
    });
  });

  it("o ecrã de arranque tem uma só cor e a mesma imagem no claro e no escuro", () => {
    expect(FUNDO_ARRANQUE).toBe(TEMAS["anel-laranja"].fundo);
    expect(FUNDO_ARRANQUE).toBe(CORES_ARRANQUE.fundo);
    const plugin = criarConfig("production", undefined).plugins?.find(
      (p) => Array.isArray(p) && p[0] === "expo-splash-screen",
    );
    expect(plugin).toEqual([
      "expo-splash-screen",
      expect.objectContaining({
        image: "./assets/splash-icon.png",
        backgroundColor: FUNDO_ARRANQUE,
        dark: { image: "./assets/splash-icon.png", backgroundColor: FUNDO_ARRANQUE },
      }),
    ]);
  });

  it("declara só a criptografia do sistema (HTTPS) nas duas variantes", () => {
    for (const v of ["development", "production"] as const) {
      expect(criarConfig(v, undefined).ios?.config?.usesNonExemptEncryption).toBe(false);
    }
  });

  it("o manifesto de privacidade declara os dados da conta, ligados e sem rastreio", () => {
    for (const v of ["development", "production"] as const) {
      const m = criarConfig(v, undefined).ios?.privacyManifests;
      expect(m?.NSPrivacyTracking).toBe(false);
      expect(m?.NSPrivacyTrackingDomains).toEqual([]);
      const tipos = m?.NSPrivacyCollectedDataTypes ?? [];
      expect(tipos.map((t) => t.NSPrivacyCollectedDataType).sort()).toEqual([
        "NSPrivacyCollectedDataTypeEmailAddress",
        "NSPrivacyCollectedDataTypeName",
        "NSPrivacyCollectedDataTypeOtherDiagnosticData",
        "NSPrivacyCollectedDataTypeOtherFinancialInfo",
        "NSPrivacyCollectedDataTypeOtherUserContent",
        "NSPrivacyCollectedDataTypePhotosorVideos",
        "NSPrivacyCollectedDataTypeUserID",
      ]);
      for (const t of tipos) {
        expect(t.NSPrivacyCollectedDataTypeLinked).toBe(true);
        expect(t.NSPrivacyCollectedDataTypeTracking).toBe(false);
        expect(t.NSPrivacyCollectedDataTypePurposes).toEqual([
          "NSPrivacyCollectedDataTypePurposeAppFunctionality",
        ]);
      }
      // Só se declara o que o Expo não gera (UserDefaults, SystemBootTime e a C617.1 de FileTimestamp
      // vêm dele; o `mergePrivacyInfo` junta as razões sem apagar).
      expect(m?.NSPrivacyAccessedAPITypes).toEqual([
        {
          NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryDiskSpace",
          NSPrivacyAccessedAPITypeReasons: ["E174.1", "85F4.1"],
        },
        {
          NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryFileTimestamp",
          NSPrivacyAccessedAPITypeReasons: ["3B52.1"],
        },
      ]);
    }
  });

  it("sem EAS_PROJECT_ID as atualizações OTA ficam desligadas", () => {
    const c = criarConfig("production", undefined);
    expect(c.updates).toEqual({ enabled: false });
    expect(c.extra).not.toHaveProperty("eas");
    expect(c.owner).toBe("gcastilho");
    expect(c.runtimeVersion).toEqual({ policy: "fingerprint" });
  });

  it("com EAS_PROJECT_ID a variante dev liga as atualizações, no canal dela, sem esperar ao abrir", () => {
    const dev = criarConfig("development", undefined, "abc");
    expect(dev.updates).toEqual({
      url: "https://u.expo.dev/abc",
      requestHeaders: { "expo-channel-name": "development" },
      checkAutomatically: "ON_LOAD",
      fallbackToCacheTimeout: 0,
    });
    // A função do Expo que escreve o EXUpdatesEnabled no Expo.plist (no prebuild).
    expect(getUpdatesEnabled(dev)).toBe(true);
    expect(dev.extra?.eas).toEqual({ projectId: "abc" });
  });

  it("a versão da loja nunca tem atualizações OTA, mesmo com EAS_PROJECT_ID", () => {
    // Assim não contacta os servidores da Expo (30/11/2026).
    const prod = criarConfig("production", undefined, "abc");
    expect(prod.updates).toEqual({ enabled: false });
    expect(getUpdatesEnabled(prod)).toBe(false);
    expect(prod.extra?.eas).toEqual({ projectId: "abc" });
  });

  describe("export por omissão (lê o ambiente)", () => {
    const antes = { ...process.env };
    afterEach(() => {
      process.env = { ...antes };
    });
    it("lê APP_VARIANT e APPLE_TEAM_ID", () => {
      process.env.APP_VARIANT = "production";
      process.env.APPLE_TEAM_ID = "EQUIPA123";
      const c = config();
      expect(c.ios?.bundleIdentifier).toBe("com.gabriel98pt.finapp");
      expect(c.ios?.appleTeamId).toBe("EQUIPA123");
    });
    it("sem variáveis: desenvolvimento e sem equipa", () => {
      delete process.env.APP_VARIANT;
      delete process.env.APPLE_TEAM_ID;
      const c = config();
      expect(c.ios?.bundleIdentifier).toBe("com.gabriel98pt.finapp.dev");
      expect(c.ios).not.toHaveProperty("appleTeamId");
    });
    it("lê o Google de cada variante: esquema e cliente iOS próprios, o da web comum", () => {
      process.env.GOOGLE_IOS_URL_SCHEME = "esquema-prod";
      process.env.GOOGLE_IOS_URL_SCHEME_DEV = "esquema-dev";
      process.env.GOOGLE_IOS_CLIENT_ID = "ios-prod";
      process.env.GOOGLE_IOS_CLIENT_ID_DEV = "ios-dev";
      process.env.GOOGLE_WEB_CLIENT_ID = "web";
      process.env.APP_VARIANT = "production";
      expect(config().plugins).toContainEqual([
        "@react-native-google-signin/google-signin",
        { iosUrlScheme: "esquema-prod" },
      ]);
      expect(config().extra?.googleIds).toEqual({ iosClientId: "ios-prod", webClientId: "web" });
      process.env.APP_VARIANT = "development";
      expect(config().plugins).toContainEqual([
        "@react-native-google-signin/google-signin",
        { iosUrlScheme: "esquema-dev" },
      ]);
      expect(config().extra?.googleIds).toEqual({ iosClientId: "ios-dev", webClientId: "web" });
    });
    it("lê EAS_PROJECT_ID", () => {
      // Só a variante dev tem OTA: não depender do APP_VARIANT de quem corre os testes.
      process.env.APP_VARIANT = "development";
      process.env.EAS_PROJECT_ID = "xyz";
      expect(config().updates?.url).toBe("https://u.expo.dev/xyz");
    });
  });
});
