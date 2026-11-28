// Modo demo para capturas: a app abre sem login, com dados inventados (`dev/demo/demo.ts`) e com o
// banco apontado para um endereço do próprio aparelho, por isso nada sai para o Firebase. Só existe
// na variante development (a FinApp Dev); na produção o Metro esvazia `dev/demo/` e aqui
// tudo devolve falso. Liga-se com o link `finapp-dev://demo` e desliga-se com `finapp-dev://sair-demo`.
// Cada troca recarrega o JS, porque o Firebase só escolhe o destino ao arrancar. O recarregar só
// existe com o Metro (Debug); numa compilação Release a troca vale na próxima abertura da app.
import Constants from "expo-constants";
import { DevSettings } from "react-native";
import { createMMKV, type MMKV } from "react-native-mmkv";

export const UID_DEMO = "demo";
const CHAVE = "ligado";

// Como a vitrine, decide a variante e não o `__DEV__`: as compilações da FinApp Dev para o simulador
// são Release (o JS vai dentro da app). A produção tem `variante: "production"`.
export function demoPermitido(variante: unknown = Constants.expoConfig?.extra?.variante): boolean {
  return variante === "development";
}

// Armazém próprio, criado só quando o demo é permitido (na produção nem existe). Fica fora do dos
// espelhos, que sair da conta esvazia.
let disco: Pick<MMKV, "getString" | "set" | "remove"> | null = null;
const armazem = () => (disco ??= createMMKV({ id: "finapp-demo" }));

let ligado: boolean | null = null;

/** Lido uma vez por arranque: o Firebase, a sessão e a caixa decidem com este valor ao arrancar,
 *  e mudá-lo a meio deixava-os desencontrados. Só muda com o recarregar de `pedirDemo`. */
export function demoLigado(): boolean {
  ligado ??= demoPermitido() && armazem().getString(CHAVE) === "1";
  return ligado;
}

/** O pedido do link. Fora da variante development não faz nada e devolve falso. Só recarrega quando o estado
 *  muda: no arranque a frio o link volta a chegar depois do recarregar e não pode repetir. */
export function pedirDemo(
  ligar: boolean,
  recarregar = () => DevSettings.reload("modo demo"),
): boolean {
  if (!demoPermitido()) return false;
  const agora = demoLigado();
  if (ligar) armazem().set(CHAVE, "1");
  else armazem().remove(CHAVE);
  if (agora !== ligar) recarregar();
  return true;
}

/** Só para os testes: esquece o valor lido no arranque. */
export function reiniciarModoDemo(): void {
  ligado = null;
  disco = null;
}
