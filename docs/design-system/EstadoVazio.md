# EstadoVazio

**Para que serve:** o ecrã ou a secção sem nada para mostrar: ícone num quadrado suave, a mensagem e, só quando o título não chega, uma linha de apoio.

**Props principais** (`movel/componentes/EstadoVazio.tsx`): `Icone`, `mensagem` (lida como título), `sub`, `acao` (no máximo um botão por baixo), `emQuadro` (o vazio de uma secção solta, no mesmo quadro de vidro das listas).

**Estados:** solto (sem cartão); em quadro.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 3, 7 e 9): a `acao` é um `Botao` e conta para o limite de um primário por ecrã; sem legendas a mais (a `sub` é opcional).

**Exemplo** (`movel/ecras/SecaoTransferencias.tsx`):

```tsx
<EstadoVazio
  Icone={ArrowLeftRight}
  mensagem={`Nenhuma transferência em ${rotuloMes(mes)}`}
  sub="Toque em + para registar."
/>
```
