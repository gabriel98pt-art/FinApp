import { Redirect } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuthStore } from "@partilhado/stores/authStore";
import { EcraLogin } from "../ecras/EcraLogin";
import { useTema } from "../tema";

export default function Login() {
  const tema = useTema();
  const status = useAuthStore((s) => s.status);
  if (status === "autenticado") return <Redirect href="/" />;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tema.fundo }}>
      <EcraLogin />
    </SafeAreaView>
  );
}
