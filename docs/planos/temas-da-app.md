# Temas da app

> **Fonte certa dos contrastes: o teste `movel/temasContraste.test.ts`.** Mede os 4 temas, em claro e em escuro, sobre o fundo liso e sobre o centro de cada mancha, e fica com o pior caso. Algumas linhas das tabelas abaixo têm números de antes dos ajustes de 01/12/2026 (ver «Ajustes depois da medição sobre as manchas»).

Especificação dos 4 temas da app nativa (`movel/`), decidida a 01/12/2026 pelo Gabriel e pelo advisor. É o ponto 1 de [remodelacao-depois-da-1.0.md](remodelacao-depois-da-1.0.md). Está no código desde 01/12/2026 (ver [movel.md](../movel.md), secção Os 4 temas).

## Decisões

- **4 temas:** Terracota, Noite azul, Anel laranja e Papel e tinta. Cada um tem claro e escuro.
- **Por omissão:** Anel laranja (o tema do ícone).
- **Claro e escuro:** em Definições › Aparência, a linha que era Tema (Sistema, Escuro, Claro) passa a chamar-se Aparência. A linha nova chama-se Tema e mostra os 4 nomes; as duas escolhas são independentes.
- **Onde se guarda:** no aparelho, num store da nativa (`src/` está congelado). Não se usa `cfg.theme`.
- **Cores do aplicativo (`cfg.coresApp`):** só valem no Terracota. Nos outros três temas ignoram-se e a linha esconde-se; as cores guardadas na conta ficam intactas.
- **Botão primário:** usa o acento no Noite azul e no Anel laranja. No Terracota e no Papel e tinta fica a tinta ou creme, como hoje.
- **`contornoBotao`:** campo novo do tipo `Tema`, presente nos 4 temas. Só o Anel laranja claro tem cor; nos outros é `transparent`.
- **`acentoGrafico`:** campo novo do tipo `Tema`, para anéis, barras e linhas dos gráficos. Só o Anel laranja claro difere do destaque (`#de6f0a`); nos outros é igual ao `destaque`.
- **Vidro:** a barra de abas e o topo mantêm o vidro com desfoque em todos os temas (padrão comum com a TVDE Pro). Os cartões só são translúcidos no Terracota e no Noite azul; no Anel laranja e no Papel e tinta são sólidos.

## Cores do ícone

Medidas em `movel/assets/icon.png`:

| Parte             | Cor       |
| ----------------- | --------- |
| Fundo             | `#0a1622` |
| Folha de papel    | `#f5f7fa` |
| Anel, laranja     | `#fa933c` |
| Anel, verde       | `#4bde80` |
| Anel, azul        | `#60a6fc` |
| Traço cor-de-rosa | `#fc7188` |

Os três temas novos partilham a mesma base fria: tinta `#0a1622`, papel `#f5f7fa`, verde, cor-de-rosa. Mudam o acento, as manchas do fundo e o material dos cartões.

## Como ler as tabelas

- Os nomes dos campos são os do tipo `Tema` de `movel/tema.ts`, pela mesma ordem, mais `contornoBotao`.
- `sombra("cor", y, desfoque, opacidade)` é a função `sombra` de `movel/tema.ts`.
- O tipo `Tema` só tem duas cores de texto (`texto` e `textoSuave`). O terceiro nível de texto distingue-se pelo tamanho (`letra.rotulo`), com a cor `textoSuave`.
- Os valores do Terracota são os que estão hoje no código, sem alteração.
- Nos temas de cartões sólidos, `vidro` é uma cor opaca: o cartão continua a ser pintado por `estiloVidro`, sem código novo.
- No Papel e tinta as três manchas são iguais ao fundo (fundo liso) e a sombra dos cartões tem opacidade 0.
- O cartão de destaque (`degrade`) do Noite azul é o que a função `degradeDoAcento` já devolve para o acento do tema claro. O do Anel laranja é um valor próprio, o laranja escuro do ícone `#b4570a` (o mesmo do contorno do botão), numa cor única. Em ambos usa-se o mesmo nos dois modos, como no Terracota.
- Contrastes pela fórmula da WCAG 2.2, truncados a uma casa. As cores translúcidas foram primeiro compostas sobre o que têm por baixo. «Pior mancha» é o pior caso entre o fundo e as três manchas. Os valores das tabelas de contrastes são sobre o fundo liso. O teste (`movel/temasContraste.test.ts`) mede tudo também sobre o centro de cada mancha (ao rolar, os cartões passam pelos cantos do ecrã); ver Ajustes depois da medição sobre as manchas.
- Botão secundário: letra `destaqueTexto` sobre o destaque a 14 %. Botão de apagar: letra `vermelho` sobre o vermelho a 12 %. Como em `movel/componentes/Botao.tsx`.

## Terracota (`terracota`)

O tema de hoje, sem mexer num único valor. Cartões de vidro quente.

| Campo            | Para que serve                                | Claro                                                                 | Escuro                                                        |
| ---------------- | --------------------------------------------- | --------------------------------------------------------------------- | ------------------------------------------------------------- |
| `fundo`          | Fundo da página                               | `#fbf3ea`                                                             | `#15100c`                                                     |
| `fundoMesh`      | Manchas do fundo (3)                          | `#ffe2c8`, `#ffd3b0`, `#f9d9bf`                                       | `#3a2416`, `#40220f`, `#3a2215`                               |
| `superficie`     | Superfície 1                                  | `#fffaf5`                                                             | `#2a201a`                                                     |
| `superficie2`    | Superfície 2 (botão neutro)                   | `#f4eadf`                                                             | `#332820`                                                     |
| `superficie3`    | Superfície 3                                  | `#e9dccb`                                                             | `#3e3128`                                                     |
| `texto`          | Texto principal                               | `#1c1712`                                                             | `#f6eee7`                                                     |
| `textoSuave`     | Texto secundário                              | `#64584e`                                                             | `#b9aa9d`                                                     |
| `contorno`       | Contorno                                      | `rgba(60, 40, 20, 0.12)`                                              | `rgba(255, 235, 215, 0.1)`                                    |
| `separador`      | Linha entre itens                             | `rgba(60, 40, 20, 0.1)`                                               | `rgba(255, 235, 215, 0.09)`                                   |
| `destaque`       | Destaque (anéis, barras)                      | `#e8703a`                                                             | `#f0844f`                                                     |
| `destaqueTexto`  | Destaque como texto                           | `#974926`                                                             | `#f0844f`                                                     |
| `sobreDestaque`  | Letra sobre o destaque                        | `#1c1712`                                                             | `#1a120d`                                                     |
| `botao`          | Botão primário                                | `#1c1712`                                                             | `#f6eee7`                                                     |
| `sobreBotao`     | Letra do botão primário                       | `#ffffff`                                                             | `#1a120d`                                                     |
| `contornoBotao`  | Contorno do botão primário (1 pt, por dentro) | `transparent`                                                         | `transparent`                                                 |
| `verde`          | Receita                                       | `#096b5e`                                                             | `#3ccbb5`                                                     |
| `vermelho`       | Despesa, aviso negativo e apagar              | `#b11f4b`                                                             | `#fd7b97`                                                     |
| `amarelo`        | Aviso                                         | `#7f520f`                                                             | `#f2c14e`                                                     |
| `roxo`           | Roxo                                          | `#6d42c4`                                                             | `#b08dfc`                                                     |
| `degrade`        | Cartão de destaque (início, fim)              | `#c94e1a`, `#b34314`                                                  | `#c94e1a`, `#b34314`                                          |
| `sobreDegrade`   | Letra sobre o cartão de destaque              | `#ffffff`                                                             | `#ffffff`                                                     |
| `vidro`          | Fundo dos cartões                             | `rgba(255, 255, 255, 0.74)`                                           | `rgba(48, 36, 29, 0.62)`                                      |
| `vidroSolido`    | Barra de abas e topo (com desfoque)           | `#fffaf5`                                                             | `#2a201a`                                                     |
| `vidroContorno`  | Borda dos cartões                             | `rgba(255, 255, 255, 0.75)`                                           | `rgba(255, 235, 215, 0.08)`                                   |
| `suaveVerde`     | Fundo suave de receita                        | `#ddf3ee`                                                             | `rgba(60, 203, 181, 0.16)`                                    |
| `suaveVermelho`  | Fundo suave de despesa                        | `#fbe3ea`                                                             | `rgba(253, 123, 151, 0.16)`                                   |
| `suaveAmarelo`   | Fundo suave de aviso                          | `#fbefd6`                                                             | `rgba(242, 193, 78, 0.16)`                                    |
| `abaAtiva`       | Círculo da aba ativa                          | `#1c1712`                                                             | `#f6eee7`                                                     |
| `sobreAbaAtiva`  | Ícone da aba ativa                            | `#ffffff`                                                             | `#1a120d`                                                     |
| `veu`            | Véu atrás de folhas                           | `rgba(0, 0, 0, 0.45)`                                                 | `rgba(0, 0, 0, 0.45)`                                         |
| `sombraCartao`   | Sombra dos cartões                            | `sombra("#783c1e", 10, 30, 0.1)`                                      | `sombra("#000000", 10, 30, 0.28)`                             |
| `sombraDestaque` | Sombra do cartão de destaque                  | `sombra("#b34314", 12, 30, 0.2)`                                      | `sombra("#b34314", 12, 30, 0.2)`                              |
| `sombraBarra`    | Sombra da barra de abas                       | `0 1px 2px rgba(60, 40, 20, 0.1), 0 6px 24px rgba(120, 60, 30, 0.18)` | `0 1px 2px rgba(0, 0, 0, 0.4), 0 8px 24px rgba(0, 0, 0, 0.5)` |
| `vidroBrilho`    | Brilho no topo da barra                       | `rgba(255, 255, 255, 0.9)`                                            | `rgba(255, 235, 215, 0.14)`                                   |

**Contrastes de Terracota** (mínimo: 4,5 para letra, 3 para formas)

| Par                                               | Mínimo | Claro | Escuro |
| ------------------------------------------------- | ------ | ----- | ------ |
| Texto principal no fundo (pior mancha)            | 4,5    | 12,8  | 12,5   |
| Texto principal no cartão                         | 4,5    | 16,4  | 12,9   |
| Texto secundário no fundo (pior mancha)           | 4,5    | 4,9   | 6,3    |
| Texto secundário no cartão                        | 4,5    | 6,3   | 6,5    |
| Texto secundário na superfície 2                  | 4,5    | 5,8   | 6,3    |
| Letra do botão primário                           | 4,5    | 17,7  | 16,1   |
| Botão primário (ou o seu contorno) contra o fundo | 3,0    | 16,1  | 14,5   |
| Botão secundário: letra no seu fundo              | 4,5    | 5,3   | 5,0    |
| Botão neutro: letra no seu fundo                  | 4,5    | 14,9  | 12,4   |
| Botão de apagar: letra no seu fundo               | 4,5    | 5,2   | 5,5    |
| Destaque como texto no fundo                      | 4,5    | 4,6   | 5,5    |
| Destaque como texto no cartão                     | 4,5    | 5,8   | 5,7    |
| Letra sobre o destaque                            | 4,5    | 5,7   | 7,1    |
| Destaque (anel, barra) contra o cartão            | 3,0    | 3,0   | 6,4    |
| Receita no cartão                                 | 4,5    | 5,9   | 7,3    |
| Receita no seu fundo suave                        | 4,5    | 5,5   | 6,0    |
| Despesa no cartão                                 | 4,5    | 6,1   | 5,9    |
| Despesa no seu fundo suave                        | 4,5    | 5,4   | 5,1    |
| Aviso no cartão                                   | 4,5    | 6,2   | 8,8    |
| Aviso no seu fundo suave                          | 4,5    | 5,9   | 6,8    |
| Roxo no cartão                                    | 4,5    | 6,0   | 5,7    |
| Letra no cartão de destaque (ponto mais claro)    | 4,5    | 4,5   | 4,5    |
| Ícone da aba ativa no círculo                     | 4,5    | 17,7  | 16,1   |
| Círculo da aba ativa contra a barra               | 3,0    | 17,1  | 14,0   |
| Ícone de aba inativa (texto secundário) na barra  | 4,5    | 6,6   | 7,1    |

## Noite azul (`noite-azul`)

Fria, calma e exata. Cartões de vidro frio sobre manchas azuis.

| Campo            | Para que serve                                | Claro                                                                | Escuro                                                        |
| ---------------- | --------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------- |
| `fundo`          | Fundo da página                               | `#eef2f7`                                                            | `#0a1622`                                                     |
| `fundoMesh`      | Manchas do fundo (3)                          | `#cfe0f7`, `#d6e6fa`, `#dbe7f6`                                      | `#1b3a5e`, `#16324f`, `#18344f`                               |
| `superficie`     | Superfície 1                                  | `#ffffff`                                                            | `#142232`                                                     |
| `superficie2`    | Superfície 2 (botão neutro)                   | `#eaeef3`                                                            | `#1b2c3f`                                                     |
| `superficie3`    | Superfície 3                                  | `#dce3ea`                                                            | `#24384d`                                                     |
| `texto`          | Texto principal                               | `#0a1622`                                                            | `#f5f7fa`                                                     |
| `textoSuave`     | Texto secundário                              | `#4d5c6c`                                                            | `#9aaabb`                                                     |
| `contorno`       | Contorno                                      | `rgba(10, 22, 34, 0.12)`                                             | `rgba(214, 230, 250, 0.12)`                                   |
| `separador`      | Linha entre itens                             | `rgba(10, 22, 34, 0.1)`                                              | `rgba(214, 230, 250, 0.1)`                                    |
| `destaque`       | Destaque (anéis, barras)                      | `#1c64c8`                                                            | `#60a6fc`                                                     |
| `destaqueTexto`  | Destaque como texto                           | `#1757b0`                                                            | `#73b1fc`                                                     |
| `sobreDestaque`  | Letra sobre o destaque                        | `#ffffff`                                                            | `#0a1622`                                                     |
| `botao`          | Botão primário                                | `#1c64c8`                                                            | `#60a6fc`                                                     |
| `sobreBotao`     | Letra do botão primário                       | `#ffffff`                                                            | `#0a1622`                                                     |
| `contornoBotao`  | Contorno do botão primário (1 pt, por dentro) | `transparent`                                                        | `transparent`                                                 |
| `verde`          | Receita                                       | `#12753a`                                                            | `#4bde80`                                                     |
| `vermelho`       | Despesa, aviso negativo e apagar              | `#c0213e`                                                            | `#fc889b`                                                     |
| `amarelo`        | Aviso                                         | `#7a5200`                                                            | `#f2c14e`                                                     |
| `roxo`           | Roxo                                          | `#6d42c4`                                                            | `#b08dfc`                                                     |
| `degrade`        | Cartão de destaque (início, fim)              | `#1752a4`, `#14468c`                                                 | `#1752a4`, `#14468c`                                          |
| `sobreDegrade`   | Letra sobre o cartão de destaque              | `#ffffff`                                                            | `#ffffff`                                                     |
| `vidro`          | Fundo dos cartões                             | `rgba(255, 255, 255, 0.74)`                                          | `rgba(28, 46, 66, 0.62)`                                      |
| `vidroSolido`    | Barra de abas e topo (com desfoque)           | `#ffffff`                                                            | `#142232`                                                     |
| `vidroContorno`  | Borda dos cartões                             | `rgba(255, 255, 255, 0.75)`                                          | `rgba(214, 230, 250, 0.08)`                                   |
| `suaveVerde`     | Fundo suave de receita                        | `#dcf5e6`                                                            | `rgba(75, 222, 128, 0.16)`                                    |
| `suaveVermelho`  | Fundo suave de despesa                        | `#fce4e9`                                                            | `rgba(252, 113, 136, 0.16)`                                   |
| `suaveAmarelo`   | Fundo suave de aviso                          | `#fbefd6`                                                            | `rgba(242, 193, 78, 0.16)`                                    |
| `abaAtiva`       | Círculo da aba ativa                          | `#0a1622`                                                            | `#f5f7fa`                                                     |
| `sobreAbaAtiva`  | Ícone da aba ativa                            | `#ffffff`                                                            | `#0a1622`                                                     |
| `veu`            | Véu atrás de folhas                           | `rgba(0, 0, 0, 0.45)`                                                | `rgba(0, 0, 0, 0.45)`                                         |
| `sombraCartao`   | Sombra dos cartões                            | `sombra("#0a1622", 10, 30, 0.1)`                                     | `sombra("#000000", 10, 30, 0.28)`                             |
| `sombraDestaque` | Sombra do cartão de destaque                  | `sombra("#14468c", 12, 30, 0.2)`                                     | `sombra("#14468c", 12, 30, 0.2)`                              |
| `sombraBarra`    | Sombra da barra de abas                       | `0 1px 2px rgba(10, 22, 34, 0.1), 0 6px 24px rgba(10, 22, 34, 0.16)` | `0 1px 2px rgba(0, 0, 0, 0.4), 0 8px 24px rgba(0, 0, 0, 0.5)` |
| `vidroBrilho`    | Brilho no topo da barra                       | `rgba(255, 255, 255, 0.9)`                                           | `rgba(214, 230, 250, 0.14)`                                   |

**Contrastes de Noite azul** (mínimo: 4,5 para letra, 3 para formas)

| Par                                               | Mínimo | Claro | Escuro |
| ------------------------------------------------- | ------ | ----- | ------ |
| Texto principal no fundo (pior mancha)            | 4,5    | 13,6  | 10,7   |
| Texto principal no cartão                         | 4,5    | 16,9  | 12,0   |
| Texto secundário no fundo (pior mancha)           | 4,5    | 5,1   | 4,8    |
| Texto secundário no cartão                        | 4,5    | 6,3   | 5,4    |
| Texto secundário na superfície 2                  | 4,5    | 5,8   | 5,9    |
| Letra do botão primário                           | 4,5    | 5,6   | 7,2    |
| Botão primário (ou o seu contorno) contra o fundo | 3,0    | 5,0   | 6,1    |
| Botão secundário: letra no seu fundo              | 4,5    | 5,5   | 4,8    |
| Botão neutro: letra no seu fundo                  | 4,5    | 15,6  | 13,2   |
| Botão de apagar: letra no seu fundo               | 4,5    | 4,7   | 4,9    |
| Destaque como texto no fundo                      | 4,5    | 5,1   | 4,6    |
| Destaque como texto no cartão                     | 4,5    | 6,4   | 5,1    |
| Letra sobre o destaque                            | 4,5    | 5,6   | 7,2    |
| Destaque (anel, barra) contra o cartão            | 3,0    | 5,5   | 6,1    |
| Receita no cartão                                 | 4,5    | 5,3   | 7,3    |
| Receita no seu fundo suave                        | 4,5    | 5,0   | 6,2    |
| Despesa no cartão                                 | 4,5    | 5,4   | 4,8    |
| Despesa no seu fundo suave                        | 4,5    | 4,8   | 4,6    |
| Aviso no cartão                                   | 4,5    | 6,4   | 7,6    |
| Aviso no seu fundo suave                          | 4,5    | 6,0   | 6,5    |
| Roxo no cartão                                    | 4,5    | 6,0   | 4,9    |
| Letra no cartão de destaque (ponto mais claro)    | 4,5    | 7,5   | 7,5    |
| Ícone da aba ativa no círculo                     | 4,5    | 18,2  | 17,0   |
| Círculo da aba ativa contra a barra               | 3,0    | 18,1  | 15,0   |
| Ícone de aba inativa (texto secundário) na barra  | 4,5    | 6,8   | 6,7    |

## Anel laranja (`anel-laranja`)

O tema por omissão: o laranja do anel sobre o azul-marinho e o papel do ícone. Cartões sólidos; manchas muito leves das três cores do anel.

| Campo            | Para que serve                                | Claro                                                                | Escuro                                                        |
| ---------------- | --------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------- |
| `fundo`          | Fundo da página                               | `#f5f7fa`                                                            | `#0a1622`                                                     |
| `fundoMesh`      | Manchas do fundo (3)                          | `#ffecdb`, `#e6effc`, `#e4f6ec`                                      | `#2a1f17`, `#11263c`, `#0f2a22`                               |
| `superficie`     | Superfície 1                                  | `#ffffff`                                                            | `#142232`                                                     |
| `superficie2`    | Superfície 2 (botão neutro)                   | `#eaeef3`                                                            | `#1b2c3f`                                                     |
| `superficie3`    | Superfície 3                                  | `#dce3ea`                                                            | `#24384d`                                                     |
| `texto`          | Texto principal                               | `#0a1622`                                                            | `#f5f7fa`                                                     |
| `textoSuave`     | Texto secundário                              | `#4d5c6c`                                                            | `#9aaabb`                                                     |
| `contorno`       | Contorno                                      | `rgba(10, 22, 34, 0.12)`                                             | `rgba(214, 230, 250, 0.12)`                                   |
| `separador`      | Linha entre itens                             | `rgba(10, 22, 34, 0.1)`                                              | `rgba(214, 230, 250, 0.1)`                                    |
| `destaque`       | Destaque (anéis, barras)                      | `#fa933c`                                                            | `#fa933c`                                                     |
| `destaqueTexto`  | Destaque como texto                           | `#984a08`                                                            | `#fa933c`                                                     |
| `sobreDestaque`  | Letra sobre o destaque                        | `#0a1622`                                                            | `#0a1622`                                                     |
| `botao`          | Botão primário                                | `#fa933c`                                                            | `#fa933c`                                                     |
| `sobreBotao`     | Letra do botão primário                       | `#0a1622`                                                            | `#0a1622`                                                     |
| `contornoBotao`  | Contorno do botão primário (1 pt, por dentro) | `#b4570a`                                                            | `transparent`                                                 |
| `verde`          | Receita                                       | `#12753a`                                                            | `#4bde80`                                                     |
| `vermelho`       | Despesa, aviso negativo e apagar              | `#c2213f`                                                            | `#fc7188`                                                     |
| `amarelo`        | Aviso                                         | `#7a5200`                                                            | `#f2c14e`                                                     |
| `roxo`           | Roxo                                          | `#6d42c4`                                                            | `#b08dfc`                                                     |
| `degrade`        | Cartão de destaque (início, fim)              | `#b4570a`, `#b4570a`                                                 | `#b4570a`, `#b4570a`                                          |
| `sobreDegrade`   | Letra sobre o cartão de destaque              | `#ffffff`                                                            | `#ffffff`                                                     |
| `vidro`          | Fundo dos cartões                             | `#ffffff`                                                            | `#142232`                                                     |
| `vidroSolido`    | Barra de abas e topo (com desfoque)           | `#ffffff`                                                            | `#142232`                                                     |
| `vidroContorno`  | Borda dos cartões                             | `#dde3ea`                                                            | `#24364a`                                                     |
| `suaveVerde`     | Fundo suave de receita                        | `#dcf5e6`                                                            | `rgba(75, 222, 128, 0.16)`                                    |
| `suaveVermelho`  | Fundo suave de despesa                        | `#fce4e9`                                                            | `rgba(252, 113, 136, 0.16)`                                   |
| `suaveAmarelo`   | Fundo suave de aviso                          | `#fbefd6`                                                            | `rgba(242, 193, 78, 0.16)`                                    |
| `abaAtiva`       | Círculo da aba ativa                          | `#0a1622`                                                            | `#f5f7fa`                                                     |
| `sobreAbaAtiva`  | Ícone da aba ativa                            | `#ffffff`                                                            | `#0a1622`                                                     |
| `veu`            | Véu atrás de folhas                           | `rgba(0, 0, 0, 0.45)`                                                | `rgba(0, 0, 0, 0.45)`                                         |
| `sombraCartao`   | Sombra dos cartões                            | `sombra("#0a1622", 6, 18, 0.07)`                                     | `sombra("#000000", 10, 30, 0.28)`                             |
| `sombraDestaque` | Sombra do cartão de destaque                  | `sombra("#b4570a", 12, 30, 0.2)`                                     | `sombra("#b4570a", 12, 30, 0.2)`                              |
| `sombraBarra`    | Sombra da barra de abas                       | `0 1px 2px rgba(10, 22, 34, 0.1), 0 6px 24px rgba(10, 22, 34, 0.16)` | `0 1px 2px rgba(0, 0, 0, 0.4), 0 8px 24px rgba(0, 0, 0, 0.5)` |
| `vidroBrilho`    | Brilho no topo da barra                       | `rgba(255, 255, 255, 0.9)`                                           | `rgba(214, 230, 250, 0.14)`                                   |

**Contrastes de Anel laranja** (mínimo: 4,5 para letra, 3 para formas)

| Par                                               | Mínimo | Claro                 | Escuro |
| ------------------------------------------------- | ------ | --------------------- | ------ |
| Texto principal no fundo (pior mancha)            | 4,5    | 15,7                  | 14,2   |
| Texto principal no cartão                         | 4,5    | 18,2                  | 14,9   |
| Texto secundário no fundo (pior mancha)           | 4,5    | 5,9                   | 6,4    |
| Texto secundário no cartão                        | 4,5    | 6,8                   | 6,7    |
| Texto secundário na superfície 2                  | 4,5    | 5,8                   | 5,9    |
| Letra do botão primário                           | 4,5    | 8,0                   | 8,0    |
| Botão primário (ou o seu contorno) contra o fundo | 3,0    | 4,5                   | 7,1    |
| Botão secundário: letra no seu fundo              | 4,5    | 5,6                   | 5,6    |
| Botão neutro: letra no seu fundo                  | 4,5    | 15,6                  | 13,2   |
| Botão de apagar: letra no seu fundo               | 4,5    | 4,8                   | 5,1    |
| Destaque como texto no fundo                      | 4,5    | 5,4                   | 6,7    |
| Destaque como texto no cartão                     | 4,5    | 6,3                   | 7,1    |
| Letra sobre o destaque                            | 4,5    | 8,0                   | 8,0    |
| Destaque (anel, barra) contra o cartão            | 3,0    | 3,2 (`acentoGrafico`) | 7,1    |
| Receita no cartão                                 | 4,5    | 5,7                   | 9,2    |
| Receita no seu fundo suave                        | 4,5    | 5,0                   | 6,5    |
| Despesa no cartão                                 | 4,5    | 5,8                   | 6,0    |
| Despesa no seu fundo suave                        | 4,5    | 4,8                   | 4,7    |
| Aviso no cartão                                   | 4,5    | 6,9                   | 9,5    |
| Aviso no seu fundo suave                          | 4,5    | 6,0                   | 6,7    |
| Roxo no cartão                                    | 4,5    | 6,5                   | 6,1    |
| Letra no cartão de destaque (ponto mais claro)    | 4,5    | 4,8                   | 4,8    |
| Ícone da aba ativa no círculo                     | 4,5    | 18,2                  | 17,0   |
| Círculo da aba ativa contra a barra               | 3,0    | 18,2                  | 15,0   |
| Ícone de aba inativa (texto secundário) na barra  | 4,5    | 6,8                   | 6,7    |

## Papel e tinta (`papel-e-tinta`)

Sóbria como um extrato: tudo plano, sem manchas nem sombra nos cartões; cor só nos números e gráficos.

| Campo            | Para que serve                                | Claro                                                                | Escuro                                                        |
| ---------------- | --------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------- |
| `fundo`          | Fundo da página                               | `#f5f7fa`                                                            | `#0a1622`                                                     |
| `fundoMesh`      | Manchas do fundo (3)                          | `#f5f7fa`, `#f5f7fa`, `#f5f7fa`                                      | `#0a1622`, `#0a1622`, `#0a1622`                               |
| `superficie`     | Superfície 1                                  | `#ffffff`                                                            | `#111e2c`                                                     |
| `superficie2`    | Superfície 2 (botão neutro)                   | `#eaeef3`                                                            | `#1b2c3f`                                                     |
| `superficie3`    | Superfície 3                                  | `#dce3ea`                                                            | `#24384d`                                                     |
| `texto`          | Texto principal                               | `#0a1622`                                                            | `#f5f7fa`                                                     |
| `textoSuave`     | Texto secundário                              | `#4d5c6c`                                                            | `#9aaabb`                                                     |
| `contorno`       | Contorno                                      | `rgba(10, 22, 34, 0.12)`                                             | `rgba(214, 230, 250, 0.12)`                                   |
| `separador`      | Linha entre itens                             | `rgba(10, 22, 34, 0.1)`                                              | `rgba(214, 230, 250, 0.1)`                                    |
| `destaque`       | Destaque (anéis, barras)                      | `#0a1622`                                                            | `#f5f7fa`                                                     |
| `destaqueTexto`  | Destaque como texto                           | `#0a1622`                                                            | `#f5f7fa`                                                     |
| `sobreDestaque`  | Letra sobre o destaque                        | `#f5f7fa`                                                            | `#0a1622`                                                     |
| `botao`          | Botão primário                                | `#0a1622`                                                            | `#f5f7fa`                                                     |
| `sobreBotao`     | Letra do botão primário                       | `#f5f7fa`                                                            | `#0a1622`                                                     |
| `contornoBotao`  | Contorno do botão primário (1 pt, por dentro) | `transparent`                                                        | `transparent`                                                 |
| `verde`          | Receita                                       | `#12753a`                                                            | `#4bde80`                                                     |
| `vermelho`       | Despesa, aviso negativo e apagar              | `#c2213f`                                                            | `#fc7188`                                                     |
| `amarelo`        | Aviso                                         | `#7a5200`                                                            | `#f2c14e`                                                     |
| `roxo`           | Roxo                                          | `#6d42c4`                                                            | `#b08dfc`                                                     |
| `degrade`        | Cartão de destaque (início, fim)              | `#16283b`, `#0a1622`                                                 | `#24384d`, `#1b2c3f`                                          |
| `sobreDegrade`   | Letra sobre o cartão de destaque              | `#ffffff`                                                            | `#ffffff`                                                     |
| `vidro`          | Fundo dos cartões                             | `#ffffff`                                                            | `#111e2c`                                                     |
| `vidroSolido`    | Barra de abas e topo (com desfoque)           | `#ffffff`                                                            | `#111e2c`                                                     |
| `vidroContorno`  | Borda dos cartões                             | `#d5dde6`                                                            | `#2a3d52`                                                     |
| `suaveVerde`     | Fundo suave de receita                        | `#dcf5e6`                                                            | `rgba(75, 222, 128, 0.16)`                                    |
| `suaveVermelho`  | Fundo suave de despesa                        | `#fce4e9`                                                            | `rgba(252, 113, 136, 0.16)`                                   |
| `suaveAmarelo`   | Fundo suave de aviso                          | `#fbefd6`                                                            | `rgba(242, 193, 78, 0.16)`                                    |
| `abaAtiva`       | Círculo da aba ativa                          | `#0a1622`                                                            | `#f5f7fa`                                                     |
| `sobreAbaAtiva`  | Ícone da aba ativa                            | `#ffffff`                                                            | `#0a1622`                                                     |
| `veu`            | Véu atrás de folhas                           | `rgba(0, 0, 0, 0.45)`                                                | `rgba(0, 0, 0, 0.45)`                                         |
| `sombraCartao`   | Sombra dos cartões                            | `sombra("#0a1622", 0, 0, 0)`                                         | `sombra("#000000", 0, 0, 0)`                                  |
| `sombraDestaque` | Sombra do cartão de destaque                  | `sombra("#0a1622", 12, 30, 0.2)`                                     | `sombra("#1b2c3f", 12, 30, 0.2)`                              |
| `sombraBarra`    | Sombra da barra de abas                       | `0 1px 2px rgba(10, 22, 34, 0.1), 0 6px 24px rgba(10, 22, 34, 0.16)` | `0 1px 2px rgba(0, 0, 0, 0.4), 0 8px 24px rgba(0, 0, 0, 0.5)` |
| `vidroBrilho`    | Brilho no topo da barra                       | `rgba(255, 255, 255, 0.9)`                                           | `rgba(214, 230, 250, 0.14)`                                   |

**Contrastes de Papel e tinta** (mínimo: 4,5 para letra, 3 para formas)

| Par                                               | Mínimo | Claro | Escuro |
| ------------------------------------------------- | ------ | ----- | ------ |
| Texto principal no fundo (pior mancha)            | 4,5    | 17,0  | 17,0   |
| Texto principal no cartão                         | 4,5    | 18,2  | 15,7   |
| Texto secundário no fundo (pior mancha)           | 4,5    | 6,3   | 7,6    |
| Texto secundário no cartão                        | 4,5    | 6,8   | 7,0    |
| Texto secundário na superfície 2                  | 4,5    | 5,8   | 5,9    |
| Letra do botão primário                           | 4,5    | 17,0  | 17,0   |
| Botão primário (ou o seu contorno) contra o fundo | 3,0    | 17,0  | 15,7   |
| Botão secundário: letra no seu fundo              | 4,5    | 13,5  | 10,4   |
| Botão neutro: letra no seu fundo                  | 4,5    | 15,6  | 13,2   |
| Botão de apagar: letra no seu fundo               | 4,5    | 4,8   | 5,3    |
| Destaque como texto no fundo                      | 4,5    | 17,0  | 17,0   |
| Destaque como texto no cartão                     | 4,5    | 18,2  | 15,7   |
| Letra sobre o destaque                            | 4,5    | 17,0  | 17,0   |
| Destaque (anel, barra) contra o cartão            | 3,0    | 18,2  | 15,7   |
| Receita no cartão                                 | 4,5    | 5,7   | 9,6    |
| Receita no seu fundo suave                        | 4,5    | 5,0   | 6,8    |
| Despesa no cartão                                 | 4,5    | 5,8   | 6,3    |
| Despesa no seu fundo suave                        | 4,5    | 4,8   | 5,0    |
| Aviso no cartão                                   | 4,5    | 6,9   | 10,0   |
| Aviso no seu fundo suave                          | 4,5    | 6,0   | 7,1    |
| Roxo no cartão                                    | 4,5    | 6,5   | 6,4    |
| Letra no cartão de destaque (ponto mais claro)    | 4,5    | 14,9  | 12,0   |
| Ícone da aba ativa no círculo                     | 4,5    | 18,2  | 17,0   |
| Círculo da aba ativa contra a barra               | 3,0    | 18,2  | 15,7   |
| Ícone de aba inativa (texto secundário) na barra  | 4,5    | 6,8   | 7,0    |

## O que falha e o que se faz

Só um par fica abaixo do mínimo:

| Tema         | Modo  | Par                                    | Valor |
| ------------ | ----- | -------------------------------------- | ----- |
| Anel laranja | claro | Destaque (anel, barra) contra o cartão | 2,26  |

- É o laranja do ícone (`#fa933c`) usado em anéis e barras sobre cartão branco. Decidido: no claro, anéis e barras usam `acentoGrafico` `#de6f0a` (3,2:1 no cartão branco) e o botão mantém `#fa933c`. Já não há exceção.
- O botão primário do Anel laranja claro dá 2,1:1 contra o fundo. Resolve-se com `contornoBotao`: 1 pt, por dentro, `#b4570a`, que dá 4,5:1 contra o fundo e 4,8:1 contra o cartão branco. A letra do botão é `#0a1622`: 8,1:1.

## Ajustes depois da medição sobre as manchas

Decidido a 01/12/2026 pelo advisor. Sobre o centro de uma mancha, o cartão translúcido fica mais escuro (claro) ou mais claro (escuro) e alguns pares desciam abaixo do mínimo. As manchas ficam como estão; mudam só estes valores, já postos nas tabelas acima:

| Tema       | Modo   | Campo           | Antes     | Agora     | Porquê                                               |
| ---------- | ------ | --------------- | --------- | --------- | ---------------------------------------------------- |
| Terracota  | claro  | `acentoGrafico` | `#e8703a` | `#e16d38` | Anéis e barras a 3:1 (estavam a 2,8)                 |
| Noite azul | claro  | `vermelho`      | `#c2213f` | `#c0213e` | Apagar a 4,5:1 (estava a 4,49)                       |
| Noite azul | escuro | `vermelho`      | `#fc7188` | `#fc889b` | Apagar e selo Estourou a 4,5:1 (estavam a 4,1 e 3,9) |
| Noite azul | escuro | `destaqueTexto` | `#60a6fc` | `#73b1fc` | Botão secundário a 4,5:1 (estava a 4,0)              |

- O destaque do Terracota (botões, preenchimentos) não muda; só os gráficos. O fundo suave do selo e do botão de apagar também não muda.
- O `destaqueTexto` do Noite azul escuro não estava no pedido do advisor; foi preciso para o botão secundário, pela mesma razão.
- Nas tabelas de contrastes, as linhas destes pares mantêm os números de antes do ajuste (no fundo liso só sobem); o teste mede os valores de agora.

## Ecrã de arranque

É um só, igual para os 4 temas (o sistema mostra-o antes de a app saber que tema está escolhido). Segue o tema por omissão.

| Modo   | Fundo     | Imagem                                             |
| ------ | --------- | -------------------------------------------------- |
| Claro  | `#f5f7fa` | `assets/icon.png` (ícone completo, com o quadrado) |
| Escuro | `#0a1622` | `assets/splash-icon.png` (logótipo sem quadrado)   |

- No escuro o fundo é exatamente o fundo do ícone, por isso o logótipo assenta sem costura.
- No claro, o quadrado do ícone contra o fundo dá 17,0:1.
- Em `movel/app.config.ts`, `FUNDO_ARRANQUE` passa a `{ claro: "#f5f7fa", escuro: "#0a1622" }`. O teste de `movel/app.config.test.ts` compara-o hoje com `claro.fundo` e `escuro.fundo`; passa a comparar com os fundos do Anel laranja.
- Quem escolher o Terracota vê o arranque frio e depois a app quente. É o custo de haver um só arranque.

## Como entra no código

Guia para o `finapp-dev`; o desenho final é dele e do advisor.

1. `movel/tema.ts`: o tipo `Tema` ganha `contornoBotao`. Os objetos `claro` e `escuro` de hoje passam a ser o Terracota; juntam-se os outros três pares. `temaBase` passa a receber também o tema.
2. Store novo na nativa, guardado no aparelho, com o tema escolhido. Valores: `terracota`, `noite-azul`, `anel-laranja`, `papel-e-tinta`. Por omissão `anel-laranja`. Um valor desconhecido lido do aparelho conta como o de omissão.
3. `useTema`: só aplica `temaComCores` (as cores da conta) quando o tema é o Terracota.
4. `movel/componentes/Botao.tsx`: o primário desenha `contornoBotao` com 1 pt.
5. `movel/ecras/EcraDefinicoes.tsx`: linha nova em Aparência para escolher o tema, ao lado de Tema (Sistema, Escuro, Claro).
6. `FUNDO_ARRANQUE` e o seu teste, como acima. Mudar o arranque pede uma compilação nova da app.
7. Testes: um teste que percorra os 4 temas nos 2 modos e confirme os mínimos desta página (`movel/temasContraste.test.ts`).

## Decidido depois

- A linha nova em Definições chama-se Tema; a de claro e escuro passa a Aparência.
- A linha Cores do aplicativo esconde-se fora do Terracota.
- O laranja em anéis e barras no claro usa `acentoGrafico` (sem exceção).
- Os selos (Pago, A pagar, Estourou) ficam fora do tipo `Tema`: na nativa já são `verde`, `amarelo` e `vermelho` sobre o seu fundo suave, e o teste de contraste mede-os no cartão de cada tema. Todos passam.
