# Temas da app

> **Atualização de 02/12/2026 (lotes T1 e T2): são 12 temas de modo fixo.** Cada tema é claro OU escuro por natureza (como na Meu TVDE); já não há uma escolha de Aparência à parte, e o aparelho (teclado, alertas, barra de estado) segue o modo do tema. Os valores, o mapa da migração e os lotes estão em [temas-12-modo-fixo.md](temas-12-modo-fixo.md), que manda sobre esta página. As secções por tema e as tabelas abaixo descrevem os 6 temas de 01/12/2026 (cada um com claro e escuro): os 6 claros e os 6 escuros de hoje partem deles, e só os valores do documento novo mudaram. Ficou de fora do T1 e T2 (lotes T2b, T3 e T4): o fundo `#f8dabd` do Terracota claro (o Gabriel ainda confirma; está numa constante `FUNDO_TERRACOTA_CLARO`), e o ecrã de arranque. O T3 (folha Tema com «Claros» e «Escuros», sem a linha «Claro ou escuro») já está feito.
>
> **Contrastes que o T1 ajustou:** o verde do Céu (`#127239`), do Papel e tinta (`#117038`), da Menta (`#12743a`) e da Lavanda (`#116b35`), e o vermelho da Lavanda (`#b51c39`), eram um pouco mais claros no documento e davam menos de 4,5:1 sobre a superfície 2; são o mínimo que passa. Pares mais apertados: Menta e Papel e tinta, receita na superfície 2 (4,50), Lavanda, despesa (4,51) e receita (4,52), Grafite, apagar (4,53).

> **Fonte certa dos contrastes: o teste `movel/temasContraste.test.ts`.** Mede os 6 temas, em claro e em escuro, sobre o fundo liso e sobre o centro de cada mancha, e fica com o pior caso. Algumas linhas das tabelas abaixo têm números de antes dos ajustes de 01/12/2026 (ver «Ajustes depois da medição sobre as manchas»).

Especificação dos temas da app nativa (4 em 01/12/2026 de manhã, 6 depois da remodelação: ver `remodelacao-definicoes-temas-copiloto.md`) (`movel/`), decidida a 01/12/2026 pelo Gabriel e pelo advisor. É o ponto 1 de [remodelacao-depois-da-1.0.md](remodelacao-depois-da-1.0.md). Está no código desde 01/12/2026 (ver [movel.md](../movel.md), secção Os 4 temas).

## Decisões

- **12 temas (desde 02/12/2026):** 6 claros (Anel claro, Terracota, Céu, Papel e tinta, Menta, Lavanda) e 6 escuros (Anel laranja, Terracota escura, Noite azul, Grafite, Petróleo, Ameixa). Antes eram 6, cada um com claro e escuro (Terracota, Noite azul, Anel laranja, Papel e tinta, Petróleo e Ameixa).
- **Por omissão:** Anel laranja (o tema do ícone).
- **Claro e escuro:** o modo é do tema (`Tema.modo`). A linha «Claro ou escuro» saiu das Definições (lote T3). Perde-se o «Automático» (seguir o aparelho); só o modo demo segue o aparelho, com o Anel claro ou o Anel laranja. Quem tinha o tema antigo é migrado em `temaEscolhido.ts` (`version` 1 e `mapearTemaAntigo`): o modo antigo, lido de `finapp-tema`, decide entre o par claro e o escuro.
- **Onde se guarda:** no aparelho, num store da nativa (`src/` está congelado). Não se usa `cfg.theme`.
- **Cores do aplicativo (`cfg.coresApp`):** só valem no Terracota (lê `coresApp.light`) e na Terracota escura (lê `coresApp.dark`). Nos outros temas ignoram-se e a linha esconde-se; as cores guardadas na conta ficam intactas. Com o fundo mais escuro do Terracota claro, a grelha oferece 6 cores em vez de 7 (o verde-azulado escuro `#0f766e` já não passa).
- **Botão primário:** usa o acento no Noite azul, no Anel laranja, no Petróleo e na Ameixa. No Terracota fica a tinta ou creme, como hoje; no Papel e tinta, a tinta (claro) ou o marfim (escuro), que é também o acento dele.
- **`contornoBotao`:** campo do tipo `Tema`, presente nos 12 temas. Só o Anel claro tem cor; nos outros é `transparent`.
- **`acentoGrafico`:** campo do tipo `Tema`, para anéis, barras e linhas dos gráficos. Só o Anel claro (`#de6f0a`) e o Terracota (`#d8642f`) diferem do destaque; nos outros é igual ao `destaque`.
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

Só o Anel laranja usa esta base (tinta `#0a1622`, papel `#f5f7fa`, verde, cor-de-rosa). Desde a remodelação de 01/12/2026 os outros cinco temas têm base própria, sem partilhar objetos.

## Como ler as tabelas

- Os nomes dos campos são os do tipo `Tema` de `movel/tema.ts`, pela mesma ordem, mais `contornoBotao`.
- `sombra("cor", y, desfoque, opacidade)` é a função `sombra` de `movel/tema.ts`.
- O tipo `Tema` só tem duas cores de texto (`texto` e `textoSuave`). O terceiro nível de texto distingue-se pelo tamanho (`letra.rotulo`), com a cor `textoSuave`.
- Os valores do Terracota são os que estão hoje no código, sem alteração.
- Nos temas de cartões sólidos, `vidro` é uma cor opaca: o cartão continua a ser pintado por `estiloVidro`, sem código novo.
- No Papel e tinta as três manchas são iguais ao fundo (fundo liso) e a sombra dos cartões tem opacidade 0.
- Na tabela de cada tema falta `acentoGrafico`: é igual ao `destaque` em todos os temas novos.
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

Fria, calma e exata. Fundo e manchas azuis a sério (redesenhado a 01/12/2026, lote B2, com base própria: já não herda a base fria dos outros), cartões de vidro frio. Depois da revisão do mesmo dia o fundo ficou mais saturado (azul perto de 260 graus, `#c5dafc`) para se distinguir bem do Anel laranja, do Petróleo e da Ameixa.

| Campo            | Para que serve                                | Claro                                                                | Escuro                                                        |
| ---------------- | --------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------- |
| `fundo`          | Fundo da página                               | `#c5dafc`                                                            | `#020728`                                                     |
| `fundoMesh`      | Manchas do fundo (3)                          | `#afcafb`, `#e3eefa`, `#bfcefb`                                      | `#0f2a5f`, `#00204b`, `#172259`                               |
| `superficie`     | Superfície 1                                  | `#f4f9ff`                                                            | `#081538`                                                     |
| `superficie2`    | Superfície 2 (botão neutro)                   | `#cee2fb`                                                            | `#132349`                                                     |
| `superficie3`    | Superfície 3                                  | `#bed3f1`                                                            | `#1e305b`                                                     |
| `texto`          | Texto principal                               | `#0b1730`                                                            | `#f2f6ff`                                                     |
| `textoSuave`     | Texto secundário                              | `#44546e`                                                            | `#9db0d4`                                                     |
| `contorno`       | Contorno                                      | `rgba(11, 23, 48, 0.12)`                                             | `rgba(190, 210, 250, 0.12)`                                   |
| `separador`      | Linha entre itens                             | `rgba(11, 23, 48, 0.1)`                                              | `rgba(190, 210, 250, 0.1)`                                    |
| `destaque`       | Destaque (anéis, barras)                      | `#1c64c8`                                                            | `#60a6fc`                                                     |
| `destaqueTexto`  | Destaque como texto                           | `#154d9e`                                                            | `#7fb8fd`                                                     |
| `sobreDestaque`  | Letra sobre o destaque                        | `#ffffff`                                                            | `#020728`                                                     |
| `botao`          | Botão primário                                | `#1c64c8`                                                            | `#60a6fc`                                                     |
| `sobreBotao`     | Letra do botão primário                       | `#ffffff`                                                            | `#020728`                                                     |
| `contornoBotao`  | Contorno do botão primário (1 pt, por dentro) | `transparent`                                                        | `transparent`                                                 |
| `verde`          | Receita                                       | `#12753a`                                                            | `#4bde80`                                                     |
| `vermelho`       | Despesa, aviso negativo e apagar              | `#b91d3a`                                                            | `#fc889b`                                                     |
| `amarelo`        | Aviso                                         | `#7a5200`                                                            | `#f2c14e`                                                     |
| `roxo`           | Roxo                                          | `#6d42c4`                                                            | `#b08dfc`                                                     |
| `degrade`        | Cartão de destaque (início, fim)              | `#1752a4`, `#14468c`                                                 | `#1752a4`, `#14468c`                                          |
| `sobreDegrade`   | Letra sobre o cartão de destaque              | `#ffffff`                                                            | `#ffffff`                                                     |
| `vidro`          | Fundo dos cartões                             | `rgba(255, 255, 255, 0.74)`                                          | `rgba(19, 35, 73, 0.62)`                                      |
| `vidroSolido`    | Barra de abas e topo (com desfoque)           | `#f4f9ff`                                                            | `#081538`                                                     |
| `vidroContorno`  | Borda dos cartões                             | `rgba(255, 255, 255, 0.75)`                                          | `rgba(190, 210, 250, 0.1)`                                    |
| `suaveVerde`     | Fundo suave de receita                        | `#dcf5e6`                                                            | `rgba(75, 222, 128, 0.16)`                                    |
| `suaveVermelho`  | Fundo suave de despesa                        | `#fce4e9`                                                            | `rgba(252, 113, 136, 0.16)`                                   |
| `suaveAmarelo`   | Fundo suave de aviso                          | `#fbefd6`                                                            | `rgba(242, 193, 78, 0.16)`                                    |
| `abaAtiva`       | Círculo da aba ativa                          | `#0b1730`                                                            | `#f2f6ff`                                                     |
| `sobreAbaAtiva`  | Ícone da aba ativa                            | `#ffffff`                                                            | `#020728`                                                     |
| `veu`            | Véu atrás de folhas                           | `rgba(0, 0, 0, 0.45)`                                                | `rgba(0, 0, 0, 0.45)`                                         |
| `sombraCartao`   | Sombra dos cartões                            | `sombra("#0b1730", 10, 30, 0.1)`                                     | `sombra("#000000", 10, 30, 0.28)`                             |
| `sombraDestaque` | Sombra do cartão de destaque                  | `sombra("#14468c", 12, 30, 0.2)`                                     | `sombra("#14468c", 12, 30, 0.2)`                              |
| `sombraBarra`    | Sombra da barra de abas                       | `0 1px 2px rgba(11, 23, 48, 0.1), 0 6px 24px rgba(11, 23, 48, 0.16)` | `0 1px 2px rgba(0, 0, 0, 0.4), 0 8px 24px rgba(0, 0, 0, 0.5)` |
| `vidroBrilho`    | Brilho no topo da barra                       | `rgba(255, 255, 255, 0.9)`                                           | `rgba(190, 210, 250, 0.14)`                                   |

**Contrastes de Noite azul** (mínimo: 4,5 para letra, 3 para formas; os mais apertados: texto secundário no fundo (pior mancha) no claro, 4,62:1; botão de apagar: letra no seu fundo no claro, 4,63:1)

| Par                                                | Mínimo | Claro | Escuro |
| -------------------------------------------------- | ------ | ----- | ------ |
| Texto principal no fundo (pior mancha)             | 4,5    | 10,7  | 12,7   |
| Texto principal no cartão                          | 4,5    | 15,6  | 13,6   |
| Texto secundário no fundo (pior mancha)            | 4,5    | 4,6   | 6,3    |
| Texto secundário no cartão                         | 4,5    | 6,7   | 6,7    |
| Texto secundário na superfície 2                   | 4,5    | 5,8   | 7,0    |
| Letra do botão primário                            | 4,5    | 5,6   | 7,8    |
| Botão primário (ou o seu contorno) contra o fundo  | 3      | 3,4   | 5,5    |
| Botão primário (ou o seu contorno) contra o cartão | 3      | 4,9   | 5,8    |
| Botão secundário: letra no seu fundo               | 4,5    | 5,9   | 5,5    |
| Botão neutro: letra no seu fundo                   | 4,5    | 13,4  | 14,2   |
| Botão de apagar: letra no seu fundo                | 4,5    | 4,6   | 5,3    |
| Destaque como texto no fundo                       | 4,5    | 4,8   | 6,7    |
| Destaque como texto no cartão                      | 4,5    | 7,1   | 7,1    |
| Letra sobre o destaque                             | 4,5    | 5,6   | 7,8    |
| Destaque (anel, barra) contra o cartão             | 3      | 4,9   | 5,8    |
| Receita no cartão                                  | 4,5    | 5,0   | 8,4    |
| Selo Pago: receita no seu fundo suave              | 4,5    | 5,0   | 6,0    |
| Despesa no cartão                                  | 4,5    | 5,6   | 6,4    |
| Selo Estourou: despesa no seu fundo suave          | 4,5    | 5,2   | 5,1    |
| Aviso no cartão                                    | 4,5    | 6,1   | 8,8    |
| Selo A pagar: aviso no seu fundo suave             | 4,5    | 6,0   | 6,3    |
| Roxo no cartão                                     | 4,5    | 5,7   | 5,6    |
| Letra no cartão de destaque (as duas pontas)       | 4,5    | 7,5   | 7,5    |
| Ícone da aba ativa no círculo                      | 4,5    | 17,8  | 18,2   |
| Círculo da aba ativa contra a barra                | 3      | 16,8  | 16,5   |
| Ícone de aba inativa (texto secundário) na barra   | 4,5    | 7,2   | 8,1    |

## Anel laranja (`anel-laranja`)

O tema por omissão: o laranja do anel sobre o azul-marinho e o papel do ícone. Cartões sólidos; manchas das três cores do anel (reforçadas a 01/12/2026, lote B2: no claro estavam a 1,05 a 1,08:1 do fundo e não se viam; agora 1,16 a 1,25:1; no escuro 1,3 a 1,6:1). Fundo e cartões não mudaram.

| Campo            | Para que serve                                | Claro                                                                | Escuro                                                        |
| ---------------- | --------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------- |
| `fundo`          | Fundo da página                               | `#f5f7fa`                                                            | `#0a1622`                                                     |
| `fundoMesh`      | Manchas do fundo (3)                          | `#ffd9b8`, `#cfe0fb`, `#cdeedd`                                      | `#352214`, `#133250`, `#0f3629`                               |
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

Neutro de verdade, liso e sóbrio como um extrato (redesenhado a 01/12/2026, lote B3, com base própria). Claro: marfim-cinza escuro (`#dad9d2`, para se afastar do creme do Terracota e do papel do Anel laranja); escuro: carvão claro (`#292a2b`, para se afastar do azul-marinho do Anel laranja; o `#121314` do início ficava a menos de 3 do Anel). Fundo, superfícies, texto e acento com croma OKLCH até 0,013 (o teste exige no máximo 0,02); contorno fino (10 %); sem manchas (as três são o próprio fundo, por isso o teste da mancha a 1,12:1 o isenta) e sem sombra nos cartões; o acento é neutro-escuro (tinta no claro, marfim no escuro), por isso o teste do matiz do destaque o isenta. Cor só nos números e gráficos, que levam os semânticos de sempre. O topo e a barra mantêm o vidro.

| Campo            | Para que serve                                | Claro                                                                | Escuro                                                        |
| ---------------- | --------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------- |
| `fundo`          | Fundo da página                               | `#dad9d2`                                                            | `#292a2b`                                                     |
| `fundoMesh`      | Manchas do fundo (3)                          | `#dad9d2`, `#dad9d2`, `#dad9d2`                                      | `#292a2b`, `#292a2b`, `#292a2b`                               |
| `superficie`     | Superfície 1                                  | `#f8f7f2`                                                            | `#343637`                                                     |
| `superficie2`    | Superfície 2 (botão neutro)                   | `#dddcd8`                                                            | `#3f4142`                                                     |
| `superficie3`    | Superfície 3                                  | `#cdccc6`                                                            | `#4b4d4f`                                                     |
| `texto`          | Texto principal                               | `#181817`                                                            | `#f1f0ee`                                                     |
| `textoSuave`     | Texto secundário                              | `#58574f`                                                            | `#b3b2ae`                                                     |
| `contorno`       | Contorno                                      | `rgba(24, 24, 23, 0.1)`                                              | `rgba(240, 238, 232, 0.1)`                                    |
| `separador`      | Linha entre itens                             | `rgba(24, 24, 23, 0.08)`                                             | `rgba(240, 238, 232, 0.08)`                                   |
| `destaque`       | Destaque (anéis, barras)                      | `#181817`                                                            | `#f1f0ee`                                                     |
| `destaqueTexto`  | Destaque como texto                           | `#181817`                                                            | `#f1f0ee`                                                     |
| `sobreDestaque`  | Letra sobre o destaque                        | `#dad9d2`                                                            | `#292a2b`                                                     |
| `botao`          | Botão primário                                | `#181817`                                                            | `#f1f0ee`                                                     |
| `sobreBotao`     | Letra do botão primário                       | `#dad9d2`                                                            | `#292a2b`                                                     |
| `contornoBotao`  | Contorno do botão primário (1 pt, por dentro) | `transparent`                                                        | `transparent`                                                 |
| `verde`          | Receita                                       | `#12753a`                                                            | `#4bde80`                                                     |
| `vermelho`       | Despesa, aviso negativo e apagar              | `#b91d3a`                                                            | `#fe9aab`                                                     |
| `amarelo`        | Aviso                                         | `#7a5200`                                                            | `#f2c14e`                                                     |
| `roxo`           | Roxo                                          | `#6d42c4`                                                            | `#b08dfc`                                                     |
| `degrade`        | Cartão de destaque (início, fim)              | `#2c2c2a`, `#181817`                                                 | `#2e2f31`, `#242526`                                          |
| `sobreDegrade`   | Letra sobre o cartão de destaque              | `#ffffff`                                                            | `#ffffff`                                                     |
| `vidro`          | Fundo dos cartões                             | `#f8f7f2`                                                            | `#343637`                                                     |
| `vidroSolido`    | Barra de abas e topo (com desfoque)           | `#f8f7f2`                                                            | `#343637`                                                     |
| `vidroContorno`  | Borda dos cartões                             | `#cdccc6`                                                            | `#4b4d4f`                                                     |
| `suaveVerde`     | Fundo suave de receita                        | `#dcf5e6`                                                            | `rgba(75, 222, 128, 0.16)`                                    |
| `suaveVermelho`  | Fundo suave de despesa                        | `#fce4e9`                                                            | `rgba(252, 113, 136, 0.16)`                                   |
| `suaveAmarelo`   | Fundo suave de aviso                          | `#fbefd6`                                                            | `rgba(242, 193, 78, 0.16)`                                    |
| `abaAtiva`       | Círculo da aba ativa                          | `#181817`                                                            | `#f1f0ee`                                                     |
| `sobreAbaAtiva`  | Ícone da aba ativa                            | `#ffffff`                                                            | `#292a2b`                                                     |
| `veu`            | Véu atrás de folhas                           | `rgba(0, 0, 0, 0.45)`                                                | `rgba(0, 0, 0, 0.45)`                                         |
| `sombraCartao`   | Sombra dos cartões                            | `sombra("#181817", 0, 0, 0)`                                         | `sombra("#000000", 0, 0, 0)`                                  |
| `sombraDestaque` | Sombra do cartão de destaque                  | `sombra("#181817", 12, 30, 0.2)`                                     | `sombra("#242526", 12, 30, 0.2)`                              |
| `sombraBarra`    | Sombra da barra de abas                       | `0 1px 2px rgba(24, 24, 23, 0.1), 0 6px 24px rgba(24, 24, 23, 0.16)` | `0 1px 2px rgba(0, 0, 0, 0.4), 0 8px 24px rgba(0, 0, 0, 0.5)` |
| `vidroBrilho`    | Brilho no topo da barra                       | `rgba(255, 255, 255, 0.9)`                                           | `rgba(240, 238, 232, 0.14)`                                   |

**Contrastes de Papel e tinta** (mínimo: 4,5 para letra, 3 para formas; os mais apertados: roxo no cartão no escuro, 4,66:1; botão de apagar: letra no seu fundo no escuro, 4,80:1)

| Par                                                | Mínimo | Claro | Escuro |
| -------------------------------------------------- | ------ | ----- | ------ |
| Texto principal no fundo (pior mancha)             | 4,5    | 12,5  | 12,6   |
| Texto principal no cartão                          | 4,5    | 16,5  | 10,6   |
| Texto secundário no fundo (pior mancha)            | 4,5    | 5,1   | 6,7    |
| Texto secundário no cartão                         | 4,5    | 6,7   | 5,7    |
| Texto secundário na superfície 2                   | 4,5    | 5,2   | 4,8    |
| Letra do botão primário                            | 4,5    | 12,5  | 12,6   |
| Botão primário (ou o seu contorno) contra o fundo  | 3      | 12,5  | 12,6   |
| Botão primário (ou o seu contorno) contra o cartão | 3      | 16,5  | 10,6   |
| Botão secundário: letra no seu fundo               | 4,5    | 12,4  | 7,1    |
| Botão neutro: letra no seu fundo                   | 4,5    | 12,9  | 9,0    |
| Botão de apagar: letra no seu fundo                | 4,5    | 4,8   | 4,7    |
| Destaque como texto no fundo                       | 4,5    | 12,5  | 12,6   |
| Destaque como texto no cartão                      | 4,5    | 16,5  | 10,6   |
| Letra sobre o destaque                             | 4,5    | 12,5  | 12,6   |
| Destaque (anel, barra) contra o cartão             | 3      | 16,5  | 10,6   |
| Receita no cartão                                  | 4,5    | 5,3   | 6,9    |
| Selo Pago: receita no seu fundo suave              | 4,5    | 5,0   | 4,9    |
| Despesa no cartão                                  | 4,5    | 5,9   | 6,0    |
| Selo Estourou: despesa no seu fundo suave          | 4,5    | 5,2   | 4,8    |
| Aviso no cartão                                    | 4,5    | 6,4   | 7,2    |
| Selo A pagar: aviso no seu fundo suave             | 4,5    | 6,0   | 5,0    |
| Roxo no cartão                                     | 4,5    | 6,0   | 4,6    |
| Letra no cartão de destaque (as duas pontas)       | 4,5    | 13,9  | 13,4   |
| Ícone da aba ativa no círculo                      | 4,5    | 17,7  | 12,6   |
| Círculo da aba ativa contra a barra                | 3      | 16,5  | 10,6   |
| Ícone de aba inativa (texto secundário) na barra   | 4,5    | 6,7   | 5,7    |

## Ameixa (`ameixa`)

Violeta calmo: lavanda no claro, ameixa funda no escuro (lote B4, 01/12/2026). Valores da especificação do advisor, com o fundo e as superfícies mais saturados depois da revisão (violeta perto de 312 graus). O token `roxo` (as despesas fixas no calendário, `SecaoCalendario.tsx`, e a amostra do painel de cores) passa a azul só neste tema (`#1c5fc0` no claro, `#60a6fc` no escuro), para não se confundir com o acento violeta; `SecaoCalendario.tsx` lê `tema.roxo` e não precisa de mudar. O destaque (matiz 261 no claro, 258 no escuro) fica a mais de 80 graus do verde e do vermelho.

| Campo            | Para que serve                                | Claro                                                                | Escuro                                                        |
| ---------------- | --------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------- |
| `fundo`          | Fundo da página                               | `#f1dffe`                                                            | `#1e0b2c`                                                     |
| `fundoMesh`      | Manchas do fundo (3)                          | `#e1c4f3`, `#f6ecf9`, `#ddd1fc`                                      | `#42255e`, `#451749`, `#261d57`                               |
| `superficie`     | Superfície 1                                  | `#fcf9fe`                                                            | `#2a1839`                                                     |
| `superficie2`    | Superfície 2 (botão neutro)                   | `#e9daf6`                                                            | `#38224a`                                                     |
| `superficie3`    | Superfície 3                                  | `#deccec`                                                            | `#472d5c`                                                     |
| `texto`          | Texto principal                               | `#1c1230`                                                            | `#f6f0ff`                                                     |
| `textoSuave`     | Texto secundário                              | `#5a4d70`                                                            | `#b3a3cf`                                                     |
| `contorno`       | Contorno                                      | `rgba(28, 18, 48, 0.12)`                                             | `rgba(220, 200, 250, 0.12)`                                   |
| `separador`      | Linha entre itens                             | `rgba(28, 18, 48, 0.1)`                                              | `rgba(220, 200, 250, 0.1)`                                    |
| `destaque`       | Destaque (anéis, barras)                      | `#6d3fc4`                                                            | `#b99bfd`                                                     |
| `destaqueTexto`  | Destaque como texto                           | `#5b31ab`                                                            | `#c4abfd`                                                     |
| `sobreDestaque`  | Letra sobre o destaque                        | `#ffffff`                                                            | `#1e0b2c`                                                     |
| `botao`          | Botão primário                                | `#6d3fc4`                                                            | `#b99bfd`                                                     |
| `sobreBotao`     | Letra do botão primário                       | `#ffffff`                                                            | `#1e0b2c`                                                     |
| `contornoBotao`  | Contorno do botão primário (1 pt, por dentro) | `transparent`                                                        | `transparent`                                                 |
| `verde`          | Receita                                       | `#12753a`                                                            | `#4bde80`                                                     |
| `vermelho`       | Despesa, aviso negativo e apagar              | `#b91d3a`                                                            | `#fc889b`                                                     |
| `amarelo`        | Aviso                                         | `#7a5200`                                                            | `#f2c14e`                                                     |
| `roxo`           | Roxo                                          | `#1c5fc0`                                                            | `#60a6fc`                                                     |
| `degrade`        | Cartão de destaque (início, fim)              | `#5a2fa8`, `#4a2590`                                                 | `#5a2fa8`, `#4a2590`                                          |
| `sobreDegrade`   | Letra sobre o cartão de destaque              | `#ffffff`                                                            | `#ffffff`                                                     |
| `vidro`          | Fundo dos cartões                             | `rgba(255, 255, 255, 0.74)`                                          | `rgba(56, 34, 74, 0.62)`                                      |
| `vidroSolido`    | Barra de abas e topo (com desfoque)           | `#fcf9fe`                                                            | `#2a1839`                                                     |
| `vidroContorno`  | Borda dos cartões                             | `rgba(255, 255, 255, 0.75)`                                          | `rgba(220, 200, 250, 0.1)`                                    |
| `suaveVerde`     | Fundo suave de receita                        | `#dcf5e6`                                                            | `rgba(75, 222, 128, 0.16)`                                    |
| `suaveVermelho`  | Fundo suave de despesa                        | `#fce4e9`                                                            | `rgba(252, 113, 136, 0.16)`                                   |
| `suaveAmarelo`   | Fundo suave de aviso                          | `#fbefd6`                                                            | `rgba(242, 193, 78, 0.16)`                                    |
| `abaAtiva`       | Círculo da aba ativa                          | `#1c1230`                                                            | `#f6f0ff`                                                     |
| `sobreAbaAtiva`  | Ícone da aba ativa                            | `#ffffff`                                                            | `#1e0b2c`                                                     |
| `veu`            | Véu atrás de folhas                           | `rgba(0, 0, 0, 0.45)`                                                | `rgba(0, 0, 0, 0.45)`                                         |
| `sombraCartao`   | Sombra dos cartões                            | `sombra("#1c1230", 10, 30, 0.1)`                                     | `sombra("#000000", 10, 30, 0.28)`                             |
| `sombraDestaque` | Sombra do cartão de destaque                  | `sombra("#4a2590", 12, 30, 0.2)`                                     | `sombra("#4a2590", 12, 30, 0.2)`                              |
| `sombraBarra`    | Sombra da barra de abas                       | `0 1px 2px rgba(28, 18, 48, 0.1), 0 6px 24px rgba(28, 18, 48, 0.16)` | `0 1px 2px rgba(0, 0, 0, 0.4), 0 8px 24px rgba(0, 0, 0, 0.5)` |
| `vidroBrilho`    | Brilho no topo da barra                       | `rgba(255, 255, 255, 0.9)`                                           | `rgba(220, 200, 250, 0.14)`                                   |

**Contrastes de Ameixa** (mínimo: 4,5 para letra, 3 para formas; os mais apertados: selo estourou: despesa no seu fundo suave no escuro, 4,56:1; botão de apagar: letra no seu fundo no claro, 4,71:1)

| Par                                                | Mínimo | Claro | Escuro |
| -------------------------------------------------- | ------ | ----- | ------ |
| Texto principal no fundo (pior mancha)             | 4,5    | 11,3  | 11,3   |
| Texto principal no cartão                          | 4,5    | 15,9  | 12,1   |
| Texto secundário no fundo (pior mancha)            | 4,5    | 4,9   | 5,4    |
| Texto secundário no cartão                         | 4,5    | 6,8   | 5,8    |
| Texto secundário na superfície 2                   | 4,5    | 5,7   | 6,0    |
| Letra do botão primário                            | 4,5    | 6,6   | 8,0    |
| Botão primário (ou o seu contorno) contra o fundo  | 3      | 4,2   | 5,5    |
| Botão primário (ou o seu contorno) contra o cartão | 3      | 5,9   | 5,8    |
| Botão secundário: letra no seu fundo               | 4,5    | 6,1   | 5,2    |
| Botão neutro: letra no seu fundo                   | 4,5    | 13,4  | 12,5   |
| Botão de apagar: letra no seu fundo                | 4,5    | 4,7   | 4,7    |
| Destaque como texto no fundo                       | 4,5    | 5,4   | 6,3    |
| Destaque como texto no cartão                      | 4,5    | 7,6   | 6,8    |
| Letra sobre o destaque                             | 4,5    | 6,6   | 8,0    |
| Destaque (anel, barra) contra o cartão             | 3      | 5,9   | 5,8    |
| Receita no cartão                                  | 4,5    | 5,1   | 7,7    |
| Selo Pago: receita no seu fundo suave              | 4,5    | 5,0   | 5,7    |
| Despesa no cartão                                  | 4,5    | 5,7   | 5,8    |
| Selo Estourou: despesa no seu fundo suave          | 4,5    | 5,2   | 4,5    |
| Aviso no cartão                                    | 4,5    | 6,2   | 8,0    |
| Selo A pagar: aviso no seu fundo suave             | 4,5    | 6,0   | 5,7    |
| Roxo no cartão                                     | 4,5    | 5,4   | 5,3    |
| Letra no cartão de destaque (as duas pontas)       | 4,5    | 8,7   | 8,7    |
| Ícone da aba ativa no círculo                      | 4,5    | 17,8  | 16,5   |
| Círculo da aba ativa contra a barra                | 3      | 17,0  | 14,6   |
| Ícone de aba inativa (texto secundário) na barra   | 4,5    | 7,3   | 7,0    |

## Petróleo (`petroleo`)

Azul-esverdeado e calmo, matiz perto de 200 graus (lote B4, 01/12/2026). Fundo e três manchas de matizes vizinhos (184 a 200), cartões de vidro frio, botão no acento. O destaque (matiz 193 no claro, 192 no escuro) fica a cerca de 50 graus do verde do dinheiro (matiz 144 e 142): é o caso mais justo do teste (c), e passa com folga. Os valores foram escolhidos à mão e medidos pela mesma conta do teste (fórmula da WCAG 2.2). No escuro o fundo é um verde-azulado mais claro (`#002428`) do que nos outros temas, porque um azul-esverdeado muito escuro não tem croma suficiente para se distinguir do azul-marinho do Anel laranja.

| Campo            | Para que serve                                | Claro                                                                | Escuro                                                        |
| ---------------- | --------------------------------------------- | -------------------------------------------------------------------- | ------------------------------------------------------------- |
| `fundo`          | Fundo da página                               | `#c3f2f4`                                                            | `#002428`                                                     |
| `fundoMesh`      | Manchas do fundo (3)                          | `#99dfe5`, `#e3f6f6`, `#aee6f4`                                      | `#0c3d42`, `#023536`, `#083740`                               |
| `superficie`     | Superfície 1                                  | `#f3fcfd`                                                            | `#053035`                                                     |
| `superficie2`    | Superfície 2 (botão neutro)                   | `#c5eced`                                                            | `#0e3e43`                                                     |
| `superficie3`    | Superfície 3                                  | `#b2e0e2`                                                            | `#174c52`                                                     |
| `texto`          | Texto principal                               | `#0a1f26`                                                            | `#eefafc`                                                     |
| `textoSuave`     | Texto secundário                              | `#3b5760`                                                            | `#9bbcc4`                                                     |
| `contorno`       | Contorno                                      | `rgba(10, 31, 38, 0.12)`                                             | `rgba(190, 235, 245, 0.12)`                                   |
| `separador`      | Linha entre itens                             | `rgba(10, 31, 38, 0.1)`                                              | `rgba(190, 235, 245, 0.1)`                                    |
| `destaque`       | Destaque (anéis, barras)                      | `#0b6f8a`                                                            | `#4cc6e3`                                                     |
| `destaqueTexto`  | Destaque como texto                           | `#095a70`                                                            | `#6fd2e9`                                                     |
| `sobreDestaque`  | Letra sobre o destaque                        | `#ffffff`                                                            | `#002428`                                                     |
| `botao`          | Botão primário                                | `#0b6f8a`                                                            | `#4cc6e3`                                                     |
| `sobreBotao`     | Letra do botão primário                       | `#ffffff`                                                            | `#002428`                                                     |
| `contornoBotao`  | Contorno do botão primário (1 pt, por dentro) | `transparent`                                                        | `transparent`                                                 |
| `verde`          | Receita                                       | `#12753a`                                                            | `#4bde80`                                                     |
| `vermelho`       | Despesa, aviso negativo e apagar              | `#b91d3a`                                                            | `#fd96a8`                                                     |
| `amarelo`        | Aviso                                         | `#7a5200`                                                            | `#f2c14e`                                                     |
| `roxo`           | Roxo                                          | `#6d42c4`                                                            | `#b08dfc`                                                     |
| `degrade`        | Cartão de destaque (início, fim)              | `#0a5d75`, `#084b5f`                                                 | `#0a5d75`, `#084b5f`                                          |
| `sobreDegrade`   | Letra sobre o cartão de destaque              | `#ffffff`                                                            | `#ffffff`                                                     |
| `vidro`          | Fundo dos cartões                             | `rgba(255, 255, 255, 0.74)`                                          | `rgba(14, 62, 67, 0.62)`                                      |
| `vidroSolido`    | Barra de abas e topo (com desfoque)           | `#f3fcfd`                                                            | `#053035`                                                     |
| `vidroContorno`  | Borda dos cartões                             | `rgba(255, 255, 255, 0.75)`                                          | `rgba(190, 235, 245, 0.1)`                                    |
| `suaveVerde`     | Fundo suave de receita                        | `#dcf5e6`                                                            | `rgba(75, 222, 128, 0.16)`                                    |
| `suaveVermelho`  | Fundo suave de despesa                        | `#fce4e9`                                                            | `rgba(252, 113, 136, 0.16)`                                   |
| `suaveAmarelo`   | Fundo suave de aviso                          | `#fbefd6`                                                            | `rgba(242, 193, 78, 0.16)`                                    |
| `abaAtiva`       | Círculo da aba ativa                          | `#0a1f26`                                                            | `#eefafc`                                                     |
| `sobreAbaAtiva`  | Ícone da aba ativa                            | `#ffffff`                                                            | `#002428`                                                     |
| `veu`            | Véu atrás de folhas                           | `rgba(0, 0, 0, 0.45)`                                                | `rgba(0, 0, 0, 0.45)`                                         |
| `sombraCartao`   | Sombra dos cartões                            | `sombra("#0a1f26", 10, 30, 0.1)`                                     | `sombra("#000000", 10, 30, 0.28)`                             |
| `sombraDestaque` | Sombra do cartão de destaque                  | `sombra("#084b5f", 12, 30, 0.2)`                                     | `sombra("#084b5f", 12, 30, 0.2)`                              |
| `sombraBarra`    | Sombra da barra de abas                       | `0 1px 2px rgba(10, 31, 38, 0.1), 0 6px 24px rgba(10, 31, 38, 0.16)` | `0 1px 2px rgba(0, 0, 0, 0.4), 0 8px 24px rgba(0, 0, 0, 0.5)` |
| `vidroBrilho`    | Brilho no topo da barra                       | `rgba(255, 255, 255, 0.9)`                                           | `rgba(190, 235, 245, 0.14)`                                   |

**Contrastes de Petróleo** (mínimo: 4,5 para letra, 3 para formas; os mais apertados: roxo no cartão no escuro, 4,51:1; botão de apagar: letra no seu fundo no escuro, 4,67:1)

| Par                                                | Mínimo | Claro | Escuro |
| -------------------------------------------------- | ------ | ----- | ------ |
| Texto principal no fundo (pior mancha)             | 4,5    | 11,3  | 11,1   |
| Texto principal no cartão                          | 4,5    | 15,3  | 11,0   |
| Texto secundário no fundo (pior mancha)            | 4,5    | 5,1   | 5,8    |
| Texto secundário no cartão                         | 4,5    | 6,9   | 5,8    |
| Texto secundário na superfície 2                   | 4,5    | 6,1   | 5,8    |
| Letra do botão primário                            | 4,5    | 5,7   | 8,1    |
| Botão primário (ou o seu contorno) contra o fundo  | 3      | 3,8   | 5,9    |
| Botão primário (ou o seu contorno) contra o cartão | 3      | 5,1   | 5,8    |
| Botão secundário: letra no seu fundo               | 4,5    | 5,7   | 5,1    |
| Botão neutro: letra no seu fundo                   | 4,5    | 13,4  | 11,0   |
| Botão de apagar: letra no seu fundo                | 4,5    | 4,7   | 4,6    |
| Destaque como texto no fundo                       | 4,5    | 5,1   | 6,8    |
| Destaque como texto no cartão                      | 4,5    | 7,0   | 6,7    |
| Letra sobre o destaque                             | 4,5    | 5,7   | 8,1    |
| Destaque (anel, barra) contra o cartão             | 3      | 5,1   | 5,8    |
| Receita no cartão                                  | 4,5    | 5,2   | 6,7    |
| Selo Pago: receita no seu fundo suave              | 4,5    | 5,0   | 4,7    |
| Despesa no cartão                                  | 4,5    | 5,7   | 5,6    |
| Selo Estourou: despesa no seu fundo suave          | 4,5    | 5,2   | 4,7    |
| Aviso no cartão                                    | 4,5    | 6,2   | 7,0    |
| Selo A pagar: aviso no seu fundo suave             | 4,5    | 6,0   | 5,0    |
| Roxo no cartão                                     | 4,5    | 5,8   | 4,5    |
| Letra no cartão de destaque (as duas pontas)       | 4,5    | 7,4   | 7,4    |
| Ícone da aba ativa no círculo                      | 4,5    | 16,9  | 15,3   |
| Círculo da aba ativa contra a barra                | 3      | 16,2  | 13,3   |
| Ícone de aba inativa (texto secundário) na barra   | 4,5    | 7,4   | 7,0    |

## Distância entre temas (revisão de 01/12/2026)

O Gabriel achou os temas «a mesma app pintada» (os fundos andavam a 1,8 de distância em OKLab x 100). Subiu-se a croma dos fundos, das manchas e das superfícies do Noite azul, do Petróleo e da Ameixa, e afastaram-se os matizes (azul perto de 260 graus, azul-esverdeado perto de 200, violeta perto de 312). O Terracota ficou intocado, o fundo do Anel laranja também (é o do ecrã de arranque). O `temasContraste.test.ts` mede a distância OKLab x 100 entre cada par de temas, no mesmo modo, e falha se um se aproximar de outro:

| Medida                                | Limiar claro | Limiar escuro | Mais perto hoje (claro; escuro)                        |
| ------------------------------------- | ------------ | ------------- | ------------------------------------------------------ |
| Fundo                                 | 6            | 5             | 6,1 Noite azul e Ameixa; 5,1 Anel laranja e Petróleo   |
| Fundo com as manchas (média em OKLab) | 4            | 2             | 4,3 Anel laranja e Papel e tinta; 2,3 idem             |
| Superfície 2                          | 3,5          | 4             | 3,8 Noite azul e Ameixa; 4,1 Noite azul e Anel laranja |

- Fora da conta fica o par Anel laranja e Terracota, de fundos fixos: 2,1 no claro e 4,5 no escuro (piso de 2 e 4 no teste). Não chega a 6 sem mexer num tema que não se pode mexer.
- No escuro o 6 não se alcançou: o azul-marinho do Anel laranja (fixo) e o castanho do Terracota (fixo) ocupam o escuro e, num fundo de L baixa, o gamut sRGB limita a croma do azul-esverdeado. Ficou a 5,1.
- O limiar com manchas é baixo porque o Papel e tinta é liso e as manchas escuras do Anel laranja puxam a média para o fundo.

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

É um só, igual para os 6 temas (o sistema mostra-o antes de a app saber que tema está escolhido). Segue o tema por omissão.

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
7. Testes: um teste que percorra os 6 temas nos 2 modos e confirme os mínimos desta página (`movel/temasContraste.test.ts`).

## Decidido depois

- A linha nova em Definições chama-se Tema; a de claro e escuro passa a Aparência.
- A linha Cores do aplicativo esconde-se fora do Terracota.
- O laranja em anéis e barras no claro usa `acentoGrafico` (sem exceção).
- Os selos (Pago, A pagar, Estourou) ficam fora do tipo `Tema`: na nativa já são `verde`, `amarelo` e `vermelho` sobre o seu fundo suave, e o teste de contraste mede-os no cartão de cada tema. Todos passam.
