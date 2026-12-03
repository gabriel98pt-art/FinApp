# Arranque animado (Control Fin nativa)

Especificação de design para o `finapp-dev` implementar. Só a app nativa (`movel/`). Prévia do movimento no navegador: `arranque-previa.html` (ficheiro solto, fora do git, entregue com este plano).

**Em uma frase:** ao abrir a app, o anel de três cores do ícone dá uma volta e, dentro dele, o papel começa em branco e as três linhas escrevem-se sozinhas, uma a uma, da esquerda para a direita. Depois desvanece para a app.

## 0. Decisões que este desenho assume

- **Vem junto com o lote T4** (ver `temas-12-modo-fixo.md`): fundo único `#0a1622` nos dois modos e logótipo sem quadrado. Sem o T4, quem tem o telemóvel em claro vê o fundo claro saltar para escuro.
- **A imagem parada do sistema passa a ter o papel em branco** (sem as três linhas). Assim o primeiro instante da animação é igual à imagem parada e não há salto; se a imagem parada tivesse as linhas, elas teriam de sumir antes de se escreverem.
- **Cores próprias, iguais nos 12 temas.** O sistema mostra a imagem parada antes de a app saber o tema, por isso o arranque não usa cores do tema.
- **O esqueleto de hoje fica como está**, por baixo. A animação é uma camada por cima de tudo que sai sozinha.
- O `EsqueletoArranque` não tem hoje nenhum limite de tempo (sai quando a conta fica pronta). O limite é novo e é desta camada: 4,2 s.

## 1. O que se vê, passo a passo

Tempos em ms, contados desde que a camada aparece. Tamanho e posição: quadrado de 200 pt no centro exato do ecrã inteiro (não da área segura), igual ao `imageWidth: 200` do splash.

| Quando      | O que acontece                                                                                                                                                    | Curva                                                    |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| antes de 0  | Imagem parada do iOS: anel parado, papel em branco, fundo `#0a1622`.                                                                                              |                                                          |
| 0           | A camada aparece igual à imagem parada. O anel começa a girar.                                                                                                    |                                                          |
| 0 a 1200    | O anel dá **uma volta completa** (360°) no sentido dos ponteiros do relógio: arranca devagar, acelera, abranda e pousa na posição do ícone. O papel **não** gira. | entra e sai suave (cúbica, `Easing.inOut(Easing.cubic)`) |
| 200 a 500   | Linha 1 (escura, a de cima) escreve-se da esquerda para a direita.                                                                                                | linear (velocidade de caneta)                            |
| 560 a 860   | Linha 2 (escura) igual.                                                                                                                                           | linear                                                   |
| 920 a 1140  | Linha 3 (rosa, mais curta) igual; dura menos porque é mais curta, à mesma velocidade.                                                                             | linear                                                   |
| 1200 a 1400 | Pausa: tudo parado, o desenho é exatamente o ícone.                                                                                                               |                                                          |
| 1400        | **Duração mínima.** Se a conta já está pronta, sai.                                                                                                               |                                                          |
| depois      | Se a conta ainda não está pronta: o anel repete voltas de 1200 + 200 de pausa. As linhas ficam escritas (não se reescrevem).                                      | a mesma                                                  |
| 4200        | **Duração máxima** (3 voltas). Sai mesmo sem conta pronta; por baixo fica o esqueleto de hoje.                                                                    |                                                          |
| saída       | A camada inteira desvanece em 200 (`duracao.saida`), sem mexer no tamanho. Pode sair a meio de uma volta: o desvanecer cobre.                                     | linear                                                   |

Regras do movimento:

- **Escrever** quer dizer: a linha cresce a partir da ponta esquerda, com a ponta da frente redonda desde o primeiro instante. Não há cursor, nem letras, nem ressalto.
- Quando sai: conta pronta (`useContaPronta()` verdadeiro, o que inclui sem sessão, a caminho do login) **e** mínimo cumprido; ou máximo atingido. O que vier primeiro.
- Só no arranque a frio. Voltar à app que estava em segundo plano não mostra a animação. Sair da conta e entrar noutra também não.
- Enquanto a camada se vê, tapa os toques; ao começar a desvanecer deixa de os tapar.
- Barra de estado com letra clara enquanto a camada se vê (o fundo é escuro mesmo nos temas claros); depois volta ao que o tema manda.

## 2. Reduzir movimento

Com a opção do iOS ligada (`useReduzirMovimento()` de `componentes/base.ts`):

- O anel não gira.
- As três linhas aparecem **juntas**, só com opacidade: esperam 150, desvanecem em 150 (`duracao.rapido`).
- Mínimo 600, máximo igual (4200), saída igual (desvanecer de 200).

## 3. Como se constrói (sem dependências novas)

Já existem e chegam: `react-native-svg` 15, `react-native-reanimated` 4, `expo-splash-screen`.

- **Anel:** um `Svg` com três arcos, dentro de um `Animated.View` que roda (`transform: rotate`). Roda-se a vista e não o desenho: é só transformação, corre na thread de UI. Uma volta com `withTiming`, repetida com `withRepeat(withSequence(volta, withDelay(pausa…)))`.
- **Papel:** uma `View` com fundo e cantos, parada, por cima do anel.
- **Linhas:** cada uma é uma calha com `overflow: hidden` e cantos redondos; dentro, uma barra do mesmo tamanho que desliza da esquerda (`translateX` de menos a largura até 0, `withDelay` + `withTiming` linear). Só transformação; nada de animar larguras.
- **Saída:** opacidade da camada com `withTiming(0, { duration: duracao.saida })`; no fim desmonta.
- **Onde vive:** camada absoluta no `app/_layout.tsx` (raiz), por cima da pilha e antes do `Toast`. Assim cobre também o caminho para o login, e o `(conta)/_layout.tsx` não muda.
- **Não chamar** `SplashScreen.preventAutoHideAsync`: hoje a imagem parada sai sozinha ao primeiro desenho da app, e esse primeiro desenho já é a camada.

Geometria, nas coordenadas do `icon.png` (1024 × 1024). O `Svg` usa `viewBox="209 209 604 604"`, que é o recorte do `splash-icon.png`:

- Anel: centro (511, 511), raio 260 ao meio do traço, traço 84, pontas redondas. Ângulos desde o topo, sentido horário. Desenhar nesta ordem (o seguinte fica por cima): verde 6° a 150°, azul 156° a 240°, laranja 246° a 354°.
- Papel: x 404, y 364, 216 × 296, cantos 24.
- Linhas (pontas redondas): linha 1 x 436 a 588, centro y 436, espessura 16; linha 2 igual em y 488; linha 3 x 436 a 547, centro y 559, espessura 15.
- Para pontos no ecrã: multiplicar por 200 / 604.

Ficheiros:

| Ficheiro                                                           | Mudança                                                                                                                                                                                        |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `movel/componentes/ArranqueAnimado.tsx` (novo) + teste ao lado     | A camada, o desenho e os tempos.                                                                                                                                                               |
| `movel/tema.ts`                                                    | Tempos novos em `duracao` (`arranqueVolta` 1200, `arranquePausa` 200, `arranqueLinha` 300, `arranqueMinimo` 1400, `arranqueMaximo` 4200) e as 6 cores do arranque num objeto `CORES_ARRANQUE`. |
| `movel/app/_layout.tsx`                                            | Monta a camada.                                                                                                                                                                                |
| `movel/app.config.ts` + teste                                      | T4: `FUNDO_ARRANQUE` passa a um só valor; splash com a imagem nova nos dois modos.                                                                                                             |
| `movel/assets/splash-icon.png`                                     | Refeito: o mesmo anel, papel **sem linhas**, fundo transparente, 600 × 600 (hoje tem 600 × 599).                                                                                               |
| `movel/jest.reanimated-mock.js`                                    | Só se faltar algum `with…` que o componente use.                                                                                                                                               |
| `docs/movel.md`, `docs/estilos-e-design-system.md`, `HISTORICO.md` | Registo da mudança.                                                                                                                                                                            |

Ativos: o PNG não chega para animar (é uma imagem só, não dá para rodar o anel sem rodar o papel). O anel, o papel e as linhas são redesenhados em vetor **no código**, com as medidas acima; não é preciso ficheiro SVG. O único ativo de imagem novo é o `splash-icon.png` de papel em branco, exportado do mesmo desenho para coincidir ao ponto. Trocar o splash obriga a compilar o nativo de novo e a instalar por cabo (não vai por atualização pela internet). O ícone da app (`icon.png`, `icon-dev.png`) não muda.

## 4. Cores

Fixas, tiradas do `icon.png`, iguais em todos os temas. Ficam em `CORES_ARRANQUE` no `tema.ts` (não soltas no componente).

| Peça         | Cor                                                                  | Contraste            |
| ------------ | -------------------------------------------------------------------- | -------------------- |
| Fundo        | `#0a1622` (igual a `FUNDO_ARRANQUE` e ao fundo do tema Anel laranja) |                      |
| Arco laranja | `#fa933c`                                                            | 8,1:1 contra o fundo |
| Arco verde   | `#4bde80`                                                            | 10,5:1               |
| Arco azul    | `#60a6fc`                                                            | 7,3:1                |
| Papel        | `#f5f7fa`                                                            | 17:1 contra o fundo  |
| Linhas 1 e 2 | `#0a1622`                                                            | 17:1 contra o papel  |
| Linha 3      | `#fc7188`                                                            | 2,5:1 contra o papel |

Mínimo pedido: 3:1 para formas gráficas. Tudo cumpre menos a linha rosa (2,5:1). Fica assim de propósito: é a cor do ícone, é decoração e não informação, e mudá-la fazia a animação diferir do ícone. Se o Gabriel preferir cumprir à risca, a alternativa é `#f43f5e` (3,5:1), mudando também o ícone.

Legibilidade nos 12 temas: o arranque nunca assenta sobre o fundo de um tema, só sobre `#0a1622`. O único encontro com o tema é a saída: nos 6 temas escuros é quase impercetível; nos 6 claros é um clarear de 200 ms. Ver no iPhone com Anel claro e Menta (os mais claros) se o clarear incomoda; se sim, subir a saída para `duracao.entrada` (450).

Sem texto no ecrã. Para o leitor de ecrã a camada fica escondida (`accessibilityElementsHidden`, `importantForAccessibility="no-hide-descendants"`): o esqueleto por baixo já anuncia que a app está a carregar.

## 5. Critérios de aceitação

O que o jest verifica (`ArranqueAnimado.test.tsx`, com relógios falsos e o mock do Reanimated):

1. Ao montar, a camada existe (`testID="arranque-animado"`) com fundo igual a `FUNDO_ARRANQUE`.
2. Conta pronta aos 300 ms: a camada ainda existe aos 1399 ms e pede a saída aos 1400.
3. Conta pronta aos 2500 ms: pede a saída aos 2500.
4. Conta nunca pronta: pede a saída aos 4200, e não antes.
5. Depois da saída mais 200 ms, a camada já não está na árvore e não tapa toques.
6. Tempos pedidos ao Reanimated: volta de 1200; atrasos das linhas 200, 560 e 920; durações 300, 300 e 220.
7. Reduzir movimento ligado: nenhuma rotação nem repetição pedida; as três linhas com a mesma duração de 150; saída aos 600 com a conta pronta.
8. Depois de sair, mudar o estado da conta (sair e entrar) não volta a montar a camada.
9. `app.config.test.ts`: uma só cor de fundo nos dois modos, igual a `TEMAS["anel-laranja"].fundo` e a `CORES_ARRANQUE.fundo`; a mesma imagem nos dois modos.
10. O teste do `EsqueletoArranque` continua a passar sem alterações.

O que só se vê no iPhone (app Dev, instalada por cabo, arranque a frio):

1. Passagem da imagem parada para a animação **sem salto**: mesma posição, mesmo tamanho, mesma cor. Gravar o ecrã e ver quadro a quadro.
2. Giro fluido, sem soluços, também num arranque pesado (primeira abertura depois de instalar).
3. O anel pousa exatamente na posição do ícone no fim de cada volta.
4. Com o telemóvel em modo claro e em modo escuro, a imagem parada é a mesma.
5. Saída para um tema claro e para um escuro: sem piscar, barra de estado legível antes e depois.
6. Com Reduzir movimento ligado nas definições do iOS: nada gira.
7. Sem rede (modo de voo): a camada sai aos 4,2 s e fica o esqueleto.
8. Abrir por link ou por ficheiro partilhado: a animação não atrasa a chegada ao ecrã pedido para além do mínimo.

## Fora do âmbito

Som, vibração, texto ou nome da app no arranque; animação na web ou na Capacitor (congeladas); mudar o ícone; Android (o desenho é neutro, mas o splash do Android 12 recorta a imagem em círculo e pede acerto próprio quando lá chegar).
