# ArranqueAnimado

**Para que serve:** a camada do arranque a frio. O anel de três cores do ícone dá uma volta e, dentro dele, o papel começa em branco e as três linhas escrevem-se uma a uma; depois desvanece para a app. Desenho completo em [arranque-animado.md](../planos/arranque-animado.md).

**Props principais** (`movel/componentes/ArranqueAnimado.tsx`): `aoSair`, opcional, chamado uma vez quando começa a desvanecer (o `app/_layout.tsx` usa-o para devolver a barra de estado ao tema).

**Estados:** visível (tapa os toques), a sair (desvanece em `duracao.saida` e deixa passar os toques) e desmontada (não volta nesta abertura). Fica pelo menos `duracao.arranqueMinimo` (1400 ms) e sai logo que a conta esteja pronta; no máximo `duracao.arranqueMaximo` (4200 ms), mesmo sem resposta da conta. Com «Reduzir movimento»: sem giro, as três linhas aparecem juntas (esperam e desvanecem em `duracao.rapido`) e o mínimo é 600 ms. Escondida do leitor de ecrã (o esqueleto por baixo já anuncia que a app carrega).

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 1, 2 e 6): cores só de `CORES_ARRANQUE` (fixas nos 12 temas), tempos só de `duracao`, só transformações e opacidade.

**Exemplo** (`movel/app/_layout.tsx`):

```tsx
<ArranqueAnimado aoSair={() => setArranque(false)} />
```
