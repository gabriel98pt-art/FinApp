// O ecrã de prova das fases P0 a P2b (leitura de PDF, faturas, caixa de saída), só na variante
// development: a produção redireciona para o início.
import Constants from "expo-constants";
import { Redirect } from "expo-router";
import { EcraProva } from "../prova/EcraProva";

export default function Prova() {
  if (Constants.expoConfig?.extra?.variante !== "development") return <Redirect href="/" />;
  return <EcraProva />;
}
