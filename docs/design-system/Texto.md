# Texto

**Para que serve:** o `Text` do React Native com o idioma da app. Com PT-BR, os filhos que são texto passam pela adaptação; com PT-PT ficam iguais. O nome acessível, se for texto, adapta-se da mesma forma.

**Props principais** (`movel/componentes/Texto.tsx`): as do `Text`, mais `literal` (para dados da pessoa: descrições, categorias, nomes de bancos, que nunca se adaptam).

**Estados:** adaptado ou literal. Só adapta filhos de texto; números e elementos passam iguais.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 1, 2 e 7): cor e tamanho pelo tema (`letra.*`), verificados por `movel/designEstatico.test.ts`.

**Exemplo** (`movel/componentes/Seletor.tsx`):

```tsx
<Texto literal numberOfLines={1} style={{ color: tema.texto, fontSize: letra.titulo }}>
  {texto(valor)}
</Texto>
```
