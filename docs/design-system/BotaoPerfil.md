# BotaoPerfil

**Para que serve:** o perfil no canto do cabeçalho. Mostra o [Avatar](Avatar.md) e abre as Definições; de lá, o cartão da conta leva ao ecrã Minha conta (`movel/ecras/EcraConta.tsx`), com Sair, Senha e Apagar conta.

**Props principais** (`movel/componentes/BotaoPerfil.tsx`): nenhuma; lê nome, foto e e-mail das stores.

**Estados:** só o botão (desde o lote A2 as folhas da conta vivem no `EcraConta`, que também tem `perguntaDeSair(pendentes)`: com registos por enviar, a pergunta avisa que ficam guardados no telemóvel).

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 3, 5 e 7): alvo de 44; nome acessível «Perfil de» e o nome; Sair não é vermelho (não apaga dados).

**Exemplo** (`movel/componentes/CabecalhoApp.tsx`):

```tsx
<BotaoPerfil />
```
