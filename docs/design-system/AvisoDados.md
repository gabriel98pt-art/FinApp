# AvisoDados

**Para que serve:** uma linha discreta, com a nuvem riscada a amarelo, a dizer que uma parte dos dados não sincronizou. Os números continuam a valer; o que falhou foi a atualização.

**Props principais** (`movel/componentes/AvisoDados.tsx`): `mensagem` (tem uma frase por omissão).

**Estados:** só um, visível. Quem o usa decide quando o mostra. Chega ao leitor de ecrã como alerta.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 1, 3 e 7): amarelo de aviso, nunca vermelho; texto curto. Para os avisos globais do topo, ver [FaixaSync](FaixaSync.md).

**Exemplo** (`movel/ecras/EcraInicio.tsx`):

```tsx
{
  erroDados && <AvisoDados mensagem="Alguns dados não sincronizaram" />;
}
```
