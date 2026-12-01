// O que corre quando nasce uma conta, venha do e-mail (`ecras/EcraLogin.tsx`) ou da Apple e do
// Google (`conta/entrarSocial.ts`).
import { atualizarConfig } from "@partilhado/services/cfgService";
import { registrarErro } from "@partilhado/services/erroService";
import { mostrarToast } from "@partilhado/stores/toastStore";

/** Conta nova nasce com o módulo Veículo desligado (a 1.0 não o destaca); as contas antigas e o
 *  `CONFIG_PADRAO` ficam iguais. Se falhar, a conta já existe: só avisa e regista. */
export async function desligarVeiculoNaContaNova(uid: string) {
  try {
    await atualizarConfig(uid, { showVeiculo: false });
  } catch (e) {
    mostrarToast("A conta foi criada, mas não foi possível guardar as definições iniciais.");
    void registrarErro(uid, {
      mensagem: `Criar conta: definições iniciais (${e instanceof Error ? e.message : String(e)})`,
      url: "login",
      timestamp: Date.now(),
    });
  }
}
