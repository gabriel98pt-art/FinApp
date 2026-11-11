import { ActivityIndicator } from "react-native";
import { Redirect } from "expo-router";
import { useAuthStore } from "@partilhado/stores/authStore";
import { EcraProva } from "../prova/EcraProva";
import { useContaPronta } from "../sessao/syncEstado";
import { useTema } from "../tema";

export default function Inicio() {
  const tema = useTema();
  const status = useAuthStore((s) => s.status);
  const pronta = useContaPronta();
  if (!pronta) {
    return <ActivityIndicator style={{ flex: 1 }} color={tema.destaque} />;
  }
  if (status === "deslogado") return <Redirect href="/login" />;
  return <EcraProva />;
}
