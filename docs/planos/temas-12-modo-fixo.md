# 12 temas de modo fixo

Decidido a 02/12/2026 (Fable desenhou, `finapp-advisor` aprovou). O Gabriel disse que os 6 temas de 01/12 «parecem iguais» e que «não tem tema claro»: a app seguia o modo do telemóvel, e ele só viu 6 fundos escuros quase pretos. Quer o modelo da Meu TVDE (`/Users/cast/Projetos/Dev/TVDE-Pro/movel/paletas.ts`): cada tema é claro OU escuro por natureza, e pelo menos 40 % são claros. Pré-visualização aproximada: ver o artefacto publicado a 02/12.

Todos os 12 passam os 26 pares de `temasContraste.test.ts`. Distâncias OKLab×100 entre fundos: mínimo 5,6 nos claros e 7,4 nos escuros (antes 2,1 e 4,5).

## Os 12 (id, nome, modo, personalidade)

Claros: `anel-claro` Anel claro (papel branco-frio com laranja) · `terracota` Terracota (pêssego quente, botão de tinta escura; aceita as Cores do aplicativo) · `ceu` Céu (azul de manhã) · `papel-e-tinta` Papel e tinta (cinza-marfim liso) · `menta` Menta (verde-água, acento petróleo) · `lavanda` Lavanda (lilás rosado, acento violeta).

Escuros: `anel-laranja` Anel laranja (omissão) · `terracota-escura` Terracota escura (castanho-cacau; aceita as Cores do aplicativo) · `noite-azul` Noite azul (safira viva) · `grafite` Grafite (cinza médio liso) · `petroleo` Petróleo · `ameixa` Ameixa.

## Valores

Ordem: fundo | 3 manchas do mesh | superficie, superficie2, superficie3 | vidro | texto, textoSuave | destaque, destaqueTexto, acentoGrafico | botão, letra do botão, contorno do botão | contorno | verde, vermelho, amarelo, roxo. «=» quer dizer igual ao tema atual de origem; os campos não listados (degradê, suaves, véu, sombras, aba ativa) herdam da origem indicada.

- **anel-claro** (= `anelLaranjaClaro` inteiro): `#f5f7fa` | `#ffd9b8 #cfe0fb #cdeedd` | `#ffffff #eaeef3 #dce3ea` | `#ffffff` | `#0a1622 #4d5c6c` | `#fa933c #984a08 #de6f0a` | `#fa933c`, letra `#0a1622`, contorno `#b4570a` | `rgba(10, 22, 34, 0.12)` | `#12753a #c2213f #7a5200 #6d42c4`
- **terracota** (origem `claro`): `#f8dabd` | `#ffcfa8 #ffc79c #f5ccaa` | `#fffaf5 #f2d9bf #e8cbae` | `rgba(255, 255, 255, 0.74)` | `#1c1712 #64584e` | `#e8703a #8c4322 #d8642f` | `#1c1712`, letra `#ffffff`, transparent | `rgba(60, 40, 20, 0.12)` | `#096b5e #b11f4b #7f520f #6d42c4`
- **ceu** (= `noiteAzulClaro` inteiro): `#c5dafc` | `#afcafb #e3eefa #bfcefb` | `#f4f9ff #cee2fb #bed3f1` | `rgba(255, 255, 255, 0.74)` | `#0b1730 #44546e` | `#1c64c8 #154d9e #1c64c8` | `#1c64c8`, letra `#ffffff` | `rgba(11, 23, 48, 0.12)` | `#12753a #b91d3a #7a5200 #6d42c4`
- **papel-e-tinta** (origem `papelETintaClaro`): `#d0cfc8` | 3 × `#d0cfc8` (liso) | `#f8f7f2 #dddcd8 #cdccc6` | `#f8f7f2` | `#181817 #504f48` | `#181817` nos três | `#181817`, letra `#f8f7f2` (sobreDestaque igual) | `rgba(24, 24, 23, 0.1)` | `#12753a #b91d3a #7a5200 #6d42c4`
- **menta** (origem `petroleoClaro`): `#bfeed6` | `#98dfc0 #e2f7eb #aee8d8` | `#f4fcf8 #c5ead8 #b1dec9` | `rgba(255, 255, 255, 0.74)`, vidroSolido `#f4fcf8` | `#0b211c #39584f` | `#0b6f8a #095a70 #0b6f8a` | `#0b6f8a`, letra `#ffffff` | `rgba(10, 31, 38, 0.12)` | `#12753a #b91d3a #7a5200 #6d42c4`; abaAtiva `#0b211c`
- **lavanda** (origem `ameixaClaro`): `#efd3f6` | `#e2b6ee #f7e8f9 #dcc6fa` | `#fcf9fe #e7cdef #dbbfe4` | `rgba(255, 255, 255, 0.74)` | `#1c1230 #55486b` | `#6d3fc4 #5b31ab #6d3fc4` | `#6d3fc4`, letra `#ffffff` | `rgba(28, 18, 48, 0.12)` | `#12753a #b91d3a #7a5200`, roxo `#1c5fc0` (azul, como o Ameixa)
- **anel-laranja** (origem `anelLaranjaEscuro`; só as manchas sobem): `#0a1622` | `#4a2c14 #143a66 #0f3629` | `#142232 #1b2c3f #24384d` | `#142232` | `#f5f7fa #9aaabb` | `#fa933c` nos três | `#fa933c`, letra `#0a1622` | `rgba(214, 230, 250, 0.12)` | `#4bde80 #fc7188 #f2c14e #b08dfc`
- **terracota-escura** (origem `escuro`): `#2d170c` | `#56301a #5e2f10 #522c18` | `#33241b #3d2c22 #48362b` | `rgba(62, 45, 35, 0.62)`, vidroSolido `#33241b` | `#f6eee7 #b9aa9d` | `#f0844f #f7a274 #f0844f` | `#f6eee7`, letra `#1a120d` | `rgba(255, 235, 215, 0.1)` | `#3ccbb5 #ff9cb0 #f2c14e #b08dfc`
- **noite-azul** (origem `noiteAzulEscuro`): `#0b1f5e` | `#16399a #0a2f80 #2a2f93` | `#13296d #1b337c #263f8c` | `rgba(30, 54, 128, 0.62)`, vidroSolido `#13296d` | `#f2f6ff #b3c3e6` | `#60a6fc #9cc8fe #60a6fc` | `#60a6fc`, letra `#0b1f5e` (sobreDestaque e sobreAbaAtiva iguais) | `rgba(190, 210, 250, 0.12)` | `#4bde80 #ffa3b3 #f2c14e #c3aaff`
- **grafite** (origem `papelETintaEscuro`): `#333435` | 3 × `#333435` (liso) | `#3e4041 #494b4d #555759` | `#3e4041`, vidroSolido `#3e4041`, vidroContorno `#555759` | `#f1f0ee #c4c3bf` | `#f1f0ee` nos três | `#f1f0ee`, letra `#333435` (sobreDestaque e sobreAbaAtiva iguais) | `rgba(240, 238, 232, 0.1)` | `#6ee69a #ffa9b7 #f5cb62 #c3aaff`
- **petroleo** (origem `petroleoEscuro`): `#002b31` | `#08464c #003f3f #073d4c` | `#04363b #0c4348 #165156` | `rgba(12, 67, 72, 0.62)`, vidroSolido `#04363b` | `#eefafc #a9c9d0` | `#4cc6e3 #8fe0f2 #4cc6e3` | `#4cc6e3`, letra `#002b31` (sobreDestaque e sobreAbaAtiva iguais) | `rgba(190, 235, 245, 0.12)` | `#7dedaa #ffb3c0 #f7d070 #cbb5ff`
- **ameixa** (origem `ameixaEscuro`): `#2c0f40` | `#552c78 #5a1c5e #33266f` | `#38194d #46255d #55316e` | `rgba(70, 37, 93, 0.62)`, vidroSolido `#38194d` | `#f6f0ff #c0b0db` | `#b99bfd #c4abfd #b99bfd` | `#b99bfd`, letra `#2c0f40` (sobreDestaque e sobreAbaAtiva iguais) | `rgba(220, 200, 250, 0.12)` | `#4bde80 #ffa0b2 #f2c14e`, roxo `#60a6fc`

Pares mais apertados (mínimo 4,5): grafite apagar 4,53 · terracota secundário no fundo 4,56 e letra no degradê 4,58 · terracota-escura letra no degradê 4,58 · noite-azul selo Pago 4,58 · lavanda apagar 4,59 · ameixa secundário 4,60 · ceu secundário no fundo 4,62. Matizes: verde 142 a 172, vermelho 342 a 350, destaque a pelo menos 32° de ambos; cartão a pelo menos 1,07:1 do fundo.

## Modelo, migração, arranque

- `Tema` ganha `modo: "claro" | "escuro"`. `TEMAS: Record<NomeTema, Tema>` passa a plano, com 12 ids. `temaBase(nome)` perde o argumento do modo. `useModoTema()` devolve o modo do tema escolhido (já não lê `themeStore` nem `useColorScheme`). `useTemaNoSistema()` chama `Appearance.setColorScheme(modo)` para teclado, alertas, menus e barra de estado acompanharem.
- A linha «Claro ou escuro» das Definições SAI (o tema decide). Perde-se o «Automático» (seguir o aparelho); se um dia se quiser, é um interruptor «Acompanhar o telemóvel» no topo da folha Tema, com o par `anel-claro` e `anel-laranja`.
- Não se apagam `themeStore` nem `finapp-tema` (a web usa-os, estão em `sessao/contaAtiva.ts`). A nativa só deixa de os ler para o modo.
- Migração em `movel/temaEscolhido.ts`: `version` e `migrate` do `persist` (não uma marca `migrado`), com a função pura `mapearTemaAntigo(id, modo)`. Mapa: `anel-laranja` claro vira `anel-claro`, escuro fica; `terracota` escuro vira `terracota-escura`, claro fica; `noite-azul` claro vira `ceu`, escuro fica; `papel-e-tinta` escuro vira `grafite`, claro fica; `petroleo` claro vira `menta`, escuro fica; `ameixa` claro vira `lavanda`, escuro fica. O modo antigo lê-se direto do armazenamento (chave `finapp-tema`), sem esperar pela store; `"system"` ou ilegível: `Appearance.getColorScheme()`; id desconhecido: `anel-laranja`. O id `terracota` existe antes e depois com significados diferentes: só a `version` o desambigua. Migrar duas vezes dá o mesmo resultado.
- «Cores do aplicativo»: `terracota` e `terracota-escura`. `temaComCores` lê `coresApp.light` para a primeira e `coresApp.dark` para a segunda (as mesmas chaves de hoje).
- Modo demo e vitrine: `anel-claro` ou `anel-laranja` conforme o aparelho.
- Arranque: `userInterfaceStyle` fica `"automatic"`. O ecrã de arranque passa a uma só cor de marca `#0a1622` nos dois modos (`backgroundColor` e `dark.backgroundColor`), com o logótipo sem quadrado nos dois; `FUNDO_ARRANQUE` passa a um só valor e `app.config.test.ts` compara-o com `TEMAS["anel-laranja"].fundo`. Exige compilação nativa nova.
- Folha «Tema»: duas secções «Claros» e «Escuros», grelha de 3 colunas (2 com letra grande); mini-cartão de cerca de 104 × 72 com o fundo do tema, 2 manchas nos cantos, um cartão `vidroSolido` com a pílula no `destaque`, o «12» em `verde` e um traço em `textoSuave`; nome por baixo; escolhido com aro de 2 pt no `destaque` e visto. `MiniTema` usa o modo do próprio tema. `OPCOES_TEMA_CORES` ganha `modo` e a ordem é a da lista acima.
- O fundo do Terracota claro muda de `#fbf3ea` para `#f8dabd` (reverter exige repor também `fundoMesh`, `superficie2`, `superficie3`, `destaqueTexto` e `acentoGrafico` do `terracota`): commit próprio e o Gabriel confirma (é o tema de sempre). Se recusar, reverte-se esse commit e o vizinho afasta-se para cumprir o piso de distância.

## Testes (cada um nasce no mesmo commit da sua mudança)

26 pares nos 12 temas; pelo menos 40 % claros; pisos de distância de fundo 5,5 nos claros e 7 nos escuros, superficie2 3,5 e 7, com manchas 4,5 e 3,5; `modo` coerente com a luminância do fundo; `OPCOES_TEMA_CORES` igual às chaves de `TEMAS`; o mapa completo da migração (6 ids em claro e em escuro, `system`, lixo, migrar duas vezes); Definições sem «Claro ou escuro»; o par do modo demo; `NEUTROS` = papel-e-tinta e grafite (croma ≤ 0,02); roxo azul só em ameixa e lavanda; o `PAR_FIXO` e o teste «Anel e Terracota não se aproximam» saem.

## Lotes

**Estado a 02/12/2026: T1, T2, T3 e T4 feitos** (T3: sai a linha «Claro ou escuro»; a linha Tema diz nome e modo; folha com «Claros» e «Escuros». T4: splash de uma só cor e imagem, papel em branco; a animação vem no desenho `arranque-animado.md`). Falta T2b.

C2 (Copiloto, em curso) fecha primeiro. T1 (modelo e 12 temas e testes) + T2 (migração e `OPCOES_TEMA_CORES`) juntos, instalar. T3 (sai a linha, folha Tema com 2 secções, Cores do aplicativo nos 2 Terracota), instalar. T2b (Terracota claro, commit próprio). T4 (arranque, docs, `HISTORICO.md`, instalar).
