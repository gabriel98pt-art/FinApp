# LogoGoogle

**Para que serve:** o G do Google nas quatro cores oficiais, dentro do botão Continuar com o Google do ecrã de entrada.

**Props principais** (`movel/componentes/LogoGoogle.tsx`): `tamanho` (lado em pontos, `icones.grande` por omissão).

**Estados:** um só. Decorativo: o nome acessível é o do `Botao` à volta. Sem círculo branco, porque vai sobre o `Botao` neutro e o Google aceita o G sobre fundo claro ou escuro.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 1 e 3): as quatro cores são da marca e não vêm do tema (exceção escrita em `movel/designEstatico.test.ts`). O botão é o `Botao`; só o da Apple foge à regra, por exigência da Apple.

**Exemplo** (`movel/ecras/EcraLogin.tsx`):

```tsx
<Botao
  variante="neutro"
  tamanho="grande"
  accessibilityLabel="Continuar com o Google"
  aoTocar={entrar}
>
  <LogoGoogle />
  <Texto style={{ color: tema.texto, fontSize: letra.titulo, fontWeight: peso.forte }}>
    Continuar com o Google
  </Texto>
</Botao>
```
