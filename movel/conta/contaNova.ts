// O que corre quando nasce uma conta, venha do e-mail (`ecras/EcraLogin.tsx`) ou da Apple e do
// Google (`conta/entrarSocial.ts`).
import { atualizarConfig } from "@partilhado/services/cfgService";
import { registrarErro } from "@partilhado/services/erroService";
import { mostrarToast } from "@partilhado/stores/toastStore";
import type { ConfigCadastro } from "../registo/cadastroPerfil";

/** Conta nova nasce com o módulo Veículo desligado (a 1.0 não o destaca) e com a marca do cadastro
 *  a `false` (conta nova: ver `registo/cadastroPerfil.ts`), no mesmo `update`; as contas antigas e
 *  o `CONFIG_PADRAO` ficam iguais. Se falhar, a conta já existe: só avisa e regista. */
export async function desligarVeiculoNaContaNova(uid: string) {
  const inicial: Partial<ConfigCadastro> = { showVeiculo: false, cadastroConcluido: false };
  try {
    await atualizarConfig(uid, inicial);
  } catch (e) {
    mostrarToast("A conta foi criada, mas não foi possível guardar as definições iniciais.");
    void registrarErro(uid, {
      mensagem: `Criar conta: definições iniciais (${e instanceof Error ? e.message : String(e)})`,
      url: "login",
      timestamp: Date.now(),
    });
  }
}
