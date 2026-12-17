# EcraSobreposto

**Para que serve:** ecrã cheio por cima da página e da barra de abas, com seta de voltar e título. Não é uma folha nativa: trocar de ecrã é instantâneo, sem esperar pela saída da folha do iOS. Usa-se no detalhe de uma conta ou cartão e nos Serviços de prestações.

**Props** (`movel/componentes/EcraSobreposto.tsx`, as mesmas do `BottomSheet`): `aberta`, `aoFechar`, `titulo` (obrigatórias); `tituloFixo`, `aoVoltar` e `rotuloVoltar` (seta de voltar a um passo anterior do mesmo ecrã), `temAlteracoes` (pergunta antes de fechar), `aoFicarFechada` (corre uma vez quando a saída acaba), `refRolagem`.

**Como se desenha:** vista absoluta animada com o Reanimated (mola `mola.padrao`, entra da direita; com movimento reduzido só desvanece em `duracao.rapido`). Fica num anfitrião (`AnfitriaoSobrepostos`) montado na raiz, por cima da barra de abas e por baixo do `Toast`; sem anfitrião desenha-se no sítio. Cabeçalho: título centrado em `letra.destaque` (até 2 linhas) e seta de `alvo` na mesma faixa, por baixo do entalhe; o conteúdo rola com `espaco.margem`.

**Fecha:** com a seta, com o arrasto a partir da borda esquerda (o gesto de voltar do iOS) e com o escape do leitor de ecrã (dois dedos em Z).

**`EntradaEscalonada`:** cada bloco do conteúdo sobe e aparece com um atraso por posição (`duracao.escalonar`); sem movimento fica logo à vista.

**Regras que lhe tocam:** um só `primario` por ecrã; passos dentro do mesmo ecrã (Pagar, Ajustar) em vez de outra folha por cima; avisos e alertas por cima sem fechar o ecrã; claro e escuro.

**Exemplo** (`movel/ecras/EcraCartoes.tsx`):

```tsx
<EcraSobreposto aberta={aberta} aoFechar={fechar} titulo={conta.nome}>
  <EntradaEscalonada indice={0}>{cartaoGrande}</EntradaEscalonada>
</EcraSobreposto>
```
