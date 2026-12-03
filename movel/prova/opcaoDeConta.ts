// Só para testes: o nome de uma conta num seletor, com ou sem o tipo ao lado («Visa A» ou
// «Visa A · crédito», ver `registo/rotuloConta.ts`). Os testes escolhem pelo nome da conta e não
// ficam presos à forma como o seletor a escreve.
export function opcaoDeConta(nome: string): RegExp {
  const escapado = nome.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^${escapado}( · (crédito|conta))?$`);
}
