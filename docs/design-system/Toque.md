# Toque

**Para que serve:** a base de tudo o que se toca e não é `Botao`: o `Pressable` com as duas únicas respostas ao toque da app, iguais em todo o lado.

**Props principais** (`movel/componentes/Toque.tsx`): `resposta` (obrigatória: `encolher` para botões e ícones redondos, `fundo` para linhas de lista), `style` (estilo ou função de premido), e as do `Pressable`.

**Estados:** premido: `encolher` passa a escala para 0,97 (com movimento reduzido, uma ligeira opacidade); `fundo` faz surgir um fundo suave, com o canto do elemento. Ambas em `duracao.rapido`.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 2, 4 e 5): não é um sexto estilo de botão, é controlo próprio (linha, chip, ícone); quem usa garante alvo de 44, papel e nome acessível.

**Exemplo** (`movel/componentes/BotaoPerfil.tsx`):

```tsx
<Toque
  resposta="encolher"
  accessibilityRole="button"
  accessibilityLabel={nome ? `Perfil de ${nome}` : "Perfil"}
  onPress={() => setAberta(true)}
  style={{ width: alvo, height: alvo, justifyContent: "center" }}
>
  <Avatar foto={foto} nome={nome} email={email} tamanho={32} />
</Toque>
```
