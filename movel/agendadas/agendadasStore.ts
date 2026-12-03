// O espelho dos agendados no telemóvel (MMKV, como os outros espelhos): o sino e os avisos
// funcionam sem rede. Quem o alimenta é `registo/registarAgendadas.ts`, nunca um ecrã.
import { criarStoreEspelho } from "@partilhado/stores/storeEspelho";
import type { Agendada } from "./agendadas";

export const useAgendadasStore = criarStoreEspelho<{
  itens: Agendada[];
  carregado: boolean;
  erro: boolean;
}>("finapp-agendadas", { itens: [], carregado: false, erro: false });
