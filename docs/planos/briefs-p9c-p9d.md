# Briefs do advisor para as sub-fases P9c e P9d (12/11/2026)

Guardados aqui para o agente de desenvolvimento os ler quando chegar a vez. A P9b foi lançada diretamente. Regras comuns a todas as sub-fases (disco, credenciais, conta de teste, relatório) estão em `docs/movel.md`.

## BRIEF P9c: Cores do aplicativo

**Objetivo:** «Cores do aplicativo» na nativa. O tema passa a ler `cfg.coresApp` (5 acentos por tema) e há um painel para as escolher, a gravar.

**Ler:** `src/hooks/useAplicarCoresPersonalizadas.ts` (`TOKENS_COR_APP`, `ROTULO_TOKEN`; um hex inválido volta ao padrão); `src/components/PainelCoresApp.tsx`; `src/components/SeletorCor.tsx`; `src/services/cfgService.ts` ~441 (`definirCorApp`); `src/utils/interface/categoriaVisual.ts` ~75-100 (`hexParaRgb`, `razaoContraste`); `src/styles/tokens.css` (o `--blu-txt` claro, ~linha 198, é `color-mix(65% --blu, #000)`; no escuro é igual a `--blu`, ~linha 41; `--soft-*`, gradiente e aba ativa são fixos); `movel/tema.ts`; `movel/componentes/base.ts` (`comOpacidade` só aceita `#rrggbb`); `docs/estilos-e-design-system.md` ~33-60.

**Desenho:**

- Correspondência: blu → `destaque`, grn → `verde`, red → `vermelho`, ylw → `amarelo`, pur → `roxo`.
- `destaqueTexto` é derivado: no claro é cada canal × 0,65 arredondado (#e8703a dá #974926, o valor atual); no escuro é igual ao `destaque`.
- O resto do tema não muda, como na web.
- Nova função pura `temaComCores(base, modo, coresApp: unknown)`, em `movel/tema.ts` ou num ficheiro ao lado: valida NA LEITURA, porque o valor vem da base de dados: tem de ser um objeto, os tokens têm de estar na lista de 5 e a cor tem de passar o `hexParaRgb`; normaliza para `#rrggbb` minúsculo, para o `comOpacidade` funcionar (diferença para a web, que passa o texto original); qualquer outra coisa (número, «vermelho», «#12», «#GGGGGG», array, `null`) dá a cor por omissão; devolve o `base` igual se não houver nada válido.
- `useTema()` passa a ler `useCfgStore((s) => s.cfg.coresApp)` e a combinar com `useMemo` por modo e por cores.
- Novo `useModoTema(): "dark" | "light"`, tirado da lógica atual, para o painel saber que tema está a editar.
- Procurar quem importa `claro`/`escuro` diretamente (`FundoVidro`, `Segmentado`, `EcraImportar`, `EcraEmBreve`, `vitrine`): se usarem acentos, passam a `useTema`; se não, deixar e dizê-lo.
- Copiar `TOKENS_COR_APP` e `ROTULO_TOKEN` para a nativa, com um teste que lê o texto da web. Não importar o hook da web, que traz o DOM.

**Onde se escolhe:** Definições › Aparência › «Cores do aplicativo» abre o `FolhaCoresApp`; o painel tem a amostra (pílula, +/− valor, alerta, roxo), a nota do tema, as 5 linhas com a marca «personalizada» e o `SeletorCor` da P9b; o `SeletorCor` ganha o `corDeFundo` (fundos `superficie` e `superficie2` do tema base): as cores com contraste abaixo de 4,5 ficam desligadas e o leitor de ecrã lê «contraste insuficiente»; a grelha é a da web, sem verde (pergunta 49); sem dependência nova, sem roda de cores livre.

**Gravar:** `escolherCorApp(modo, token, cor)` em `registarPersonalizacao.ts`, pelo `definirCorApp` sem mudanças: um valor absoluto em `coresApp/{modo}/{token}`, e `null` volta ao padrão. A pura `montarCorApp(modo, token, cor, fundos)` só aceita `dark`/`light`, os 5 tokens e uma cor da grelha com contraste ≥ 4,5 contra os dois fundos. Caso contrário, «Valor inválido.».

**Paridade à mão:** `src/testes/casosCoresApp.ts`. Escrita: os pacotes de cada token × tema, o «Cor automática» e os `forcado` (token «tvde», tema «sepia», cor reprovada no contraste, cor fora da grelha). Corre na lógica e nos serviços, na web (`PainelCoresApp` verdadeiro) e na nativa. Leitura: para cada caso, o `coresApp` bruto e o tema esperado, campo a campo, escrito à mão (incluindo o `destaqueTexto` derivado e «#ABC» que passa a «#aabbcc»). Na web confere-se que `--token` fica com a mesma cor normalizada; na nativa, que `temaComCores` dá esse objeto. Como se testa o que o ecrã desenha: renderizar com jest um `KpiCard` positivo e negativo, a aba ativa da `BarraAbas` e um `Botao` primário com `coresApp` na store, e verificar a cor no `style` achatado; depois apagar `coresApp` e ver a cor voltar ao padrão. Mutações: não derivar `destaqueTexto`; aceitar «#12»; ignorar o modo. Não verifiquei o arredondamento exato do `color-mix` no WebKit para cores personalizadas: o teste tem de fixar os valores à mão contra o navegador.

**Sem rede:** um pacote por escolha; reabrir envia uma vez; o tema muda logo (store local), sem esperar pelo servidor.

**Prova no simulador** (conta de TESTE, cópia antes e conta igual no fim): terracota personalizada no escuro, vista no Início e na barra; confirmar que o claro ficou intocado; verde e vermelho num KPI; «Cor automática»; um valor inválido posto à mão na conta de teste (e reposto): a app mostra o padrão e não rebenta; letra grande.

**Critérios de «feito»:** os mesmos da P9b, mais nenhum ecrã a usar `claro`/`escuro` com acentos.

**NÃO fazer:** mudar os tokens base, o `--on-blu`, os gradientes ou os `--soft-*`; mudar a web (as perguntas 46 e 49 ficam para o Gabriel); misturar com lógica que não seja de cores; pôr cores soltas fora do `tema.ts`.

## BRIEF P9d: exportar a Caixa de saída

**Objetivo:** antes do TestFlight, exportar a quarentena e as cópias brutas da caixa de saída como texto, pelo `Share` do React Native. É nativo em iOS e Android; sem `expo-sharing` (a pergunta 44 continua aberta).

**Ler:** `src/services/outbox.ts` ~49-160 (`EntradaOutbox`, `lerQuarentena`; o `lerCopiasBrutas` devolve também o `guardadoEm`, e a `chave` TEM O UID: `finapp_outbox_{uid}`); `movel/ecras/EcraCaixaDeSaida.tsx`; `movel/sessao/useCaixaDeSaida.ts`; `movel/sessao/descreverEntrada.ts`; `PENDENCIAS.md` (limites da P3 em `docs/movel.md`, «Caixa de saída visível»).

**Formato** (`JSON.stringify(x, null, 2)`, legível):

```
{ "app": "FinApp", "formato": 1, "exportadoEm": "<ISO>",
  "quarentena": [{ "criadoEm": "<ISO>", "descricao": ["Despesa: Café (€ 2,50)"], "patch": {…} }],
  "copiasBrutas": [{ "origem": "fila" | "quarentena" | "outra", "guardadoEm": "<ISO>" | null, "bruto": "…" }] }
```

**Regras do formato:** sem uid e sem e-mail: a `chave` é trocada pela `origem`; por defesa, todas as ocorrências do uid no texto final passam a `{uid}`, e o mesmo para o e-mail da sessão, `{email}`. Só se leem as duas funções do outbox. Nada mais do AsyncStorage: a sessão do Firebase guarda tokens. Se o `id` da entrada contiver o uid, sai como os outros (`{uid}`). As datas vêm por parâmetro (`agora`), para o teste.

**Função pura:** `montarExportacaoCaixa({ quarentena, copias, uid, email, moeda, agora }): string`, em `movel/sessao/exportarCaixa.ts` (usa `descreverEntrada`).

**Ecrã:** em `EcraCaixaDeSaida`, um `Botao` neutro «Exportar» no fim, só quando há quarentena ou cópias; antes de partilhar, uma confirmação (`ConfirmarAcao`): «O texto inclui os valores e descrições destes registos. Partilhe só com quem vai ajudar a recuperá-los.», com o verbo «Exportar»; depois, `Share.share({ message })`; cancelar a partilha não mostra aviso; um erro vai para o toast «Não foi possível exportar.» e para o `erros_app`, sem `catch` vazio; um toque de cada vez; exportar não apaga nem muda nada.

**Testes:** o texto exportado é escrito À MÃO, byte a byte, para: uma quarentena com 2 entradas; uma cópia bruta ilegível («{nao json»); um uid metido num patch e na chave; verificar que o texto não tem o uid, o e-mail, «finapp_outbox_», «token» nem «firebase:»; vazio: o botão não aparece; no ecrã (jest): a confirmação e depois `Share` chamado com esse texto; o cancelamento; o erro; mutações: deixar passar a chave com o uid; ler outra chave do armazém.

**Sem rede:** funciona sem rede, porque não toca no servidor. Provar com `goOffline`.

**Prova no simulador** (conta de TESTE): pôr à mão 1 entrada na quarentena e 1 cópia bruta (por script fora do projeto), exportar, guardar o texto na pasta de rascunho (fora do git), conferir que não tem o uid e apagar tudo no fim. A conta e o disco ficam como estavam.

**Critérios de «feito»:** as 4 verificações passam; `docs/movel.md` atualizado (a secção P3 deixa de dizer «não há ecrã para exportar»); `PENDENCIAS.md`, `HISTORICO.md` e o plano atualizados.

**NÃO fazer:** exportar a fila por enviar (pergunta 48); usar ficheiros ou `expo-sharing`; mudar `outbox.ts`; incluir a `cfg`, erros, credenciais ou tokens. O texto exportado nunca vai para o git nem para os docs.
