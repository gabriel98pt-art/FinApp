// Plugin Expo só para iOS: copia `RegistarPagamentoWalletIntent.swift` para o projeto Xcode
// durante o `prebuild` e acrescenta-o ao alvo da app, expondo a ação no app Atalhos do iPhone.
const fs = require("node:fs");
const path = require("node:path");
const { IOSConfig, withDangerousMod, withXcodeProject } = require("expo/config-plugins");

const FICHEIRO = "RegistarPagamentoWalletIntent.swift";

function comAtalhoWallet(config) {
  config = withDangerousMod(config, [
    "ios",
    (cfg) => {
      const origem = path.join(__dirname, FICHEIRO);
      const nomeProjeto = cfg.modRequest.projectName;
      const destino = path.join(cfg.modRequest.platformProjectRoot, nomeProjeto, FICHEIRO);
      fs.copyFileSync(origem, destino);
      return cfg;
    },
  ]);

  config = withXcodeProject(config, (cfg) => {
    const project = cfg.modResults;
    const nomeProjeto = cfg.modRequest.projectName;
    const caminhoRelativo = `${nomeProjeto}/${FICHEIRO}`;
    if (!project.hasFile(caminhoRelativo)) {
      IOSConfig.XcodeUtils.addBuildSourceFileToGroup({
        filepath: caminhoRelativo,
        groupName: nomeProjeto,
        project,
      });
    }
    return cfg;
  });

  return config;
}

module.exports = comAtalhoWallet;
