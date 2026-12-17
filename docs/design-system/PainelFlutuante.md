# PainelFlutuante

**Para que serve:** painel flutuante centrado sobre um véu escurecido instantâneo, para seletores e menus curtos (`Seletor`, `SeletorData`, `SeletorMes`, `SeletorOrdem`, `SeletorOrdemFolha`), no lugar de abrir folha por cima de folha.

**Props** (`movel/componentes/PainelFlutuante.tsx`): `aberta`, `aoFechar`, `titulo` (obrigatórias); `tituloFixo` (adapta o título ao idioma quando é texto fixo da app).

**Como se desenha:** fora de folhas nativas, publica-se no `AnfitriaoPaineis` da raiz (`movel/app/_layout.tsx`, acima das páginas e dos ecrãs sobrepostos e abaixo do `Toast`, sem `Modal` nativo); quando aberto dentro de um `BottomSheet`, usa `Modal` transparente para subir acima da folha do sistema. Se outro `PainelFlutuante` abrir dentro de um já aberto (qualquer `Seletor`, `SeletorCategoria`, `SeletorData` ou `SeletorMes`), entra como passo lateral dentro do mesmo cartão com seta `←` de voltar, sem empilhar cartão sobre cartão. Véu escurecido (`tema.veu`, sem desfoque de ecrã inteiro para resposta imediata) e cartão centrado com cantos `raio.cartao`, contorno `tema.contorno`, fundo `tema.superficie` e `tema.sombraCartao`. Entra com mola suave (`mola.padrao`) e recolhe em `duracao.rapido` (com movimento reduzido só desvanece).

**Fecha:** ao tocar em qualquer sítio fora do cartão, no botão `×` de `alvo` no cabeçalho, no botão voltar do Android ou com o escape do leitor de ecrã.

**Exemplo** (`movel/componentes/Seletor.tsx`):

```tsx
<PainelFlutuante aberta={aberta} aoFechar={() => setAberta(false)} titulo={adaptar(rotulo)}>
  {opcoes}
</PainelFlutuante>
```
