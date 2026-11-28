# BotaoPerfil

**Para que serve:** o perfil no canto do cabeçalho. Mostra o [Avatar](Avatar.md) e abre a folha Minha conta (`movel/ecras/conta/FolhaConta.tsx`), de onde saem Sair, Trocar senha e Apagar a conta.

**Props principais** (`movel/componentes/BotaoPerfil.tsx`): nenhuma; lê nome, foto e e-mail das stores. Exporta `perguntaDeSair(pendentes)`, a pergunta de Sair.

**Estados:** fechado; Minha conta aberta; as perguntas e folhas seguintes só abrem depois de a Minha conta sair de vez (abrir durante a saída falha no iOS). Com registos por enviar, a pergunta de Sair avisa que ficam guardados no telemóvel.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 3, 5 e 7): alvo de 44; nome acessível «Perfil de» e o nome; Sair não é vermelho (não apaga dados).

**Exemplo** (`movel/componentes/CabecalhoApp.tsx`):

```tsx
<BotaoPerfil />
```
