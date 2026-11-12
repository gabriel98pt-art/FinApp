# Brief inicial do advisor para a P10: gestos e movimento (12/11/2026)

Escrito a partir do plano (`migracao-react-native.md`, P10: «Arrastar para fechar, puxar para atualizar, vibração (haptics), transições. Feito quando: fluido no iPhone e correto com movimento reduzido. Depende de: P5 a P9») e das regras das skills de gestos e de animação em Expo (gesto: o elemento segue o dedo 1:1 e acaba numa mola com a velocidade do dedo; animação: primeiro decidir SE anima; o que se usa 100 vezes por dia não anima; Reanimated no fio da interface; movimento reduzido entra com a animação). Só arranca depois da P9i e das decisões abaixo. Regras comuns como nos briefs da P9.

## O que já existe (não refazer)

- **Arrastar para fechar:** as folhas já são a folha NATIVA do iOS (`formSheet` em `movel/componentes/BottomSheet.tsx`): arrasto, mola, véu, teclado e movimento reduzido são do sistema; `temAlteracoes` já barra o arrasto e pergunta. Não há nada a construir; só provar com toques.
- **Movimento reduzido:** `useReduzirMovimento` (`movel/componentes/base.ts`) já é usado no `Toast` (mola ou só opacidade) e no `Esqueleto`.
- **Retorno ao toque:** as linhas usam `pressed` (opacidade 0,6 ou `superficie2`), sem animação: está certo (usado dezenas de vezes por dia).
- **Abas:** `animation: "fade"` em `movel/app/(abas)/_layout.tsx:26` (o círculo da barra é que desliza).
- **Sem** `react-native-gesture-handler` nem `expo-haptics` instalados (estão na lista do plano, secção 5).

## Decisões para o Gabriel (antes de arrancar)

1. **Puxar para atualizar.** Na web só serve para procurar uma versão nova da PWA (`src/hooks/usePullToRefresh.ts`). Na nativa os dados chegam sozinhos (ouvintes do Realtime Database); um «atualizar» que não atualiza nada é enganador. Recomendação: NÃO pôr. Alternativa: no Início, só quando há registos por enviar, puxar volta a ligar e reenvia a caixa (`reconectarAgora`).
2. **Vibração.** Instalar `expo-haptics` (módulo nativo: prebuild sem `--clean`, ~2 GB de disco). Recomendação: sim, só em poucos sítios: (a) seleção leve ao mudar o `Segmentado`, o `SeletorMes` e os interruptores; (b) sucesso ao gravar um registo novo (Registo rápido); (c) aviso quando uma gravação é recusada. Nada em toques de navegação, rolagem ou abas. O iOS já respeita o «Sons e vibração do sistema» desligado; sem interruptor próprio na app.
3. **Abas sem animação.** A regra de movimento: trocar de aba (muitas vezes ao dia, entre iguais) não anima. Recomendação: passar o `fade` a nenhum, e o círculo da barra continua a deslizar. É mudança de design: só com o sim do Gabriel.
4. **Deslizar numa linha** (por exemplo para apagar) não existe na web; seria funcionalidade nova e pede `react-native-gesture-handler`. Recomendação: não na P10 (o toque longo e o menu já existem).
5. **Onde se prova.** «Fluido no iPhone» só se vê num aparelho com toques: aqui o Simulator.app não corre e a conta Apple gratuita não deixa instalar (máximo 3 apps). Recomendação: fazer o código e os testes já, e dar a P10 por feita só depois de o Gabriel a usar no iPhone (com a conta paga validada, ou libertando um lugar).

## BRIEF P10 (com as recomendações acima aceites)

**Ler:** `DESIGN.md` e `docs/estilos-e-design-system.md` (movimento); `src/styles/motion.css` e `movel/tema.ts` (`duracao`, `mola`); `movel/componentes/base.ts`, `Toast.tsx`, `Esqueleto.tsx`, `BottomSheet.tsx`, `Segmentado.tsx`, `SeletorMes.tsx`, `LinhaInterruptor.tsx`, `RegistoRapido.tsx`; `movel/app/(abas)/_layout.tsx`; `movel/app.config.ts` e o seu teste; `~/.claude/skills/animate-expo/SKILL.md` e `~/.claude/skills/gestures/SKILL.md`.

**Desenho:**

1. **Vibração num só sítio:** `movel/componentes/vibrar.ts` com três funções (`vibrarSelecao`, `vibrarSucesso`, `vibrarAviso`) por cima do `expo-haptics`, cada uma a engolir a falha com `console.warn` (vibrar nunca pode partir uma gravação; sem `catch` vazio). Neutro iOS e Android (o `expo-haptics` cobre os dois). Chamadas: `Segmentado`, `SeletorMes`, `LinhaInterruptor` (seleção, só quando o valor muda); `RegistoRapido` depois de «pedido» ou «guardado» (sucesso); recusa do servidor (aviso). Nenhuma noutro sítio sem passar pelo advisor.
2. **Abas:** `animation: "none"` (se o Gabriel disser sim à decisão 3).
3. **Auditoria de movimento:** cada `Animated`/`withSpring`/`withTiming` da nativa respeita `useReduzirMovimento` (hoje são o `Toast` e o `Esqueleto`; o `withSequence` do brilho do `Esqueleto` com movimento reduzido não pulsa) e usa só `duracao`/`mola` do tema, sem valores soltos. Nenhuma animação de `height` ou de `setState` por fotograma.
4. **Fica de fora:** puxar para atualizar (decisão 1), deslizar nas linhas (decisão 4), `@gorhom/bottom-sheet`, transições próprias entre ecrãs (as do sistema chegam), `react-native-gesture-handler`.

**Dependências e disco:** `cd movel && npx expo install expo-haptics`, versão fixa sem `^`/`~`; sem plugin e sem permissões (o `app.config.test.ts` prova-o; o `Info.plist` sem chaves `NS...UsageDescription` novas). `df -h /` antes do prebuild; com menos de 5 GiB, parar e pedir espaço ao Gabriel. Código e jest primeiro, prebuild e compilação uma vez no fim. Se o `npx expo install` subir dependências de outros pacotes (como o `@expo/config-plugins` na P9h), dizê-lo no relatório.

**Testes (jest):** `vibrar.ts` com o `expo-haptics` simulado: cada função chama o tipo certo; uma falha não lança e avisa. `Segmentado`, `SeletorMes`, `LinhaInterruptor`: vibra ao mudar, não vibra ao tocar no que já está escolhido. `RegistoRapido`: sucesso só depois de «pedido»/«guardado», nunca em «invalido». Movimento reduzido: `Toast` e `Esqueleto` sem mola nem pulsar. Abas: `animation` igual a `"none"`. **Mutações:** vibrar sem mudança de valor; deixar a falha do haptics lançar; tirar o ramo do movimento reduzido no `Toast`.

**Prova:** simulador só para ver que nada parte (a vibração não existe no simulador). A prova real (fluidez, vibração, arrastar as folhas com e sem alterações, movimento reduzido ligado nas definições do iPhone) é no iPhone com o Gabriel: lista curta em `PENDENCIAS.md` («P10: provar no iPhone»).

**Critérios de «feito»:** as 4 verificações e o jest da nativa; `docs/movel.md` (secção P10: onde vibra e porquê, abas sem animação, a auditoria); `DESIGN.md`/`docs/estilos-e-design-system.md` (a regra da vibração e das abas na nativa); `PENDENCIAS.md`; `HISTORICO.md`; o plano (P10 com o código feito; FEITA só depois do iPhone); `expo-haptics` marcado como instalado na secção 5.

**NÃO fazer:** vibrar em navegação, rolagem ou a cada tecla; animar a troca de abas; gestos próprios nas folhas; instalar `react-native-gesture-handler` ou `@gorhom/bottom-sheet`; valores de tempo ou de mola fora do tema; `prebuild --clean`; apagar compilações para ganhar espaço sem o Gabriel dizer.
