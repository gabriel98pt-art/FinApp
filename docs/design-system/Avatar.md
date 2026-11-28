# Avatar

**Para que serve:** o círculo da pessoa: a foto ou, sem ela (ou com uma foto que não passa `fotoValida`), as iniciais do nome; sem nome, a primeira letra do e-mail.

**Props principais** (`movel/componentes/Avatar.tsx`): `foto`, `nome`, `email`, `tamanho` (lado em pontos, 32 por omissão).

**Estados:** com foto; com iniciais. Decorativo: quem o usa dá o nome acessível ao botão à volta (ver [BotaoPerfil](BotaoPerfil.md)). As iniciais não crescem com a letra do sistema.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 1 e 6): cores do tema, claro e escuro. Dados do banco passam por `fotoValida` (`src/utils/dados/perfil.ts`).

**Exemplo** (`movel/ecras/conta/FolhaConta.tsx`):

```tsx
<Avatar foto={foto} nome={nomeGuardado} email={email} tamanho={72} />
```
