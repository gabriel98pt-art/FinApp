# Pendências — FinApp

Este arquivo não faz parte do app. É a lista do que ficou de fora quando se
pergunta "o que falta fazer" — coisas que foram identificadas mas não
resolvidas, com o motivo de terem ficado pra depois. Toda vez que alguém
perguntar "o que falta", isto entra na resposta junto com o resto.

Entrada mais recente no topo.

---

## Botão de reembolso na despesa (01/12/2026)

O Gabriel viu que o botão de reembolso continua na despesa e acha que não é o ideal. Pediu para deixar para depois. Quando se pegar nisto: perguntar o que ele prefere (tirar, esconder num menu, outro sítio) antes de mexer.

## A seguir: data de vencimento de uma parcela (01/12/2026)

O Gabriel pediu para tratar, logo depois de «Dividir uma prestação no cartão», a questão da data de vencimento de uma parcela. Ainda não explicou o problema: perguntar-lhe o que está errado antes de mexer.

## Densidade da nativa: o que fica (29/11/2026)

- Pesquisa desalinhada (captura 3 do iPhone): não se reproduz no simulador com o código atual, nem com letra normal, grande ou de acessibilidade. A captura mostra o defeito que o commit 11e3911 corrigiu. Instalar a versão atual no iPhone e voltar a olhar; só mexer em `useAlturaDoCampo` se continuar.
- Sino com categorias perto do limite: só na nativa, sem contar no número vermelho. Depois da 1.0.
- `movel/componentes/CampoMoeda.tsx` ainda tem `minHeight: alvo` de origem (todos os usos o sobrepõem): passar a `useAlturaDoCampo` quando se mexer.
- Decidir se Orçamento e Metas ganham o botão Detalhe depois de o Gabriel usar a 1.0.

## Interruptor desligado no tema claro com pouco contraste (28/11/2026)

Gate 2, ponto 8: na nativa, o interruptor desligado no claro fica perto de 2:1 contra o fundo. É o desenho do iOS; prioridade baixa, ver depois da 1.0.

## Copiloto IA da web dá erro 500 (28/11/2026)

`POST /api/copiloto-ia` falha em produção (`req.headers.get is not a function`): a Vercel passou a chamar a função com o pedido Node, não com o `Request` da web. Já estava assim antes do push de 28/11 (o `api/` não mudou). Veredito do advisor: deixar como está (falha antes do token e do Gemini, não gasta a chave nem toca em dados; a nativa não usa isto; a web está congelada). Correção mínima, se o Gabriel ainda usar o Copiloto na web: `export default { fetch: handler }` em `api/copiloto-ia.ts` e o teste a usar `.default.fetch`; provar com um preview e um POST sem token (tem de dar 401). A frase do `CLAUDE.md` «a Vercel tem de continuar por causa de `api/copiloto-ia.ts`» deixou de valer na prática: agora a Vercel serve também as páginas de privacidade e suporte da App Store.

## P13b: polimento da nativa, só código (12/11/2026)

Feito e provado no simulador (iPhone 17 e iPhone SE) o que se alcança sem toques; ver `docs/movel.md`, «Acessibilidade e ecrãs pequenos (P13a e P13b)». **Para o Gabriel, no iPhone:**

- **Rolar com o dedo cada ecrã com letra no máximo** (Receitas, Despesas, Planeamento, Análise, Veículo, TVDE, Importar, Calendário): nada cortado, nada por cima de outra coisa, o fim de cada lista alcança-se por cima da barra de abas. **Abrir cada folha** com a letra no máximo (as 4 do Veículo, `FolhaSemana`, as do Importar, o Copiloto): não se viram (só se navegou por rotas) e o número grande dos campos de valor continua com o teto de 20% da P13a.
- **Ligar o modo discreto com cada aba aberta** (Início, Despesas, Cartões, Veículo com as 5 abas, TVDE): o defeito da P8d («bolinhas por cima do selo») NÃO se reproduziu no simulador, nem com letra normal, nem no máximo, nem no SE. Se aparecer no iPhone, dizer em que aba e com que letra.
- **VoiceOver** nos campos de texto e nos interruptores: o teste prova que o nome existe, não a voz. Os valores escondidos têm de dizer «valor oculto».
- **Não visto e por ver:** as abas Metas, Calendário, Meses, Períodos e Extras e a lista do Importar com linhas, com letra no máximo (só se alcançam com toques); o Calendário e a linha do extrato receberam o mesmo remédio pelo padrão, sem captura.
- **Ficou de fora por decisão do advisor (pergunta 76):** listas longas (medir no aparelho), a barra «Concluir» do teclado numérico (pediria `react-native-keyboard-controller`), VoiceOver real, o nome enganador de `useAlteracao.ts` (seria refactor), a bolha do Veículo nas listas, a largura do botão da caixa e a folha da carga a 94%.
- **Observação sobre a web (pergunta 77):** as listas de Despesas e Receitas mostram os valores com o modo discreto ligado (igual à web). Recomendação: esconder nas duas.
- **Disco:** durante a prova o disco caiu a 3,3 GiB com o simulador do SE criado; ficou a regra de só o criar com 9 GiB livres, de o apagar logo a seguir às capturas e de o vigia parar tudo abaixo de 3,5 GiB. Pergunta 75: autorização para apagar as caches de `movel/build/dd-sim`.
- **Resto do simulador iPhone 17:** o `Documents` da app tem um ficheiro `ponte-qa-res.json` de uma prova antiga (fora do git, sem efeito). A cópia local da conta (MMKV) pode ter dados de exemplo desta prova até à primeira leitura do servidor (cada arranque substitui-os pelos da conta); nada foi escrito na conta de teste (conferida igual por leitura).

---

## Preparação da loja e segurança da nativa (12/11/2026)

Feito sem conta paga, sem `prebuild` e sem publicar (ver `docs/movel.md`, «Segurança antes dos testers», e `docs/loja/`). **Fica para o Gabriel:**

- **Perguntas 64 a 75** (`docs/planos/perguntas-ao-gabriel.md`): cifrar o armazém local (64), registo de falhas (65), atualizar dependências (66), onde publicar a política e o contacto (67), conta de demonstração (68), ícone final (69), nome e subtítulo (70), categoria e classificação (71), forma do envio da P14 (72), consola do Google e do Firebase (73), regras do RTDB e contador da IA (74) e apagar caches de compilação (75). A 76 (polimento da P13b) e a 77 (modo discreto nas listas) estão em «P13b» acima.
- **Revisar e publicar a política de privacidade** (`docs/loja/politica-de-privacidade.md`); só depois pôr o link na app e na ficha. Decidir o capítulo da IA (P7f) e confirmar a frase sobre quem administra a base de dados.
- **Criar a conta de demonstração** para a Apple, com dados inventados (nada foi criado). Notar que a nativa não tem registo de contas.
- **Capturas da loja:** só o guião está feito. Fazer no simulador do iPhone maior, com a conta de teste e dados inventados (ver se os da conta de teste parecem reais antes).
- **Confirmar no arquivo da P14** (depois do próximo `prebuild`): `PrivacyInfo.xcprivacy` com os sete tipos de dados e as razões de API (as do Expo mais DiskSpace E174.1 e 85F4.1 e FileTimestamp 3B52.1); `ITSAppUsesNonExemptEncryption = false`; sem `NSBonjourServices` nem `NSLocalNetworkUsageDescription` no Info.plist final (hoje só visto numa compilação Release do simulador). A configuração de origem de produção ainda os traz; a fase do `expo-dev-launcher` tira-os. Comando exato: `/usr/libexec/PlistBuddy -c Print <arquivo>.xcarchive/Products/Applications/*.app/Info.plist | grep -E 'NSBonjourServices|NSLocalNetworkUsageDescription'` (não pode imprimir nada). A fase «Strip Local Network Keys for Release» do `expo-dev-launcher` falha em silêncio, por isso só esta conferência a prova.
- **Registo de erros técnicos (`erros_app`):** decidido pela sessão principal (Gabriel ausente): conta como «outros dados de diagnóstico» e está declarado no manifesto, na ficha, na nota e na política (mensagem, pilha, ecrã e hora, nada filtrado). Se o Gabriel preferir filtrar o conteúdo antes de gravar, é mudança de comportamento e pergunta à parte.
- **Regras do RTDB:** o contador `iaUso/{dia}` pode ser reposto pelo próprio dono (P7f; pergunta 74). Não se mexeu.
- **Nome e identificador da conta no manifesto:** foram acrescentados ao que o brief listava (a app guarda ambos). Reverter só se se decidir o contrário.

---

## P12a: registo do Apple Pay, lógica (12/11/2026)

Lógica feita e provada por testes (vitest). Nada de Swift nem de iPhone. **Fica para a P12b e para o Gabriel:**

- **A intenção, a fila no App Group e a lista «A rever» no ecrã:** P12b. No aparelho pede a conta Apple Developer paga validada. Depois: criar a automação «Transação» da Wallet uma vez e fazer um pagamento real.
- **O Swift tem de escrever a data em hora LOCAL com a hora e os minutos** (`AAAA-MM-DDThh:mm`); a lógica recusa a data sem hora e a hora em UTC (`Z`) e manda-as para «A rever».
- **O cartão do pedido tem de ter o nome exato do cartão na FinApp** (sem maiúsculas nem acentos). Ver se a Wallet dá um nome fácil de igualar ou se a intenção pede o cartão à parte (pergunta 63).
- **Limite conhecido:** duas execuções da automação que cruzem a fronteira de um minuto têm chaves diferentes; a segunda vai para «A rever» em vez de duplicar. Aceitável; reavaliar com pagamentos reais.
- **Camada 3** (a importação do extrato marcar a linha já registada pelo Apple Pay como duplicada): ligar na P12b; a lógica de `verificarDuplicata` já a cobre se a despesa existir.
- **Sugestão de categoria:** de fora, por decisão do plano (o Gabriel escolhe). Se um dia entrar, é opcional.

---

## P11a: resumo do widget (12/11/2026)

Lógica feita e provada por testes (vitest). Nada de Swift nem de iPhone. **Fica para a P11b e para o Gabriel:**

- **O widget em si** (SwiftUI, App Group, módulo `grupo-app`): P11b, só no simulador. No aparelho, o App Group pede a conta Apple Developer paga validada (as equipas pessoais não o têm).
- **Decisões tomadas na tua ausência (pergunta 62):** o que conta como «por pagar», e que o Modo discreto também tira os dias de atraso.
- **Ver no iPhone, quando houver widget:** que o saldo, as receitas e as despesas do widget são iguais às do Início, e que no Modo discreto o ecrã bloqueado só mostra nomes.

---

## P13a: acessibilidade e ecrãs pequenos (12/11/2026)

Código feito e provado no simulador (iPhone 17 e iPhone SE 3.ª geração, letra `accessibility-extra-extra-extra-large` e letra normal). **Só se prova com dedo e VoiceOver reais no iPhone:**

- **«Escolher data» no iPhone SE:** resolvido na revisão. O `flex` 1,7 foi trocado por largura pelo conteúdo e medido no simulador SE (letra normal, extra-extra-grande e extra-extra-extra-grande: «Hoje», «Ontem» e «Escolher data» inteiros). Só falta ver no iPhone SE real, se existir um.
- **Build com a ponte no simulador iPhone 17:** o simulador tinha instalado um build com a ponte temporária da prova (um `useEffect` a consultar uma porta local), já sem efeito (sem servidor a responder). Foi substituído em 12/11/2026 por um build limpo (`movel/build/dd-sim`): `git grep` e o bundle têm 0 ocorrências da ponte. Nada por fazer.
- **VoiceOver a ler os nomes novos:** as cores («Cor terracota», «Cor azul, já usada por outra categoria») e os ícones («combustível», «mealheiro»). Os testes provam o nome, não a voz. Conferir que cada cor se distingue das vizinhas e que «Wi-Fi» e «hospital» soam bem.
- **A ordem de leitura** da folha do Registo rápido com letra grande (descrição, pílulas, data em coluna, categoria, cartão, Registar) e o rolar da folha com o dedo até ao botão «Registar» (as capturas só mostram a parte de cima).
- **O iPhone SE a sério (conta gratuita, sem aparelho):** só se viu no simulador; o teclado numérico por cima do «0,00» e o rolar com o teclado aberto pedem o aparelho.
- **Letra grande a meio do dia:** mudar o tamanho com a app aberta (a app lê a escala ao desenhar; o React Native deve reagir, não se viu).
- **Na web, por decidir (pergunta 61):** as cores e os ícones continuam a ler o hex e o id em inglês no VoiceOver do Safari.
- **Ficou de fora, por decisão do brief:** listas longas (medir primeiro no iPhone), a barra «Concluir» do teclado numérico, a bolha do Veículo nas listas, a largura do botão da caixa. **Também não feitos aqui (não cortavam nada nas capturas):** o redesenho ao vivo do Modo discreto nas Fixas do Veículo (defeito da P8d), a linha «Tudo enviado» quando só há cópias na Caixa de saída (texto, decisão de desenho) e os ecrãs que não estão nas 5 vistas (Receitas, Planeamento, Análise, Veículo, TVDE, Importar) com letra no máximo: o mesmo remédio (teto da escala nos títulos, valor por baixo do nome com `useLetraGrande`) deve ser repetido por onde se vir um corte; por ver no iPhone.
- **Anotações antigas resolvidas:** os círculos com letra (`AnelProgresso`, `AnelTaxa` e o número do selo do sino já não crescem com a letra do sistema; a inicial da `CategoriaBolha` e o `Avatar` já tinham sido tratados), o nome de cores e ícones em português na nativa, o selo do sino sobre o sino (o mês do cabeçalho tapava o perfil e o sino), o título «Definições» partido a meio da palavra, o número de `CampoValorDestaque` partido por 3 linhas no SE.

---

## P10: provar no iPhone (12/11/2026)

A P10 (gestos e movimento) está «código feita»: o jest e o simulador provam tudo menos o que se sente com o dedo. Para o Gabriel, no iPhone:

- Sente-se uma vibração leve ao mudar o Segmentado, o mês (setas e folha) e um interruptor, e uma de sucesso ao guardar um registo (e uma de aviso quando o servidor recusa um).
- Não vibra ao navegar, nem a rolar, nem nas teclas.
- Trocar de aba sem fade não parece brusco.
- Arrastar uma folha sem alterações fecha; com alterações pergunta.
- Com «Reduzir movimento» ligado, o aviso e a barra de abas não saltam.
- Tudo fluido num mês com muitos lançamentos.
- A vibração do «aviso de recusa» só se vê com um registo realmente recusado pelo servidor (difícil de provocar de propósito); fica provada só por testes.

---

## Apagar a conta na app nativa (P9i): o que fica (12/11/2026)

- **Apagar a conta: provado só por testes simulados.** Nenhuma conta foi apagada, criada ou tocada (decisão do Gabriel): a prova é o `apagarConta` do serviço, a caixa, o `esquecerConta` e o `useSessaoConta` verdadeiros sobre o Firebase Auth e a base de dados simulados, mais a inspeção do código e das regras. **Por provar com o Gabriel, quando quiser:** apagar uma conta descartável SUA a sério (ver o `deleteUser` e o `null` em `users/{uid}` no servidor); recomendado antes da loja (a Apple pede o apagar dentro da app). Alternativa não recomendada agora: o emulador local do Firebase (Auth e Database a sério), que pede `firebase-tools` e Java como dependências de desenvolvimento.
- **Prova com toques** (Simulator.app não corre aqui): os toques no botão «Apagar a conta», a folha de apagar, o teclado e o preenchimento automático da senha, e o alerta a vermelho. A folha foi vista no simulador por uma ponte temporária (já removida), sem tocar em «Apagar conta».
- **Registos por enviar perdem-se, de propósito:** o alerta diz quantos (por enviar e recusados, desde o passo 0 da P10). As cópias brutas da caixa também saem (`descartarCaixa`), mas o alerta não as conta.
- **Sem resposta do servidor depois de descartar a caixa:** a conta pode ser apagada quando a ligação voltar; a pessoa repete para concluir (seguro). Um registo novo nessa janela (até 15 s) seria pedido depois do `remove`: na nativa pode ser um registo gerado em segundo plano durante a espera; desde o passo 0 da P10 a caixa recusa-o (`MSG_CONTA_A_APAGAR`) até a app reabrir.
- **O backup guardado na cópia de segurança (`_seguranca`) também se apaga** com a conta: a nota da folha manda exportar o backup antes.
- **Infraestrutura de testes:** `movel/jest.import-dinamico.js` (plugin do Babel só do jest) troca `import()` por `require` para o `jest.mock` apanhar o Realtime Database que o `apagarConta` carrega a pedido. Sem dependências novas.

---

## Backup na app nativa (P9h): o que fica (12/11/2026)

- **Prova com toques** (Simulator.app não corre aqui): os toques nos botões, o seletor de ficheiros (JSON e texto), o envio real da folha de partilha para uma app (só se viu abrir) e o rolar da folha com letra grande (o fundo do resumo corta na captura, é o rolar).
- **Limite de 20 MB** (`BACKUP_MAX_BYTES`, estimativa): subir se um backup real passar de 10 MB. A web não tem limite.
- **Rascunhos depois de restaurar ou repor (resolvido em 12/11/2026, passo 0 da P9i):** o rascunho da importação recomeça (sem linhas nem selo; o texto colado fica), porque guarda duplicatas calculadas contra a conta antiga, contas escolhidas e, se selado, ids que o backup pode não ter. O do link do registo não muda (é um formulário, valida ao gravar). **Alteração à web (informar o Gabriel):** `FolhaBackup.tsx` fazia o mesmo defeito e, além disso, não recomeçava a pilha do «Desfazer»: importar um extrato, restaurar um backup nos 2 minutos seguintes e voltar a Importar deixava o «Desfazer» da faixa ativo, e desfazer gravava o estado de antes da importação da conta antiga por cima da conta restaurada. Corrigido numa linha de integridade de dados, com teste; nenhuma funcionalidade mudou.
- **Registos recusados de antes, depois de restaurar:** a pergunta de restaurar e a de repor avisam quantos registos recusados há na Caixa de saída (são da conta de antes: «Tentar de novo» gravá-los-ia por cima da restaurada). Só avisa; bloquear o «Tentar de novo» é a pergunta 59.
- **Uma só cópia de segurança:** uma segunda restauração substitui-a (o texto da folha diz-o). Sem backups automáticos nem vários.
- **«Não há cópia de segurança para restaurar.»** vai também para `erros_app` (o `esperarResposta` regista toda a falha); é só ruído, não perde nada.
- **Sem resposta do servidor:** a escrita fica na fila do SDK e pode chegar horas depois; a trava mantém-se até lá e o texto manda conferir os dados. Uma exportação sem resposta não deixa nada pendente.
- **Pergunta 58:** «Repor os dados de antes» só existe na nativa.
- **Android:** nada do que se fez o impede (`expo-sharing` e `expo-file-system` são neutros); não compilado.

---

## Contas e cartões na app nativa (P9f): o que fica (12/11/2026)

- **Prova com toques** (Simulator.app não corre aqui): os toques nas linhas, no menu, nos campos dos dias (o teclado numérico e o gravar ao sair do campo), a pergunta de apagar e a folha «Registar método». As ações correram no simulador por uma ponte temporária que chama as mesmas funções.
- **O caso «conta por migrar» só está provado nos testes:** a conta de teste já estava migrada e não se desmigrou à mão. Os testes cobrem-no (12 pacotes escritos à mão, a leitura do servidor depois do pacote e uma mutação que força o patch cirúrgico e falha 19 testes).
- **Pergunta 56 (o aviso de apagar):** a nativa já diz que os pagamentos de fatura, o saldo inicial e a fatura manual da conta também se apagam (só texto; o que se apaga não mudou). A web continua com o aviso antigo até o Gabriel responder.
- **Pergunta 57 (os dias da fatura):** a nativa recusa fora de 1 a 31 («Escolha um dia de 1 a 31.») e só grava ao sair do campo; a web apaga o dia em silêncio e grava a cada tecla. Diferença de propósito, anotada.
- **Renomear na nativa abre com o nome da instituição** («Itaú»); a web abre com o nome do método («Itaú · Crédito»), que ao confirmar daria à instituição esse nome com o tipo. Renomear um método de uma instituição com dois métodos muda o nome dos dois (igual à web).
- **Duas ações seguidas nos dois campos dos dias:** se a pessoa sai de um campo e o pedido ainda está a correr (pede rede e confirma o servidor, uma fração de segundo) e logo sai do segundo, o segundo recusa com «Há um pedido de contas em curso. Aguarde.» e o campo volta ao valor da conta. É a trava única de propósito (um pacote destes grava a árvore inteira numa conta por migrar). Um dia igual ao guardado («05» com 5) nem pede rede nem trava.
- **Teclado numérico e fechar a folha (passo 0 da P9h, 12/11/2026):** o teclado numérico do iOS não tem tecla de concluir (o `returnKeyType` não se aplica). Tocar fora do campo conclui (o fundo da folha fecha o teclado e o `onEndEditing` grava). Fechar a folha com o teclado aberto desmonta o campo, e o `onEndEditing` pode já não chegar a JS: por isso o campo também grava o dia escrito ao desmontar (uma só vez; testado a fechar pelo botão). **Por provar com toques na P13:** se, ao arrastar a folha com o teclado aberto, o iOS entrega o `onEndEditing` antes ou depois de desmontar (os dois caminhos estão cobertos), e se vale a pena uma barra «Concluir» por cima do teclado.
- **Contas apagadas noutro aparelho:** se a conta some com o menu aberto, a linha e o menu desaparecem sem aviso (nada se grava). Se some entre o toque e a ação, diz «Essa conta ou cartão já não existe.».
- **Letra grande:** a folha rola; os campos dos dias ficam um por linha e nada se corta.

---

## Minha conta na app nativa (P9g): o que fica (12/11/2026)

- **Prova com toques** (Simulator.app não corre aqui): escolher uma foto de verdade na galeria (o recorte do iOS com `allowsEditing`, que na prova foi substituído por um ficheiro real passado à mesma redução), o teclado e o preenchimento automático da senha.
- **Uma foto pedida com rede que o servidor recusa depois** fica na fila como qualquer pacote; se for recusada de vez vai para a quarentena e a exportação da Caixa de saída (P9d) leva o texto da fotografia. Muito improvável (a rede é pedida antes), mas existe.
- **A senha não se troca com a conta de teste sem risco:** se a «volta» falhar, a conta fica com a senha temporária. Na prova correu bem; não repetir seguidamente (o Firebase bloqueia com `too-many-requests`).
- **Temporários da redução** ficam na cache da app (privada; o sistema limpa-a). Apagar à mão se a P13 o pedir.
- **Apagar a foto não pergunta** (igual à web) e a foto antiga fica na fila do servidor até ser reescrita; nada mais a limpar.
- **Letra grande:** a «Minha conta» e a da senha rolam e não cortam nada; o botão «Escolher foto» parte-se em duas linhas (aceitável). Os outros círculos com letra (que não são a `CategoriaBolha` nem o `Avatar`) ficam para a P13.

---

## Categorias e fontes na app nativa (P9e): o que fica (12/11/2026)

- **«Outros» sem proteção especial** (igual à web): pode renomear-se e apagar-se, mas a importação de extratos usa «Outros» mesmo fora da lista (`src/utils/importacao/confirmacaoImportacao.ts` ~320, 330), por isso apagá-lo não impede lançamentos com esse nome. E um rascunho de importação guardado com o nome antigo de uma categoria renomeada não acompanha o renomear (não verificado).
- **Decidido pelo advisor (12/11/2026): deixar como está, sem proteção e sem criar sozinho (igual à web); reabrir se o Gabriel pedir.**
- **Criar recusa `. # $ [ ] /` e apagar recusa o último só na nativa** (perguntas 16 e 54); a web continua a deixar criar «Casa/Jardim» e a apagar a última (as categorias padrão voltam sozinhas).
- **Um nome com esses caracteres criado na web** aparece na lista nativa, mas o ícone e a cor dele recusam-se («O nome tem . # $ [ ] ou barra; mude-o em Definições.»); renomear funciona e resolve.
- **Desfazer um renomear passa pelo ponto de desfazer da web** (`snapshotHistorico`), que reenvia pela caixa; o botão de desfazer ainda não está montado na nativa.
- **Letra grande:** a inicial dentro da `CategoriaBolha` (e as iniciais do `Avatar`) já não crescem com a letra (corrigido em 12/11/2026, `allowFontScaling={false}`). Os outros círculos com letra ficam para a P13.
- **Prova com toques** (Simulator.app não corre aqui): as linhas, o menu, os botões, a pergunta de apagar, o teclado e o arrasto das folhas.
- **Frases «1 ativa»:** a nativa concorda no singular; a web diz «1 ativas».

---

## Exportar a Caixa de saída na app nativa (P9d): o que fica (12/11/2026)

- **A fila por enviar não se exporta (pergunta 48):** só a quarentena e as cópias brutas. Se a app for apagada antes de enviar, esses registos perdem-se. Decisão do Gabriel (recomendação: exportar também).
- **Sem expo-sharing (pergunta 44, resolvida: já na lista aprovada):** a exportação da caixa é texto pelo `Share` do sistema; não há ficheiro. O `expo-sharing` instala-se na P9h (backup).
- **Só cópias, sem registos:** o ecrã continua a dizer «Tudo enviado» e mostra o botão «Exportar» (nada está à espera, é verdade, mas não explica o botão). Para a P13, talvez uma linha curta.
- **O texto leva valores e descrições dos registos**, por isso há pergunta antes de partilhar. Quem o recebe vê as despesas; o uid e o e-mail nunca saem (testado), mas a descrição que a pessoa escreveu pode conter o que ela quiser.
- **O botão não ocupa a largura toda** (fica encostado à esquerda, como os outros botões pequenos da caixa); decisão de desenho para a P13.
- **Por provar com toques** (Simulator.app não corre aqui): o botão, a pergunta e o envio para uma app real.
- **Sem limite de tamanho no texto exportado** (revisão da P9d): no Android um texto de cerca de 1 MB pode falhar no Binder e cair no toast «Não foi possível exportar.». Para a checklist do Android.
- **«Exportar não muda nada» vale para o utilizador, não para o disco em todos os casos:** `lerQuarentena` pode criar uma cópia bruta ao ler uma caixa ilegível (é a recuperação a trabalhar, mas é uma escrita).
- **O texto exportado deixa passar «token», `finapp_outbox_` ou `firebase:`** se estiverem no conteúdo que a pessoa escreveu (uma descrição, por exemplo). Por desenho: só se tiram o uid, o e-mail e as chaves do armazém. O e-mail sai em qualquer mistura de maiúsculas e minúsculas, e o uid e o e-mail também escritos com escapes `\uXXXX` dentro de um `bruto` (corrigido na revisão da P9d).

---

## Cores do aplicativo na app nativa (P9c): o que fica (12/11/2026)

- **A web rebentava com uma cor guardada que não é texto (pergunta 51): corrigida na web em 12/11/2026, só o caso do crash.** Agora um número, uma lista ou um objeto em `coresApp/{tema}/{token}` é ignorado e fica a cor de origem (uma linha em `useAplicarCoresPersonalizadas`, com teste). A web continua a não normalizar o texto da cor (ver a nota seguinte).
- **Texto sem `#` ou com espaços** («f97316», « #14B8A6 ») passa o `hexParaRgb` e a nativa lê-o normalizado; a web escreve-o tal e qual no CSS (inválido, a cor cai). Só acontece com um valor posto à mão.
- **`color-mix` no WebKit:** os valores do destaque de texto do claro (cada canal × 0,65, empates para cima) conferem com o Chrome (256 cinzentos e 20 000 cores, 0 diferenças), mas o WebKit do iPhone não se conseguiu testar nesta máquina (o Playwright instalado não arranca). Se o WebKit arredondar um empate de outra forma, a web e a nativa diferem num canal de um valor (não se vê).
- **Nota do revisor sobre o `Math.round` do `destaqueTexto`:** o empate exato (.5) só acontece em canais múltiplos de 10 ímpares (o canal × 0,65 acaba em .5). Se o WebKit arredondar esses empates para baixo, a diferença é de 1/255 num canal de texto, invisível. Por conferir no iPhone.
- **O botão primário, a aba ativa e o cartão terracota do Início não mudam com as cores** (igual à web: `--btn-bg`, `--aba-ativa-bg` e o degradê são fixos). Um destaque personalizado fica então visível no «+», nos links, nas barras e nos ícones, mas o cartão grande continua terracota (decisão de desenho da web, pergunta 46 vizinha).
- **Cor e ícone, e agora as cores do aplicativo, deixam ponto de desfazer** (pergunta 47, já aberta).
- **Por provar com toques** (Simulator.app não corre aqui): as linhas, as cores, o arrasto das folhas.
- **Para a P13:** com letra muito grande a folha «Editar cores» rola mas o selo do sino do cabeçalho fica sobre o sino (já existia nas Definições).

---

## Personalização na app nativa (P9b): o que fica (12/11/2026)

- **Desligar os quatro tipos de notificação não se guarda (pergunta 50):** a lista vazia desaparece do RTDB e volta a valer «as quatro». Igual na web; a nativa copia-a e deixou o caso nos testes de paridade (`notificacoesAtivas: []`). Decisão do Gabriel.
- **Número em destaque grava o mapa inteiro, como a web (pergunta 45):** dois aparelhos a escolher páginas diferentes ao mesmo tempo pisam-se. Aplicar a recomendação (gravar `kpiDestaque/{pagina}`) muda os dois lados.
- **O ícone do Veículo não se vê em nenhum ecrã nativo** além da folha dele (as listas do Veículo e as categorias do Início não têm bolha, e o menu Novo lançamento usa o carro fixo). A cor vê-se no menu. Decidir se se mostra a bolha nalguma lista é desenho, fica para a P13.
- **Nomes acessíveis lidos mal pelo VoiceOver (para a P13):** as cores dizem «Cor #ef4444» e os ícones dizem o id em inglês; iguais aos da web. Trocar por nomes de cor e de ícone em português.
- **Cor do botão flutuante (pergunta 46):** a folha diz que o botão veste a cor, mas ele é sempre preto ou creme; copiou-se o texto da web.
- **Cor e ícone deixam ponto de desfazer, o resto não (pergunta 47):** os serviços da web já o faziam; a nativa não os mudou.
- **Valores de `notificacoesAtivas` que não são lista** (corrompidos) leem-se na nativa como «as quatro»; o sino lê o valor cru. Não se viu acontecer.
- **Por provar com toques** (Simulator.app não corre aqui): as cores, os ícones, as pílulas, os interruptores e o arrasto das folhas.
- **Letra muito grande (`accessibility-extra-extra-extra-large`):** as folhas novas seguem o resto das Definições (partem nomes, a folha do Veículo e a das notificações rolam); a página inteira continua por rever na P13.

---

## Definições gerais na app nativa (P9a): o que fica (12/11/2026)

- **As preferências não deixam ponto de desfazer, como na web.** O `atualizarConfig` não chama `snapshotHistorico`, e a nativa não o acrescenta (a P9a previa «um ponto por mudança», o que exigiria mudar o serviço partilhado). Recomendação: manter assim (desfazer um interruptor misturado com o desfazer de lançamentos surpreenderia). Efeito já existente na web e na nativa: o estado guardado para um desfazer inclui as preferências do momento; quando se montarem os botões de Desfazer (pergunta 10), desfazer um lançamento antigo pode reverter também um interruptor mexido depois, porque o desfazer devolve o estado todo. Decisão do Gabriel.
- **A web não usa `utils/dados/montarDefinicoes.ts`** (`Definicoes.tsx` mantém as suas cópias de `MOEDAS`, `DIAS_SEMANA_NOMES` e `OPCOES_TEMA`); passar a web a usá-lo é um passo à parte (menos código repetido).
- **Tipo de veículo com o módulo desligado:** a web esconde-o, a nativa mostra-o desligado (a folha não muda de altura). Alinhar a web ao contrário seria mudar a web; a nativa pode passar a esconder se se provar que a folha nativa aguenta a mudança de altura.
- **Letra muito grande nas Definições** (para a P13): o título «Definições» parte-se a meio da palavra, o sino do cabeçalho fica coberto e as linhas ocupam duas linhas. A folha do Veículo já rola nesse caso (corrigido na P9a).
- **O redesenho ao vivo do Modo discreto** (defeito conhecido das Fixas do Veículo, P8d) não foi revisto: na P9a viu-se bem no Início e no Resumo do Veículo ao ligar e desligar com o ecrã aberto. Para a P13.
- **Por provar com toques** (Simulator.app não corre aqui): os interruptores, os seletores e o arrasto da folha do Veículo.
- **Nome enganador (para a P13, não se refatorou):** `movel/ecras/definicoes/useAlteracao.ts` importa `dizer` e `uidAtual` de `registo/acoesVeiculo`, que servem todo o registo nativo e não só o Veículo. Mover para um módulo neutro (por exemplo `registo/sessaoEAvisos.ts`) é refactor.
- **Valor longo na linha de Definições** (corrigido na revisão da P9a): `LinhaDefinicao` cortava o valor («Híbrido») com letra grande por causa de `numberOfLines={1}`; agora o valor parte-se em duas linhas.

---

## TVDE na app nativa: receita nas finanças (P8f): o que fica (12/11/2026)

- **BLOQUEIO para montar o botão Desfazer na nativa, ao lado do das faturas: um ponto de desfazer cujo patch toque `tvde/lancamentos` ainda vai pela caixa.** O `restaurarEstado` (`historicoService.ts`, ~111) manda esse patch por `gravarPatch`: enviado tarde, apaga a marca de um lançamento novo, e um Refazer tardio relança a semana (receita duplicada). O critério é o patch tocar `tvde/lancamentos`, NÃO tocar `receitas` (tratar `receitas` como escrita direta obrigaria rede em qualquer desfazer de receita, sem necessidade). Remédio: tratar esse ramo como já se trata `cfg/faturasPagas` (pedir rede e escrever direto). Hoje não há botão de Desfazer na nativa (pergunta 10).
- **A web lança receita 0 ou negativa e uma conta que já não existe (pergunta 41, recomendação: alinhar).** A nativa recusa; a web não usa `receitaParaLancar`. Recomendação ao Gabriel: sim, alinhar.
- **A web não avisa na folha que a receita registada não muda (pergunta 38).** A nativa já avisa.
- **O desfazer pede a configuração carregada**, como o registar (`receitaDireta` usa `lerComConfiguracao` também no desfazer, que só precisa do TVDE): se a `cfg` falhar a sincronizar com o TVDE carregado, o desfazer recusa sem necessidade. Raro; decisão do Gabriel (pedir só o TVDE no desfazer).
- **Entre dois aparelhos o limite é o da cópia do ouvinte:** a conferência da semana ou da marca usa a cópia local do que o servidor mandou, por isso uma cópia atrasada ainda passa; sem uma transação no servidor não há defesa completa (a mesma ressalva de pagar faturas).
- **Por provar com toques** (Simulator.app não corre aqui): o menu, os alertas e os botões reais.

---

## Revisão da P8e: dois pontos anotados (12/11/2026)

- **Horas e % frota: o que a nativa recusa e a web lê.** Na folha da semana a nativa recusa «7h30», «6%» e «7:30» (só aceita um número escrito normalmente, com vírgula ou ponto); a web lê 7 e 6 e deita fora o resto, o que muda o dinheiro em silêncio. Já é a pergunta 39; aqui fica o exemplo concreto para quando o Gabriel responder.
- **O bundle de produção contém 1 vez o texto «Vitrine dos componentes».** É o rótulo da linha de `EcraDefinicoes` que abre a vitrine (a linha só aparece em desenvolvimento, e a rota e a pasta `dev/vitrine/` ficam mesmo fora da produção). Já era assim; a prova «vitrine a 0» da produção tem de procurar um texto de DENTRO da vitrine («Campos e folhas»), não este rótulo.

---

## TVDE na app nativa, a gravar (P8e): o que fica (12/11/2026)

**Vindo da P8e (semanas, Seg. Social, despesas, conta destino e fonte):**

- **A web não usa `montarSemanaTvde.ts`.** `pages/Tvde.tsx` mantém as suas cópias (`FormSemana`, os formulários dos Extras, `proximaSemanaFalta` inline); a prova de paridade (`casosTvdeEscrita`) garante que dão o mesmo pacote nas entradas válidas e marca o resto (`naWeb`, `semMensagemNaWeb`). Passar a web a usá-lo é um passo à parte.
- **A web é menos estrita (pergunta 39, recomendação: alinhar):** «12abc» nas horas, viagens ou % frota grava 12; «1e2» grava 100; «7,5» viagens grava 7; horas negativas, % acima de 100 e textos enormes gravam-se; a % frota vazia grava 0 % e o dinheiro da semana muda em silêncio (a receita a mais); a descrição de uma despesa do TVDE só com espaços grava-se tal e qual e uma com espaços nas pontas não é aparada. A nativa recusa tudo isto. Uma semana gravada pela web com um destes valores abre na nativa com o número que lá está (por exemplo 100 horas) e guarda-se sem problema.
- **Perguntas já feitas que se aplicam:** 24 (registar a receita só com rede: é a P8f), 27 (horas com vírgula: a nativa já mostra «7,5» ao editar, a web «7.5»), 28 (conta destino apagada: a nativa já diz «Escolher conta…» no seletor), 38 (editar uma semana já registada nas finanças não muda a receita: a nativa NÃO avisa na folha) e 40 (escolher o número da semana: o «+» abre sempre a seguir à última registada).
- **Janela aceite no «Apagar semana»:** a recusa «Desfaça o lançamento antes de apagar a semana.» lê `lancamentos[n]` da store NESSE instante. Sem rede, se outro aparelho registar a receita dessa semana depois de ela ter sido apagada aqui (e antes de o pacote seguir), sobra a receita nas finanças e a marca de «lançada» sem semana. (Resolvido na P8f: registar a receita exige rede e a conta sincronizada.)
- **Duas cópias da mesma semana em dois aparelhos sem rede:** ganha a última a chegar ao servidor. Registar uma semana que já existe (outro aparelho a registou entretanto) recusa na nativa; editar uma que já não existe também (não a ressuscita).
- **Recomendação de dados (para o Gabriel, não feito):** uma semana antiga sem `recP` (as gravadas antes de existir o campo) leva a SUGESTÃO das cargas do veículo quando é aberta para editar e se guarda. Se a pessoa não olhar para o campo, a recarga própria passa a contar na semana. A web faz o mesmo hoje; a alternativa é só sugerir em semanas novas.
- **Recomendação de dados (para o Gabriel, não feito):** o `teste` de uma semana não se muda em nenhuma das duas apps (a web também não tem controlo). Uma semana criada de teste por engano só se corrige pela base de dados.
- **Por escrever:** a ligação TVDE Pro para FinApp. Registar e desfazer a receita da semana são da P8f (feita; ver acima).
- **Mudanças em componentes comuns:** `Seletor` ganhou `semEscolha` (o que o gatilho diz sem escolha, sem acrescentar uma opção que limpe); `useGravacaoDaFolha` e `CampoTexto` passaram de `ecras/veiculo/` para `componentes/`; `registo/acoesVeiculo.ts` exporta `dizer` e `uidAtual`.
- **Por provar com toques** (Simulator.app não corre aqui): o «+», o menu das linhas, os seletores, os botões, os alertas de apagar, o teclado e o arrasto das folhas.

---

## Revisão da P8d: risco raro anotado, não corrigido (12/11/2026)

- **Fixa fantasma por escrita tardia.** Uma edição ou um «encerrar» de fixa guardados sem rede e enviados depois de a fixa ter sido apagada noutro aparelho criam uma fixa só com `fim` (ou só com os campos editados), porque as duas operações gravam campo a campo. A leitura (`observarVeiculo`) não valida o valor nem a descrição: uma fixa assim aparece na lista e conta com valor em falta. Sugestão (decisão do Gabriel ou do advisor, mais tarde): validar na leitura e ignorar uma fixa sem `valor` inteiro e sem `descricao`. Não se mudou nada.
- **Feito na revisão:** a recusa «Esta fixa já terminou antes de hoje.» passa a vir ANTES da pergunta «Apagar X?»; as asserções do débito automático provam que o selo «Pago» está na linha certa; `useGravacaoDaFolha` e `CampoTexto` subiram para `movel/componentes/` (a `FolhaRenomear` deixou de depender de um ecrã).

---

## Fixas e locais do Veículo na app nativa, a gravar (P8d): o que fica (12/11/2026)

**Vindo da P8d (criar, editar e encerrar fixas; criar, apagar e renomear locais):**

- **A web não usa `montarFixaVeiculo.ts`.** `pages/Veiculo.tsx` mantém as suas cópias de `salvarFixa` e `encerrarFixa`; a prova de paridade (`casosVeiculoFixasLocais`) garante que dão a mesma conta (nas fixas editadas e encerradas, o mesmo estado final).
- **Defeitos na web (perguntas 33 a 36, 37 nova):** criar e apagar locais sem rede (35), editar e encerrar uma fixa a reescrever a fixa inteira (36), a fixa nova sem mês de início (34), o espelho duplicado ao marcar paga em dois aparelhos (33). Nova, pergunta 37: «Apagar» uma fixa que já terminou antes de hoje volta a estendê-la até hoje e ressuscita meses «a pagar» no passado; a nativa já recusa.
- **Recomendação de dados (para o Gabriel, não feito):** se houver uma fixa que já terminou no passado, evitar «Apagar» na web até a pergunta 37 ser decidida.
- **A lista de locais, com rede garantida à entrada, ainda passa pela caixa ao gravar** (é o `adicionarItemLista` da web, sem mudanças): se a ligação cair no instante seguinte, o pacote fica na fila e é enviado depois, como toda a `cfg` (a última gravação ganha). Fechar isto pediria um serviço novo que escrevesse direto; fica por decidir.
- **Desfazer um renomear de local** passa pela caixa (só as folhas que mudaram) sem pedir rede; não há botão de desfazer montado nas duas apps.
- **Abastecimentos partido, `CampoValorDestaque` e modo discreto ao vivo (P13b):** o título «Abastecimentos» partido e o corte das linhas ficaram resolvidos na P13b (teto de escala e coluna com letra grande). O modo discreto ao vivo nas Fixas NÃO se reproduziu: pelo código as Fixas redesenham sempre (`ConteudoVeiculo` subscreve a `cfg` inteira e recalcula sem memo); a causa da P8d era de layout e ficou resolvida na P13a. Há um teste ao vivo em `EcraVeiculo.test.tsx`. **Continua por ver no iPhone:** o número grande do `CampoValorDestaque` («25,0», «0») por cima do campo seguinte nas folhas do Veículo (as folhas não se viram no simulador).
- **Por escrever:** o «mover para despesas» na lista de Abastecimentos (pergunta 30). A escrita do TVDE é a P8e (ver acima). `vazioParaLeitura` e `EcraEmBreve` continuam sem uso (pergunta 31).
- **Por provar com toques** (Simulator.app não corre aqui): os «+», as pílulas, o menu das linhas, os botões, os alertas de apagar, o teclado e o arrasto das folhas.

---

## Veículo na app nativa, a gravar (P8c): o que fica (12/11/2026)

**Vindo da P8c (editar, apagar, km e fixas pagas):**

- **A web não usa `montarEdicaoVeiculo.ts`.** `pages/Veiculo.tsx` mantém as suas cópias de `salvarCarga`, `salvarDespesa` e `salvarKm`; a prova de paridade (`casosVeiculoEscrita`) garante que dão o mesmo pacote nos casos de lá. Passar a web a usá-lo é um passo à parte (menos código repetido).
- **Defeito na web (pergunta 29, recomendação: corrigir):** editar a despesa criada ao marcar uma fixa como paga corta a ligação à fixa (`origem`, `fixaId`, `fixaMes`): passa a contar duas vezes nos totais e desmarcar já não a tira. A nativa mantém a ligação.
- **Na web os km aceitam «12abc» e «1e2» (pergunta 32, recomendação: corrigir).** A web também deixa trocar a dimensão de um abastecimento num híbrido (só serve para o esvaziar) e, num veículo que não é híbrido, edita pelo tipo do veículo e não pelo do registo: um elétrico num veículo de combustão pede litros e não deixa guardar. A nativa edita pela dimensão do registo.
- **Recomendação de dados (para o Gabriel, não feito):** marcar uma fixa como paga duas vezes (dois aparelhos sem rede) cria dois espelhos, que contam duas vezes no Início. Hoje nada o impede; seria uma guarda no `alternarPagoFixaVeiculo` («já existe um espelho desta fixa neste mês: só põe a marca»). Muda o pacote em casos raros e mexe no serviço partilhado com a web, por isso fica por decidir.
- **Desmarcar sem rede** não apanha um espelho que outro aparelho ainda não enviou (limite aceite e documentado); quando chega à lista, desmarcar outra vez apanha-o.
- **`vazioParaLeitura` ficou sem uso** (as frases da web voltaram aos vazios do Resumo e das Despesas). Apagar a função e os testes dela (`textosVeiculo.test.ts`, `casosVeiculo.test.ts`, o campo `vazioNativa` de `casosVeiculo.ts`) precisa de aprovação.
- **Por escrever (P8d):** criar, editar e encerrar fixas, os locais de abastecimento (criar, renomear, apagar) e o «mover para despesas» na lista de Abastecimentos (pergunta 30).
- **Por provar com toques** (Simulator.app não corre aqui): o menu das linhas, os alertas de apagar, o arrasto das folhas, o teclado e o selo das fixas com o dedo.

---

## TVDE na app nativa, só leitura: o que fica (12/11/2026)

**Vindo da P8b (ecrã TVDE, só leitura):**

- **A web não usa `textosTvde.ts`.** `pages/Tvde.tsx` mantém as suas cópias (`eur`, o destaque, os quadros, as linhas, as tabelas e os Extras). Passar a web a usá-lo é um passo à parte (menos código repetido); a prova de paridade (`casosTvde`) garante que os dois dão o mesmo enquanto não se faz.
- **Defeito na web (recomendação: corrigir):** na aba Extras, com uma conta destino guardada que já não existe na lista (apagada em Definições), o seletor mostra a PRIMEIRA conta da lista, como se fosse a escolhida, e a receita da semana iria para a conta que está de facto guardada (a apagada). A nativa diz «—». Proposta: a web mostrar a opção «Escolher conta…» também nesse caso (`value` vazio quando a conta não está nas opções). Muda a web; é do Gabriel.
- **Perguntas já feitas:** 26 (modo discreto também na web) e 27 (horas com vírgula).
- **Notas dos Extras** com frases de escrita («Registar no mês em que o valor saiu da conta…») que na leitura soam a instrução; ficam por paridade até à escrita do TVDE.
- **Valor da linha de semana** neutro (na web é verde): `ItemComMenu` não tem cor do valor; se o Gabriel quiser, acrescenta-se (muda um componente comum).
- **Letra muito grande:** o `useLetraGrande` (escala ≥ 1,5) foi aplicado ao `KpiCard`, ao `ItemComMenu` e às linhas do TVDE. Outras listas da nativa com nome e valor lado a lado fora destes componentes não foram revistas com `accessibility-extra-extra-large` (o cabeçalho «Novembro 20…» também fica cortado nesse tamanho): fica para a P13 (polimento).
- **Por escrever:** nada do TVDE (a receita nas finanças é da P8f, feita). `EcraEmBreve` já não é usado por nenhuma rota.
- **Por provar com toques:** rolar a fila de abas e o «Ver mais» com o dedo.

---

## Veículo na app nativa, só leitura: o que fica (12/11/2026)

**Vindo da P8a (ecrã Veículo, só leitura):**

- **A web não usa `textosVeiculo.ts`.** `pages/Veiculo.tsx` mantém as suas cópias de `rotuloQuantidade`, `nomeDespesa`, `detalheDespesa`, a linha do abastecimento, os km do mês, o total visível e as frases dos vazios. Passar a web a usá-lo é um passo à parte (menos código repetido); a prova de paridade (`casosVeiculo`) garante que os dois dão o mesmo enquanto não se faz.
- **Ordem de registos do mesmo dia.** O comparador da web (`a.data < b.data ? 1 : -1`) devolve -1 também quando as datas são iguais, por isso a web mostra dois registos do mesmo dia pela ordem INVERSA da entrada, e não pela ordem em que foram gravados. Medido: V8 e JavaScriptCore (`jsc`) dão a mesma ordem em 400 listas aleatórias (0 divergências); o Hermes não foi testado. A nativa reproduz essa ordem de forma explícita (`porDataDesc` desempata por `b.i - a.i`, com teste contra o `sort` da web); a web NÃO mudou. A pergunta 25 ao Gabriel mantém-se: se ele quiser a ordem em que foram gravados, muda-se a web e a nativa de uma vez (`a.data < b.data ? 1 : a.data > b.data ? -1 : 0`).
- **A nota «mude em Definições › Veículo»** (RESOLVIDO na P9a): a definição já existe na nativa (Definições › Geral › Veículo).
- **Frases dos vazios.** A nativa tirou «Use as abas acima para registar…» (Resumo) e «registe com o botão acima» (Despesas), que na leitura só confundem (`vazioParaLeitura`; a web não mudou). «Toque em + para registar.» (Abastecimentos) e «mude em Definições › Veículo» mantêm-se (a segunda é verdade desde a P9a). Quando a nativa ganhar a escrita do Veículo, repor ou refazer as duas frases.
- **O selo Pago ou A pagar** repete o desenho que `EcraDespesas` tem dentro do ficheiro (agora com ícone em vez de «✓» e «◷»); unificar os dois é um passo à parte.
- **Por escrever (escrita do Veículo):** o «+» de cada aba, editar e apagar, marcar a fixa como paga, criar e renomear locais, km. O «mover para despesas» continua só no extrato.
- **Por provar com toques:** rolar a fila de abas, as setas da semana e o «Ver em Veículo» do extrato com o dedo.

---

## Copiloto local na app nativa: o que fica (12/11/2026)

**Vindo da P7e (Copiloto local, sem rede e sem IA):**

- **A web não usa `respostaLocal`, `partirNegrito` nem `SUGESTOES_COPILOTO`.** O `CopilotoCard` monta o contexto e a cascata dentro do componente e tem a sua própria lista de sugestões. Passar a web a usá-los é um passo à parte (menos código repetido); os testes de paridade (`CopilotoParidade.test.tsx`) já provam que dão o mesmo.
- **A IA é a P7f, à espera do Gabriel** (endereço completo da função da Vercel, que não verifica a origem do pedido). Até lá, uma pergunta que a camada local não sabe recebe a frase padrão («Ainda não sei responder a isso...»), sem rede.
- **Modo discreto:** as respostas mostram os valores inteiros (foram pedidas), como o campo que se escreve nas folhas de editar. Se o Gabriel preferir bolinhas nas respostas, é decisão dele (as respostas são texto montado pela lógica partilhada, esconder valores pedia outra camada).
- **A conversa não se guarda** (decisão do advisor): vive no estado do Início, sobrevive a fechar a folha e morre ao sair da conta ou da app; no máximo 30 trocas. Nunca vai para disco, `erros_app`, toast ou rede.
- **Separar para um fundo** (ação do plano): confirma com a folha aberta («Separar X para Y?», sem vermelho) e grava pela contribuição da P7d (só com rede, um pedido de cada vez). Os erros e o aviso de sucesso aparecem DENTRO da folha (o toast fica por baixo de uma folha aberta). No modo discreto o aviso não diz o valor, como o de contribuir.
- **`erroSemPergunta` troca só a pergunta EXATA** (risco baixo, anotado na revisão): o erro que vai para `erros_app` leva `[pergunta]` no lugar do texto escrito, mas se a mensagem ou a pilha de um erro trouxer a pergunta mudada (aparada, em minúsculas, cortada aos 200 caracteres), esse pedaço não é trocado. As mensagens que a lógica local lança são fixas e não repetem a pergunta, por isso hoje não acontece; se um dia a lógica passar a citar o que a pessoa escreveu, trocar também as variantes ou deixar de enviar a mensagem.
- **Pequena diferença de desenho para a web:** a web mostra a pergunta no campo e a resposta numa só caixa que muda; a nativa guarda as 30 últimas trocas, a mais recente em cima.
- **Por provar com toques** (Simulator.app não corre aqui): escrever no campo, o teclado a fechar, tocar nas pílulas e no botão «Separar» e o alerta de confirmação. A prova no simulador chamou as funções do ecrã por uma ponte temporária (o alerta foi aceite pela ponte). Provado em claro, escuro e com letra grande (que obrigou a deixar o campo e o botão quebrarem de linha e as pílulas crescerem). iPhone: não instalado (limite de 3 apps).

---

## Fundos na app nativa, a gravar: o que fica (12/11/2026)

**Vindo da P7d (registar, apagar e contribuir):**

- **PERGUNTA 17 (do Gabriel, por decidir): o nome do fundo e os espaços das pontas.** A nativa grava o nome SEM os espaços das pontas (« Reserva » fica «Reserva»); a web grava-o como foi escrito (`salvarFundo` só testa `nome.trim()` vazio). É a única diferença de dados entre as duas apps, marcada no caso `diferencaWeb` de `testes/casosFundosEscrita.ts`. Recomendação: a web passar a usar `montarFundo` (ou só o `trim`), porque um nome com espaços à volta só atrapalha a lista; não foi feito (muda a web).
- **PERGUNTA 18 (do Gabriel, por decidir): contribuir ressuscita um fundo apagado noutro aparelho.** `contribuirFundo` soma em `fundos/{id}/atual`; se o fundo foi apagado noutro aparelho depois de a lista ser lida, a soma cria um fundo só com `atual` e sem nome (também na web). A nativa confirma que o fundo existe depois de ter rede e antes de somar, o que deixa só a janela da transação. Recomendação: a transação passar a correr sobre o fundo inteiro (`fundos/{id}`) e abortar se ele for `null`; muda `fundosService.ts` (e a web), por isso não foi feito.
- **A web não usa `montarFundo`.** `utils/planeamento/montarFundo.ts` copia a validação que `Planejamento.tsx` faz dentro de `salvarFundo` e `submeterContribuicao` (e é mais estrita: fração, NaN e data que não existe). Passar a web a usá-la é um passo à parte.
- **Contribuir só com rede, para sempre (e a fila vazia).** Soma sobre o valor do servidor: reenviar uma soma guardada somaria duas vezes. Sem ligação recusa («Sem ligação. Esta ação precisa de rede.»); com QUALQUER registo por enviar (não só do fundo) recusa com «Ainda há registos por enviar...». `contribuirFundo` volta a chamar `exigirRede` depois do da nativa; o segundo é imediato.
- **Um só pedido de contribuição de cada vez, em todos os fundos,** também enquanto o servidor não responde (15 s): os «Contribuir» ficam desligados até chegar a resposta. Se o servidor nunca responder, ficam desligados até a app ser fechada e aberta.
- **Desfazer:** sem botão nas duas apps. O ponto de desfazer tira-se depois da rede e antes da soma; desfazer repõe o valor antigo e perde uma contribuição feita entretanto noutro aparelho (limite aceite).
- **Modo discreto:** o aviso da contribuição não diz o valor («Contribuição registada em {nome}»); a web mostra-o. O campo da folha mostra sempre o que se escreve.
- **Prazo:** o seletor oferece Hoje, Ontem e o calendário (o `SeletorData` não mudou), por isso um prazo no passado é possível; a web (campo de data) também o aceita. Fundo com prazo passado mostra «Em falta» sem projeção.
- **Sem editar o fundo nem retirar dinheiro** (a web também não tem): se o Gabriel quiser, é trabalho novo nas duas apps.
- **Por provar com toques** (Simulator.app não corre aqui): os toques nos botões, o teclado, o alerta de apagar, o seletor de prazo e o arrasto das folhas. A prova no simulador chamou as funções do ecrã por uma ponte. iPhone: não instalado (conta gratuita, no máximo 3 apps).

---

## Orçamento na app nativa, a gravar: o que fica (12/11/2026)

**Vindo da P7c (tetos por categoria e total mensal):**

- **O guarda `PROIBIDOS` mudou a web, só nos casos que já falhavam.** `definirOrcamento`, `definirIconeCategoria` e `definirCorCategoria` recusam agora, antes de gravar, um nome de categoria com `. # $ [ ] /` («O nome tem . # $ [ ] ou barra; mude-o em Definições.»). Antes, a barra estragava o teto de outra categoria sem aviso e os outros eram recusados pelo Firebase com uma frase genérica. Se já existir uma categoria assim na conta, o teto, o ícone e a cor dela deixam de se poder mudar até se renomear (Definições, Categorias).
- **PERGUNTA 16 (do Gabriel, continua por decidir):** recusar os mesmos caracteres ao CRIAR categorias, fontes e locais (`adicionarItemLista` e `FolhaCategorias` só verificam vazio e repetido; só o renomear recusa). Recomendação: sim, com a mesma frase, porque o nome vira parte do caminho no banco; não foi feito (muda o comportamento de uma ação que hoje funciona).
- **A web não usa `montarOrcamento`.** `utils/planeamento/montarOrcamento.ts` copia a validação que `OrcamentoCard` e `FolhaOrcamentoTotal` fazem dentro dos componentes (e é mais estrita: fração e NaN, teto ou categoria que já não existem). Passar a web a usá-la é um passo à parte.
- **Apagar teto: a nativa pergunta, a web não.** Decisão do advisor (um toque ao lado de «Guardar alterações» não deve apagar sozinho). Se o Gabriel quiser a mesma coisa nos dois lados, é a web que ganha a pergunta (muda comportamento).
- **Modo discreto nas folhas:** o valor que se escreve mostra-se; os euros que só se leem (gastos que contam, tetos repartidos, soma, restante) escondem-se. A web não esconde nada nestas folhas.
- **Dois testes antigos substituídos:** em `EcraPlaneamento.test.tsx`, «sem nenhum botão» e «o KPI Definir não tem toque» (da P7b, que ainda era só leitura) deram lugar a três testes do «+», da linha e do KPI a abrir a folha certa.
- **Limite aceite da `cfg`:** a última gravação ganha; um valor guardado sem rede e enviado depois de outro aparelho ter mudado o mesmo teto pisa-o.
- **Por provar com toques** (Simulator.app não corre aqui): os toques nos botões, a folha com o teclado, o alerta de apagar e o arrasto da folha. iPhone: não instalado (conta gratuita, no máximo 3 apps).

---

## Planeamento na app nativa: o que fica (12/11/2026)

**Vindo da P7b (Orçamento e Metas só leitura):**

- **A web não usa `textosPlaneamento`.** `utils/planeamento/textosPlaneamento.ts` copia o que `pages/Planejamento.tsx`, `components/OrcamentoCard.tsx` e `components/ResumoAnual.tsx` fazem dentro do JSX (resumo do orçamento e valor por dia, o aviso do total, o selo e a barra de cada categoria, o selo da meta, a projeção dos fundos, as células e o rodapé do resumo, o título dos fundos). A web mantém as suas cópias; passar a usar estas é um passo à parte (menos código repetido). Os casos de `testes/casosPlaneamento.ts` provam que os dois dão o mesmo.
- **Modo discreto: diferença para a web (decisão do advisor, mais privada).** A web desfoca só as linhas do orçamento (gasto / teto), as células do resumo e o rodapé; os KPIs, o cartão da meta, os fundos, o aviso do total e a projeção ficam nítidos. A nativa mostra `••••` (e o leitor de ecrã diz «valor oculto») em todos os euros, e deixa à vista as percentagens, as barras, os selos e as datas. Se o Gabriel preferir a paridade exata, é preciso desfocar menos na nativa (`SecaoMetas.tsx`, `SecaoOrcamento.tsx` e `semEuros` nos KPIs) ou desfocar mais na web.
- **Detalhes dos KPIs no modo discreto:** o detalhe de um KPI em euros («30 dias no mês», «planeado por mês», «passou do plano») esconde-se com o valor, como nas outras páginas da nativa. Um KPI sem euros (percentagem, «—», «Definir») mostra-se inteiro.
- **«Em falta» sem negrito:** na web o valor de «Em falta: X» e o do rodapé do resumo vão a negrito; na nativa o «Em falta» é uma linha só, na cor suave. Só estética.
- **Meses futuros no resumo:** a aba Metas nunca os mostra (a janela termina no mês de hoje); só o Início da web, com a janela ancorada no mês do seletor. O componente da nativa já aceita `ate` e está provado nos testes.
- **Tetos e total ligados na P7c e fundos na P7d** (registar, contribuir e apagar). `contribuirFundo` fica fora da fila (pede rede, `runTransaction`).
- **Por provar com toques** (Simulator.app não corre aqui): rolagem pelo gesto e letra grande do sistema. iPhone: não instalado (conta gratuita, no máximo 3 apps).

---

## Análise na app nativa: o que fica (12/11/2026)

**Vindo da P7a (Análise só leitura):**

- **A web não usa `textosAnalise`.** `utils/analise/textosAnalise.ts` copia o que `pages/Analise.tsx` e `components/analise/Graficos.tsx` fazem dentro do JSX (`rotuloPct`, `diaCurto`, o texto do chip, a frase da taxa, os resumos dos gráficos, os rótulos do eixo, as alturas das barras). A web mantém as suas cópias; passar a usar estas é um passo à parte (menos código repetido). Os casos de `testes/casosAnalise.ts` provam que os dois dão o mesmo.
- **Modo discreto: diferença para a web.** A web desfoca os valores e também o conjunto das barras de «Gasto por semana»; a nativa mostra `••••` nos euros e o leitor de ecrã diz «valor oculto» (também nos resumos dos gráficos e nos chips em euros). As formas ficam sempre à vista, barras de «Gasto por semana» incluídas (decisão do advisor: só mostram proporções, e os euros estão escondidos). Só falta decidir com o Gabriel a taxa de poupança: o anel e a percentagem continuam à vista; se ele preferir escondê-los, é uma troca pequena em `EcraAnalise.tsx`.
- **Despesas na cor de destaque, não azul:** na web o `--blu` é a terracota; a nativa usa `tema.destaque` e receitas a verde. Não foi criado nenhum token.
- **Dois contratos herdados da web, ao ver o ecrã:** «Média dos 1 mês: N%» (o plural só muda no «mês» e o «1» fica) quando há um só mês; e uma semana sem gasto desenha-se com um mínimo de 4 pontos, como na web.
- **Análise de um mês futuro com 12 meses** mostra zeros (as fixas só contam até hoje), igual à web.
- **Por provar com toques** (Simulator.app não corre aqui): tocar no seletor de período, rolar pelo gesto, letra grande do sistema. iPhone: não instalado (conta gratuita, no máximo 3 apps).

---

## Pagamentos de fatura, estado do envio e desfazer na app nativa: o que fica (12/11/2026)

**Vindo da P6d (importar pagamentos de fatura, encadeamento, «Desfazer importação»):**

- **DECIDIR (recomendação: sim): passar a web ao encadeamento.** A importação da web parte os pagamentos da MESMA fatura todos da lista que o ecrã vê: o segundo grava a lista só com ele (o primeiro desaparece da lista, mas o lançamento dele existe) e decide se quita sem o primeiro (dois pagamentos que juntos quitam deixam a fatura por pagar e a parcela em débito direto por marcar). `confirmarImportacao` ficou igual; os testes `it.fails` (`services/importacaoPagamentosDuplos.test.ts` e `services/importacaoPagamentos.test.ts`) falham no dia em que alguém o corrigir. A correção é a web usar `montarPacoteImportacao` com o contexto das faturas. Só com a permissão do Gabriel.
- **Valor da fatura na importação:** a web calcula o valor devido SEM o valor acertado à mão (`importacaoService.ts`, `calcularFaturaAutomatica`), enquanto em Cartões a fatura conta com ele (`calcularFatura`). A nativa copia a web (devido automático e constante). Se uma fatura tem valor acertado à mão, «quita?» e a proporção da prestação na importação usam o automático. Decisão do Gabriel se quer o mesmo critério nos dois sítios.
- **Frescura (limite herdado da P5d):** a conferência das faturas antes de importar lê as stores (a cópia do ouvinte), não o servidor; com dois aparelhos a pagar a mesma fatura em segundos, pode passar. Mesma defesa possível (`runTransaction` no nó da lista) e mesmo preço.
- **Reabrir um rascunho com pagamentos:** «importado» se os ids estão nas stores, mas as stores guardam-se no telemóvel (MMKV) e podem ter uma cópia otimista que o servidor nunca recebeu. A frase manda conferir em Cartões; não há como saber sem o servidor.
- **«Importar» desligado com a importação recusada:** repetir daqui só juntava outra cópia à quarentena; tenta-se de novo pela Caixa de saída («Tentar de novo»). Se o Gabriel preferir poder repetir daqui, é tirar `bloqueada` do rodapé e a regra em `pedirImportacao`. Uma recusa que vem do servidor deixa a quarentena com a entrada até ser descartada: a faixa continua a dizer «recusada» mesmo que uma repetição tenha chegado.
- **Desfazer só na sessão:** o ponto de desfazer vive na memória; depois de fechar a app não há «Desfazer importação» (como na web). Não se montou o botão Desfazer geral (decisão do Gabriel, ver a P4c).
- **O ponto de desfazer de pagamentos não existe aqui:** com pagamentos diz-se onde se desfaz (Cartões). O BLOQUEIO do desfazer de faturas (P5d, abaixo) continua.
- **Ponto de desfazer sobrante numa recusa:** se o servidor recusa a escrita com pagamentos, `tirarSelo` repõe `snapshotTirado=false` mas o `snapshotHistorico()` já foi tirado: fica um passo de desfazer sem escrita (já acontecia no caminho sem pagamentos). Só afeta o Desfazer geral da pilha, que está retirado da nativa; sem efeito visível hoje.
- **Por provar com toques** (Simulator.app não corre aqui): botões, folhas, escuro. iPhone: não instalado (conta gratuita, no máximo 3 apps).

---

## Confirmar a importação na app nativa: o que fica (12/11/2026)

**Vindo da P6c (editar linhas, tratar duplicatas e confirmar; grava num só pacote pela caixa de saída):**

- **Defeito da web, por corrigir (fixa em dois meses):** a mesma despesa fixa apanhada em DOIS meses do mesmo extrato. `apagarExistentes` reescreve `despesasFixas/{id}` inteira duas vezes a partir da mesma cópia e o segundo mês volta a pôr o primeiro como pago. A nativa grava só a folha `pagoPorMes/{mês}` e acerta. Os testes da web estão `it.fails` (`services/importacaoFixasDuplas.test.ts` e `pages/importar/ImportacaoEscritaParidade.test.tsx`): falham quando alguém o corrigir, para tirar a marca. Correção sugerida: a web gravar só a folha do mês, como a nativa (é passar a web a usar `montarPacoteImportacao`, ver abaixo).
- **A web não usa a lógica nova.** `utils/importacao/confirmacaoImportacao.ts` (`incompletas`, `suspeitasDe`, `existentesAApagar`, `podeApagarExistente`, `montarPacoteImportacao`) repete o que `useImportacao.ts` e `importacaoService.ts` fazem; a web mantém as suas cópias (passar a usá-las é um passo à parte, e corrigiria o defeito acima). As partes puras de `constantes.ts` foram para `rotulos.ts`, que a web reexporta.
- **Recomendação (decisão do Gabriel): bloquear nas DUAS apps apagar um existente ligado.** Um registo com `origem` `parc`, `fat`, `fixa`, `recon` ou `reemb` liga-se a uma parcela, fatura ou despesa fixa; apagar o espelho pode deixar essa parcela, fatura ou fixa marcada como paga (visto no simulador: o espelho de uma fixa paga aparece como correspondência e a fixa fica paga). A web deixa apagar sem avisar; a nativa pede uma confirmação explícita na folha de duplicatas e não bloqueia (o CLAUDE.md proíbe tirar funções sem permissão). Quando a web usar as funções novas, bloquear nas duas.
- **Opções da folha da linha repetidas:** `movel/ecras/opcoesImportacao.ts` repete as 3 listas (categorias, fontes e cartões de crédito) que `useImportacao` calcula inline.
- **Um existente apanhado pelos dois lados** (uma transferência vale pelos dois sinais) conta uma vez na confirmação da nativa; a web diz «2 lançamentos existentes serão apagados» para o mesmo registo.
- **Rascunho selado com campos novos** (`idsDaConfirmacao`, `apagarDaConfirmacao`): opcionais, sem subir a `version`; a web nunca os preenche. O selo guarda também os registos a apagar (o advisor só pedia os ids): sem eles «Importar» depois de fechar a app não geraria o mesmo pacote.
- **Reabrir depois de uma recusa:** corrigido na P6d (`importacaoJaEnviada` distingue «recusada»).
- **Pagamentos de fatura e desfazer a importação:** feitos na P6d (ver acima). Continua sem a frase do menu Mais.
- **Filtro por estado** (pendência da P6a): feito.
- **Por provar com toques** (o Simulator.app não corre aqui): caixas, gestos das folhas, teclado, escuro. iPhone: não instalado (conta gratuita, no máximo 3 apps).
- **Folhas empilhadas:** a folha da linha com um seletor dentro são 2 níveis (o máximo); os alertas do iOS não contam como folhas.

---

## Ler PDF na app nativa, só leitura: o que fica (12/11/2026)

**Vindo da P6b (PDF numa WebView escondida com o pdf.js; não grava nada):**

- **PDF real de 13 páginas (só com o Gabriel):** nunca se usou um extrato real. Falta abrir um no iPhone, fora do git, e ver se a app não fecha. A memória medida no simulador (pico 355 a 370 MB de RSS, 192 a 211 MB de footprint com 57 páginas e fontes embutidas) é a do Mac; o iPhone tem um limite mais baixo.
- **Plano B (PDFKit, módulo Swift isolado e comentado):** sub-fase à parte, decidida pelo advisor, SÓ se o PDF real falhar no iPhone. Não se começou.
- **App não instalada no iPhone:** conta gratuita com as 3 apps; não se compilou para o aparelho (cada pasta `dd` custa cerca de 7 GB).
- **Por provar no simulador:** o tempo de 90 s e o «não arrancou» (só testados no hook, com relógio falso), o toque em «Cancelar», o seletor nativo e o aspeto em escuro.
- **`isEvalSupported: false` não faz nada no pdf.js 6** (a opção já não existe; não há `eval`). Fica no HTML por intenção; `useWasm: false` evita que o leitor tente ir buscar descodificadores de imagem que a CSP não deixa.
- **A leitura da página continua duplicada** (o ciclo página a página corre em JavaScript puro dentro da WebView e repete o de `extrairExtratoPdf`); só a escolha do banco está num sítio (`linhasDoPdf`). A web continua a ter a sua leitura.
- **Itens a mais** e **processo morto** dão a mesma frase («Este PDF é pesado demais para o telemóvel.»); se o Gabriel quiser frases diferentes, é uma linha em `textosImportacao.ts`.
- **Mais de 2000 linhas num PDF** (um extrato de 40 páginas com 60 movimentos cada) dá «O extrato tem linhas demais (máximo 2000).», como os CSV. Se extratos reais legítimos passarem disto, o limite sobe (é um número em `LIMITES_IMPORTACAO`).
- **Segurança da WebView, a rever com o PDF real:** a página não tem rede (CSP `default-src 'none'`) e só deixa carregar `about:blank`; um PDF é entrada não confiável, mas o pdf.js corre sem `eval` e sem fontes.
- **`EcraCartoesEscrita.test.tsx` falhou uma vez sob carga** (não se reproduziu: 3 corridas seguidas e uma com outro jest ao lado passaram). Causa provável: `waitFor` com 1 s de limite num computador carregado; `jest.setup-testes.js` passou o limite a 4 s. Se voltar a falhar, ver o log antes de mexer.
- **O limpar das `erros_app` da conta de TESTE** (feito no arranque): apagados 5 registos claramente da ponte de teste (um `Unable to open URL...` do Atalho temporário da P4g, um `JSON Parse error` e três `The file ... couldn't be opened` da ponte da P6a); ficaram 3 (um erro da web de 03/11, um `undefined is not a function` de 11/11 e o `Importação (ficheiro): Error` do defeito do `File.exists`), por dúvida. Os registos de teste da P6b também se apagaram.

---

## Importar extrato na app nativa, só leitura: o que fica (11/11/2026)

**Vindo da P6a (escolher/colar CSV ou TXT, analisar e ver as linhas; não grava nada):**

- **A web não usa a lógica nova.** `utils/importacao/analisarExtrato.ts` repete o `analisar` de `pages/importar/useImportacao.ts` (a web mantém a sua cópia) e `ficheiroImportacao.ts` faz em bytes o que o `FileReader` faz na web. Passar a web a usar `analisarExtrato` é um passo à parte (menos código repetido); a paridade está provada por `src/testes/casosImportacao.ts`. Diferenças de propósito a favor da nativa: limites (texto 2 MB, PDF 10 MB, 2000 linhas) que a web não tem (um extrato enorme trava o separador do browser), e a recusa de analisar enquanto a conta ainda carrega (a web analisa com a lista de lançamentos incompleta e as duplicatas passam em claro).
- **`TextDecoder` no Hermes:** não se contou com ele; `decodificarTexto` é escrito à mão e igual ao do Node em 20000 casos ao acaso de UTF-8 e 20000 de UTF-16 (inclui byte a mais e unidade alta solta no fim; corrigido na revisão da P6a: antes davam 2 U+FFFD em vez de 1). Na prova do simulador confirmou-se o que o Hermes tem (ver `docs/movel.md`). Se tiver, um dia pode simplificar-se.
- **Modo discreto na importação (decisão a favor da privacidade, só no iPhone):** a lista de linhas analisadas esconde os valores (`••••`) quando `cfg.modoDiscreto` está ligado, como o resto da app nativa; a web não mascara esta lista. Se o Gabriel preferir a paridade exata com a web, é uma linha em `EcraImportar.tsx`.
- **A BOM de UTF-8 não muda nenhum resultado:** o parser apara cada linha (`trim` tira U+FEFF), por isso não há extrato fictício que só seja lido se a BOM for removida; a remoção prova-se em `ficheiroImportacao.test.ts` e a BOM de UTF-16 (little e big endian) nos casos de paridade.
- **Dependência a reavaliar:** o `expo-file-system` 58 já traz um seletor de ficheiros (`File.pickFileAsync`). Ficou o `expo-document-picker` por estar no plano aprovado; tirá-lo poupava um módulo nativo. Decisão do Gabriel (ou do advisor), sem pressa: não muda o comportamento.
- **Sem filtro por estado (feito na P6c):** os quatro contadores («revisar», «duplicata», «novos», «prontos») só contam; na web também filtram a lista. Entra com a edição na P6c.
- **O extrato fica no telemóvel até ser limpo:** o rascunho (texto colado e até 2000 linhas) persiste no MMKV como os espelhos da conta, na pasta privada da app, e esvazia-se com «Limpar», ao sair da conta e ao trocar de conta. A cópia do ficheiro escolhido apaga-se da cache no fim de cada leitura. Nunca se regista o conteúdo (nem o nome do ficheiro) em `erros_app`.
- **Seletor nativo por provar com toques:** o Simulator.app não corre aqui, por isso a janela do iOS para escolher o ficheiro (e as pastas do iCloud) só se vê no iPhone. O que vem depois do seletor foi provado no simulador com um ficheiro posto por `simctl` e uma ponte temporária.

---

## Transferências e mover uma carga: o que ficou para depois (11/11/2026)

**Vindo da P5e da app nativa (transferências entre contas, mover uma carga para despesas e «Abrir em...»):**

- **Veículo (P8): FEITO na P8a** (o extrato tem «Ver em Veículo» na carga e na despesa do veículo). Ficava por fazer: acrescentar os dois botões (a web abre `/veiculo` nas abas Carregamentos e Despesas) e levar o «mover para despesas» para a lista de carregamentos.
- **Mover sem rede (limite aceite, igual à troca de lado):** um pacote guardado no telemóvel e enviado depois de a carga ter sido apagada noutro aparelho cria a despesa na mesma (um `update` do RTDB não tem condições). O dinheiro não se perde, só fica uma despesa a mais que se apaga à mão. O mesmo vale para uma edição de transferência enviada depois de a transferência ter sido apagada noutro aparelho: volta a criá-la.
- **A web continua com as suas cópias** da lógica (`salvarTransferencia` em `pages/Cartoes.tsx`, os dois passos de `moverParaDespesas` em `pages/Transacoes.tsx`). Passar a usar `montarTransferencia`, `montarMoverCarga` e `gravarMoverCarga` é um passo à parte (menos código repetido). Diferenças a favor da nativa, que a web ganharia ao passar a usá-las: valor, data e descrição validados com uma frase (a web só tem o HTML), erro de gravação registado em `erros_app` (a web tem `catch` sem registo e diz só «Não foi possível concluir. Tente de novo.»), e o mover como UM pacote com UM ponto de desfazer (a web faz dois passos: se o segundo falhar fica a despesa E a carga, e desfazer pede dois toques).
- **Recarga da frota movida para despesas passa a contar:** a despesa criada não leva a marca `frota`, por isso a fatura SOBE desse valor. É o que a web faz e a nativa copiou. O extrato nunca mostra as recargas da frota, por isso o ecrã nem oferece o caso (só se faria por código). Recomendação: manter; se o Gabriel quiser, a despesa podia levar uma nota «recarga da frota».
- **Apagar pela folha de edição:** a nativa fecha a folha e só depois pergunta «Apagar esta transferência?»; se a pessoa cancelar, a folha não volta e o que escreveu perde-se (a web pergunta primeiro e a folha fica). É o preço de nunca pôr um alerta por cima de uma folha. Se incomodar, a pergunta pode passar a ser uma segunda página da própria folha. O advisor aceitou-o: não se perdem dados (o registo continua na conta, só o texto por guardar se perde).
- **Transferência antiga com descrição acima de 120 letras:** `descricaoParaEditar` junta descrição, « — » e nota sem teto. A nativa só aplica o limite de 120 se o texto foi alterado em relação ao que a folha abriu (`descricaoDeAbertura`): guardar sem mexer aceita-o como está e preserva-o; mexer volta a exigir 120 no máximo. A web não valida isto e não mudou.
- **Folha da carga a abrir grande (estética):** o detalhe de uma carga no extrato abre a 94% mesmo antes de se escolher a categoria (o `SeletorCategoria` só aparece depois). Não se perde nada; fica para o polimento (P13).
- **Transferência antiga com descrição e nota:** ao guardar, a nota passa para dentro da descrição («Renda — Julho») e a chave `nota` deixa de existir no registo (a web faz o mesmo). A app Capacitor continua a ler as duas formas.

---

## Faturas, escrita: riscos e decisões que ficam (11/11/2026) — SÓ COM PERMISSÃO DO GABRIEL

**Vindo da P5d da app nativa (pagar, apagar pagamento, reabrir, valor manual e saldo):**

- **Frescura entre dois aparelhos:** antes de pagar, apagar um pagamento ou reabrir, a nativa pede rede e confere que a lista de pagamentos e o valor devido são os que a folha mostrava, mas lê-os das stores (a cópia do ouvinte do Firebase), não do servidor. Se o outro aparelho gravou há instantes e a cópia deste ainda não chegou, a conferência passa e a lista inteira que se grava pisa esse pagamento. É um risco pequeno (só com dois aparelhos a mexer na MESMA fatura em segundos), e a web tem-no muito maior (grava a lista que tem no ecrã, sem conferir). A defesa completa pede guardar cada pagamento no seu próprio caminho (`.../pagamentos/{id}`) e nunca reescrever a lista, mas isso muda o formato: a app Capacitor lê `Array.isArray(entrada.pagamentos)` e deixaria de ver os pagamentos. Só quando a Capacitor deixar de ser usada (P15) ou se se mantiver a leitura dos dois formatos. Decisão do Gabriel.
- **Mensagem do desfazer quando se montar o botão:** desfazer algo que toque em `cfg/faturasPagas` pede rede (até 5,5 s) e escreve direto, mas o `historicoStore` envolve o desfazer no `gravarComLimite` de 2 s. Sem rede, passados 2 s o aviso diria «Guardado no telemóvel. Será enviado quando houver rede.» (mentira: não entra na caixa) em vez de «Não foi possível desfazer.». Hoje não há botão de desfazer montado (P4c), por isso não aparece; quando se montar, o desfazer de pagamentos tem de saltar o limite de 2 s (ou o `historicoStore` tem de saber que a restauração pede rede) e o texto deve dizer «Sem ligação. Esta ação precisa de rede.». Está provado em `movel/sessao/historicoSemRede.test.ts` que sem rede nada entra na caixa; falta só o texto.
- **Pagar a fatura nunca vai para a caixa de saída:** sem rede a pessoa vê «Sem ligação. Esta ação precisa de rede.» e tem de repetir depois; é o preço de não correr o risco do pagamento duplicado ou da lista pisada. Se o Gabriel preferir o registo sem rede para pagar, só é seguro com o formato por pagamento (ponto acima).
- **«Sem resposta do servidor» em 15 s:** a escrita continua pendente no SDK (em memória, não no disco): se a app fechar nessa altura, perde-se. A frase manda conferir a fatura antes de pagar outra vez; não há como saber, sem rede, se chegou.
- **O saldo ajustado usa o «Calculado agora» do momento do toque** (a web usa o do momento em que a folha abriu). Se um lançamento novo chegar entre o abrir e o guardar, a nativa acerta com o que a folha mostra nesse instante.
- **BLOQUEIO para montar o botão Desfazer na nativa: o desfazer de faturas escreve a lista antiga sem a conferir** (`historicoService.ts`, ramo de `cfg/faturasPagas`). Se outro aparelho pagou a mesma fatura entretanto, desfazer grava a lista de antes e apaga esse pagamento. Só se pode montar o botão quando as duas condições estiverem cumpridas: (1) o desfazer de pagamentos não pode usar o limite de 2 s do `gravarComLimite` (ver o ponto acima); (2) tem de conferir a lista como o `direto` de `registarFaturas.ts` (rede primeiro, depois ler o servidor ou as stores e comparar a lista com a que o desfazer supõe, recusando se mudou).
- **Defesa barata futura, sem mudar o formato:** antes do `update` de pagar, apagar pagamento e reabrir, um `runTransaction` no nó `cfg/faturasPagas/{cartão}/{mês}` que só grava se a lista no servidor ainda for a que se viu. Não é atómico com os lançamentos (o `update` continua separado), mas reduz a janela a milissegundos e lê do servidor em vez da cópia do ouvinte. Pede OK porque acrescenta uma leitura ao servidor em cada pagamento.

---

## Parcelas, escrita: o que a web faz e a nativa copiou, para decidir (11/11/2026) — SÓ COM PERMISSÃO DO GABRIEL

**Vindo da P5c da app nativa (escrita das parcelas)**: a validação da edição, as condições do menu de cada parcela e as contas de «Valores por mês» estão agora em `src/utils/cartoes-e-parcelas/` (`montarEdicaoParcela.ts`, `acoesParcela.ts`, `quadroValoresParcela.ts`), com testes. A web NÃO as usa (tem as cópias dentro de `pages/Parcelas.tsx` e `FolhaValoresParcela.tsx`); `src/testes/casosParcelasEscrita.ts` prova, caso a caso, que dão o mesmo pacote. `espelhosDoMes` passou a viver em `acoesParcela.ts` (o serviço re-exporta-a). Pontos de integridade que a web tem hoje e que a nativa copiou de propósito; RECOMENDAÇÃO para decidir:

- **Soma dos meses acertados:** a web só avisa quando não bate com o total e deixa guardar (a Klarna pode cobrar um total diferente; cada mês grava-se sozinho). O parecer pedia recusar; recusar mudaria o comportamento e nem seria possível a meio do acerto. Recomendo manter o aviso.
- **Editar total, nº de parcelas ou primeiro mês com meses pagos:** não se mexe nas marcas de pago nem nos lançamentos. Reduzir o nº de parcelas abaixo dos meses pagos, ou adiantar o primeiro mês, deixa meses pagos fora do plano que continuam marcados, e o lançamento desse mês deixa de aparecer no extrato e nos totais do mês. A nativa NÃO tirou a capacidade (seria mudar o comportamento sem o Gabriel), mas desde as correções da P5c pede confirmação explícita antes de gravar quando o novo plano deixa meses pagos de fora ou muda o número deles (`mesesPagosAfetados`). Recomendo, se o Gabriel quiser, recusar essas duas mudanças nas duas apps enquanto houver meses pagos que ficariam fora do plano (e dizer porquê); a web, quando passar a usar `montarEdicaoParcela`, recusaria da mesma maneira. É decisão dele.
- **Mudar o cartão de uma parcela com meses pagos:** os lançamentos já criados mantêm o cartão com que foram pagos (certo); numa parcela em débito direto muda a fatura onde os meses em aberto contam.
- **Estornar:** a web tem `estornarMesParcela` no serviço mas nenhum botão; a nativa oferece-o só para o último mês pago por fora da fatura e com lançamento próprio. A web não passa a ter o botão sem pedido do Gabriel.
- **Editar escreve a parcela inteira** (como na web): uma edição feita com uma cópia antiga pode pisar uma marca de pago feita noutro aparelho. Risco concreto: a marca «fatura» posta noutro aparelho (ao pagar uma fatura) pode ser apagada por uma edição desta parcela que seja ENVIADA TARDE (por exemplo guardada sem rede e reenviada horas depois). A nativa lê a parcela da conta no instante de gravar, o que reduz a janela, mas não a elimina. Solução: gravar só os campos alterados (um caminho por campo, sem tocar em `pagoPorMes` nem em `overridePorMes`). PRIORIDADE SUBIDA: deve fazer-se antes de a nativa substituir a web. Muda o formato dos pacotes da edição (a paridade com a web teria de ser refeita para essa operação), por isso precisa de OK.
- **Pagar um mês sem rede e outro aparelho pagar a fatura antes do envio dá um lançamento a dobrar:** «Pagar {mês}» pela caixa de saída é guardado no telemóvel; se, antes de chegar ao servidor, outro aparelho paga a fatura (que quita a parcela e cria o seu lançamento), o pagamento pendente é reenviado depois e a parcela fica com dois lançamentos nesse mês. Só afeta parcelas com cartão de crédito e débito direto desligado, e só com dois aparelhos e sem rede. Solução possível: «pagar um mês» pedir rede, como pagar a fatura, ou o reenvio ser condicional ao estado da marca (o RTDB não tem condição em `update`). Recomendo pedir rede só nas parcelas ligadas a um cartão de crédito; decisão do Gabriel.
- A web grava uma descrição vazia se só houver espaços (a nativa recusa) e deixa o nº de parcelas ser travado só pelo HTML (1 a 120).

---

## Extrato e Parcelas: a web continua com a sua junção das contas (11/11/2026) — SÓ COM PERMISSÃO DO GABRIEL

**Vindo da P5b da app nativa (Transações e Parcelas só leitura)**: a junção que `pages/Transacoes.tsx` e `pages/Parcelas.tsx` fazem dentro dos componentes (blocos de um dia, texto de cada linha, filtros, anel, «por mês», «a pagar», totais de cima) está agora em `src/utils/lancamentos/quadroExtrato.ts` e `src/utils/cartoes-e-parcelas/quadroParcelas.ts`, com testes. A web NÃO as usa: passar a usá-las é um passo à parte (menos código repetido). Dois defeitos pequenos da web, a corrigir SÓ se o Gabriel pedir: (1) o total de um dia na web soma apenas as linhas da página de 15 (um dia partido entre duas páginas mostra totais diferentes em cada uma); a nativa soma o dia inteiro, que é o correto; (2) a web escreve «1 transações» (a nativa já diz «1 transação»; o teste de paridade da web continua a esperar o plural, por isso a correção na web obriga a mudar esse teste). Também: `movel/componentes/LinhaDetalhe.tsx` repete o `linhaDetalhe` que está dentro de `EcraCartoes.tsx`; passar o `EcraCartoes` a usar o componente é um refactor à parte. Na P5c/P5e ficam por migrar «Mover para despesas» de uma carga (detalhe do extrato) e os botões «Abrir em ...».

---

## Cartões: a web continua com a sua junção das contas (11/11/2026) — SÓ COM PERMISSÃO DO GABRIEL

**Vindo da P5a da app nativa (Cartões só leitura)**: a junção de `calcularFatura`, `resumosDasContas`, `pagamentosDaFatura` e `vencimentosDeFaturas` por conta e por mês está agora em `src/utils/cartoes-e-parcelas/quadroCartoes.ts` (`linhasDosCartoes`), com teste. A web (`src/pages/Cartoes.tsx`) NÃO a usa: tem a sua cópia dentro do componente (a lista de contas, `faturas`, `faturasSeguintes`, o estado Pago, Parcial ou A pagar de `ControlesFatura`). A prova de que as duas dão os mesmos números é `src/testes/casosCartoes.ts`, que corre na web (`pages/CartoesParidade.test.tsx`), na nativa e sobre a função. Passar a web a usá-la é refatorar, e Cartões é zona frágil: só se o Gabriel pedir.

---

## App nativa: links só para uma lista de rotas (P15) (11/11/2026)

**Vindo da P4g**: hoje o expo-router abre por link QUALQUER rota da app (`finapp://definicoes`, `finapp://caixa`...), não só `registo/<tipo>`. Não é grave (as rotas pedem sessão e nenhuma grava ao abrir), mas é mais superfície do que o Atalho precisa. Na P15 (troca final para a variante de produção), decidir com o Gabriel e, em `app/+native-intent.ts` (`navegacao/redirecionarLink.ts`), aceitar por link apenas uma lista de rotas (por exemplo só o registo) e mandar o resto para a raiz.

---

## Registo: a web continua com a sua cópia da lógica de `guardar` (11/11/2026) — SÓ COM PERMISSÃO DO GABRIEL

**Vindo da P4a da app nativa**: a lógica de registar uma despesa ou receita simples (validar valor, «Outros» pelo nome, conta vazia sem `undefined`) está agora em `src/utils/lancamentos/montarRegisto.ts`, com teste. A web (`src/layout/RegistroRapido.tsx`, função `guardar`) NÃO a usa: tem a sua cópia dentro do formulário. Uma prova de paridade (`src/testes/casosRegisto.ts`, corrida na web e na nativa) garante que as duas dão o mesmo pacote byte a byte, por isso não há risco hoje. Fazer a web usar `montarRegisto` é refatorar: só se o Gabriel pedir. Diferenças pequenas e conhecidas: a nativa também recusa descrição só com espaços, valor com fração de cêntimo e data que não existe (a web só tem o `required` do HTML).

**Vindo da P4b da app nativa (editar e apagar)**: uma trava de EDIÇÃO que só tira capacidade temporariamente e tem de ser levantada: lançamento de parcela (a web deixa trocar o cartão; a nativa espera pelo ecrã Cartões da P5; fatura trava-se nos dois lados). Apagar segue a web, incluindo `recon` e `reemb`. A trava de reembolso saiu na P4d. Limite aceite: uma edição guardada sem rede e reenviada depois de o registo ter sido apagado noutro aparelho volta a criá-lo (ver `src/services/outbox.ts`).

**Vindo da P4c da app nativa (desfazer e refazer)**: DECIDIR com o Gabriel: a web retirou os botões Desfazer e Refazer em 01/11/2026 (commit 08c5edd) e a nativa não os mostra; o hook `movel/sessao/useHistorico.ts` está pronto e provado, montá-lo na folha «Mais» são duas linhas. Se não os quiser, o hook serve só ao «Desfazer importação» (P6). Limites: desfazer uma contribuição para um fundo pisa uma contribuição feita entretanto noutro aparelho; se o servidor recusar um desfazer, a pilha já andou um passo (ver `movel/sessao/useHistorico.ts`).

**Vindo da P4d da app nativa (reembolso e trocar o lado)**: a lista de despesas candidatas a um reembolso (`candidatasDeReembolso`) e a troca de lado num só pacote (`montarTrocaDeLado`) existem só para a nativa; a web continua com a sua cópia e com os dois passos (cria, depois apaga, cada um com o seu ponto de desfazer). Duas diferenças conhecidas a favor da nativa, para o Gabriel decidir se a web as adota: a troca de lado leva a `nota` e desliga os reembolsos ligados a uma despesa que muda de lado (a web perde a nota e deixa o `reembolsoDeId` pendurado). Na edição de um reembolso a nativa não oferece o próprio registo como despesa de origem (a web oferece).

**Vindo da P4f da app nativa (veículo)**: a lógica do abastecimento e da despesa do veículo está em `src/utils/tvde-e-veiculo/montarVeiculo.ts`, com teste. A web (`src/layout/RegistroRapido.tsx`, função `guardar`) NÃO a usa: tem a sua cópia, incluindo `rotuloAbastecimento` e a conta da dimensão (elétrico, combustível ou híbrido). Uma prova de paridade (`CASOS_VEICULO` em `src/testes/casosRegisto.ts`) garante o mesmo pacote byte a byte. Fazer a web usar `montarVeiculo` é refatorar: só se o Gabriel pedir. Diferenças pequenas a favor da nativa: kWh e litros só aceitam um número escrito normalmente (com no máximo 10 caracteres), e data inexistente ou descrição só com espaços são recusadas.

**Texto desatualizado na web (congelada, não corrigido)**: `src/pages/Importar.tsx` (~linha 79) diz «clica em Desfazer (↩) no menu Mais», mas o Gabriel retirou esses botões do menu «Mais» em 01/11/2026 (commit 08c5edd). Sugestão, só do texto: dizer que a importação se desfaz pelo botão «Desfazer» da faixa de sucesso (enquanto estiver visível) ou tirar a frase.

---

## App nativa: texto «Planejamento» e contas repetidas entre a web e a nativa (11/11/2026) — SÓ COM PERMISSÃO DO GABRIEL

**Vindo da P3**: (a) a nativa escreve «Planeamento»; a web escreve «Planejamento» (`src/constants/abas.ts:50`, `src/constants/kpis.ts:48,54`). Alinhar o texto visível da web, mantendo o id e a rota `planejamento`, SÓ se o Gabriel pedir. (b) As contas dos quadros de Receitas e Despesas, do «A pagar este mês», do Calendário e do aviso do orçamento existem duas vezes: dentro das páginas da web e nas funções puras de `src/utils` (`kpisDeLista.ts`, `compromissos.ts`, `avisoOrcamento.ts`) que a nativa usa. Pôr a web a usar essas funções é refatorar: só com permissão do Gabriel. Risco enquanto não se fizer: corrigir uma conta num sítio e não no outro dá valores diferentes na web e na nativa (hoje só o teste `movel/ecras/paridade.test.tsx` o apanha).

---

## Importação: dois pagamentos da mesma fatura no mesmo extrato (11/11/2026) — DEFEITO ANTIGO, PARA A P6

**O que acontece**: se o mesmo extrato tiver dois pagamentos do mesmo cartão e do
mesmo mês, os dois lançamentos de pagamento são criados, mas a lista de
pagamentos da fatura fica só com o último. A fatura mostra menos dinheiro pago do
que realmente saiu. Vem de antes da caixa de saída (cada pagamento parte da mesma
lista que o ecrã tinha). Está confirmado por um teste automático
(`src/services/importacaoPagamentosDuplos.test.ts`, marcado como defeito conhecido:
quando alguém o corrigir, o teste falha e a marca sai).

**O que fazer**: tratar na fase P6 (importação), juntando os pagamentos da mesma
fatura antes de os gravar. Não mexer no formato dos dados.

---

## Espelhos da web sem marca de conta (11/11/2026) — A VERIFICAR

**Vindo da P2 da app nativa**: na nativa, uma marca de conta garante que, ao
trocar de conta, nada da anterior fica nos espelhos locais. O agente notou que
a web guarda os espelhos `finapp-*` em `localStorage` sem essa marca, por isso
pode haver rasto entre contas num mesmo browser. Não foi verificado nem mexido.
A app Capacitor está congelada (só correções): se for real, é uma correção a
fazer em `src/` e chega às duas apps. Ver `stores/persistenciaAdiada.ts`.

---

## O que é pago e o que é grátis (11/11/2026) — POR DEFINIR

**Ideia do Gabriel**: a app nativa (e funcionalidades como o registo rápido de
pagamentos do Apple Pay) é o caminho para a FinApp ser vendável. Precisa de
separar melhor o que entra na parte paga e o que fica grátis.

**Estado**: só anotado. Nada decidido e nada implementado.

**O que ver quando chegar a hora**: lista de funcionalidades por camada; como
cobrar (assinatura ou compra única, compras dentro da app da Apple); o que
exige a conta Apple Developer paga; efeito nos custos do Firebase e da IA do
Copiloto (hoje sem limite por conta além da cota diária). Ligado a
`docs/lancamento-app-store.md` e ao plano em
`docs/planos/migracao-react-native.md`.

---

## Ligação automática TVDE Pro → FinApp (11/11/2026) — A PENSAR

**Ideia do Gabriel**: quando fechar a semana na TVDE Pro, o valor líquido (e,
mais tarde, despesas e vencimentos) seguir sozinho para a FinApp como receita.

**Estado**: só anotado, nada feito. O Gabriel quer pensar antes de decidir.

**O que se sabe**: as duas apps usam projetos Firebase separados
(`tvde-pro-2026` e `finapp1-20d00`), por isso não se leem uma à outra. Caminhos
possíveis: (1) exportar um ficheiro na TVDE Pro e importar na FinApp, sem
automatismo; (2) função no servidor (Vercel) que envia o líquido ao fechar a
semana; (3) base de dados única, a mais arriscada. Se avançar, usar um
identificador por semana para não duplicar ao editar, e enviar só valores já
fechados, em cêntimos. A recomendação foi começar pelo caminho 1.

---

## Sweep de padronização (01/09/2026) — FECHADO

**Contexto**: dois agentes rodando em paralelo, cada um varrendo um grupo de
telas atrás de dois padrões (item 4 do lote de UX/nav — "Quanto?" + Descrição
única — e botões "+ Adicionar X" virarem só ícone), bateram no limite de
sessão compartilhado entre Principal/Gestor/Auxiliar no meio do trabalho.

**Já feito e no ar** (commit `b5b4cf1`): Cartões (Nova transferência),
Despesas (Nova despesa fixa) e Veículo (despesa variável, despesa fixa,
abastecimento) — os três com o padrão "Quanto?" + Descrição única.

**Feito na retoma de 01/09** — Calendário, Cartões e Despesas fechadas
(commits `309a3a3`, `71b2483`/`c6d2e78`, `0acab08`):

- Calendário, folha "Novo evento": passou ao `CampoValorDestaque` ("Quanto?
  (opcional)", porque aqui o valor pode mesmo faltar) e juntou "Título" +
  "Nota" num "Descrição" só. O texto continua a gravar no campo `titulo` do
  evento — é ele que aparece na grelha e nas listas; `descricao` fica só a
  render o que já existia.
- Botões só com "+": Calendário (evento), Cartões (transferência) e Despesas
  (aba Correntes e aba Fixas). Usam o `soIcone` do componente `Botao`, criado
  na mesma altura pela passagem do Veículo. Todos ficaram onde estavam, no
  corpo da página.
- "débito automático" da lista de Despesas Fixas: virou um `RotateCw` de 12px
  encostado ao "dia N", cor herdada do detalhe, com a frase inteira em
  `aria-label`/`title`. Não se usou o `Repeat` que a tela já importa de
  propósito — esse quer dizer "repete todo mês", que é o que toda fixa faz.

**Feito na retoma de 01/09, segundo grupo** — Veículo, Parcelas, Planejamento
e TVDE fechadas (commits `71b2483`, `305622e`, `443e616`, `e72bbc7`):

- Veículo: só faltavam os botões, e são quatro (abastecimento, despesa,
  despesa fixa, quilometragem). Os formulários já tinham passado em `b5b4cf1`.
- Parcelas: "Total (€)" virou `CampoValorDestaque` com rótulo "Quanto no
  total?" e saiu da linha dupla que partilhava com o nº de parcelas (o campo
  grande não cabe a meia largura). "Nome" + "Descrição (opcional)" viraram um
  "Descrição" só, com a mesma junção por " · " do Veículo, e `nota` passa a
  gravar `undefined` — o `set` do serviço apaga-a, portanto nada fica guardado
  e invisível. Botão "+ Nova parcela" só com o ícone.
- Planejamento: fundo ("Quanto quer juntar?"), contribuição ("Quanto?") e
  "Definir teto" do `OrcamentoCard` ("Quanto por mês?"). No fundo, o campo de
  texto continua a chamar-se **Nome** e não Descrição — é o nome próprio do
  fundo, que titula o cartão na lista, e não havia um segundo campo de texto
  para juntar a ele. No teto, a **categoria fica antes do valor** ao criar:
  perguntar "quanto?" antes de saber de quê não se lê. Botões "+" em "Novo
  fundo" e "Definir teto"; "Contribuir" ficou com texto, como pedido.
- TVDE: no formulário de semana só o **faturamento** subiu para o campo
  grande — os outros seis campos de dinheiro são descontos sobre ele e
  continuam em linhas compactas (seis campos gigantes seguidos davam um
  formulário sem centro). Na aba "Extras e definições", Segurança Social e
  Despesas do TVDE passaram a ter o valor em cima e o resto (mês / descrição +
  botão) na linha de baixo. Botão "+" na nova semana.
- Ainda no TVDE: a descrição da despesa tinha só `placeholder` e o mês da
  Seg. Social não tinha nome nenhum — ambos ganharam `aria-label`.

**Duas decisões deste grupo — RESOLVIDAS em 04/09/2026**:

1. Formulário de semana do TVDE: o Gabriel confirmou a opção B — todos os
   sete campos voltaram ao mesmo tamanho, o faturamento não se destaca mais.
2. Bloco da Segurança Social: revertido pro layout de antes (mês, valor e
   "Salvar" lado a lado, mesmo tamanho), sem ligação com "Despesas do TVDE"
   — esse continua com o valor em destaque, por ser o que foi pedido de
   verdade; os dois já não precisam ficar parecidos entre si.

**Um detalhe a rever quando o Gabriel olhar**: o botão da aba Correntes de
Despesas dizia só "Adicionar", e o `aria-label` ficou "Adicionar despesa" —
"Adicionar" sozinho não diz o que se adiciona, e o próprio componente `Botao`
tem essa regra escrita. É a única diferença face ao texto que estava no botão.

## Listas que ficaram SEM paginação (01/09/2026)

**Contexto**: em 01/09 o Gabriel pediu paginação em Transações "e em qualquer
outra lista do app que não tenha". Foram auditadas todas as listas. Ganharam
paginação: **Transações** (o extrato do mês) e **TVDE → Semanas**. As de baixo
ficaram de fora, cada uma pelo seu motivo. Nenhuma é "esqueci" — todas foram
olhadas e decididas.

O critério foi um só: **a lista pode crescer sem limite claro e passar das 15
linhas num uso normal?** Se não pode, paginar só acrescenta um controlo a mais
para não fazer nada.

### Cartões → Transferências entre contas — **não paginada**

Mostra só as transferências do mês exibido. Mover dinheiro entre contas
próprias é coisa de duas ou três vezes por mês; chegar a 15 num mês só seria
excecional. **Segundo motivo, mais imediato**: a tela de Cartões estava a ser
reestruturada em paralelo no mesmo dia (a secção "Cartões e contas"), e mexer
lá agora só criava conflito. **Se um dia mudar**: é o mesmo padrão de
Transações, mais ou menos 15 linhas de código.

### Calendário → Próximos 7 dias e a folha de um dia — **não paginadas**

A primeira é, por definição, uma janela de sete dias; a segunda é o que cai
num único dia. As duas são pequenas por desenho, não por acaso — o limite está
no calendário, não na quantidade de dados. Paginar aqui era pôr setas numa
lista que raramente passa de meia dúzia de linhas.

### Veículo → abastecimentos, despesas, fixas e km — **não paginadas**

Todas presas ao mês exibido. Um mês de abastecimentos são 4 a 10 registos, as
fixas do veículo são 2 ou 3. A de km é a que mais pode crescer (quem anota
todos os dias chega aos 30), e é a primeira candidata **se o Gabriel disser
que incomoda** — mas hoje não justifica.

### Importar → pré-visualização do extrato — **não paginada, de propósito**

Esta pode ter centenas de linhas, e mesmo assim fica sem paginação: é uma tela
de conferência, onde se marca linha a linha o que entra e o que fica de fora
antes de gravar. Espalhar isso por páginas é o cenário perfeito para alguém
importar sem ter visto metade, ou perder marcações ao mudar de página. A tela
já tem filtros por decisão (todas / importar / ignorar), que é a forma certa de
encurtar a lista aqui.

### TVDE → Meses e Períodos — **não paginadas**

São tabelas compactas de uma linha de três números cada, uma por mês (12 por
ano). Cinco anos de uso dão 60 linhas curtas — muito diferente dos cartões
grandes da aba Semanas. Revisitar só se alguém usar o módulo por vários anos.

### Definições → categorias, fontes, locais de abastecimento — **não paginadas**

São listas de configuração que o próprio utilizador escreve. Quem tem 40
categorias tem um problema de organização, não de paginação.

---

## Ordem "data · categoria": onde NÃO foi aplicada (01/09/2026)

Na mesma tarefa, a linha de baixo dos itens de lista passou a começar pela
data. Duas listas ficaram como estavam **porque não têm data nenhuma**:

- **Despesas → Fixas**: a linha é "Saúde · ActivoBank · dia 1 · débito
  automático". O "dia 1" não é uma data, é o dia de vencimento que se repete
  todo mês — não há o que alinhar numa coluna, e pô-lo à frente empurrava para
  segundo plano a categoria, que é o que identifica a linha.
- **Parcelas**: mesma coisa, e ali a linha começa pelo valor total da compra,
  que é o número âncora.

**Se o Gabriel quiser na mesma**: é uma linha em cada ficheiro
(`src/pages/Despesas.tsx` e `src/pages/Parcelas.tsx`), trocar a ordem dos
pedaços do texto. Ficou por decidir, não por esquecimento.

---

## Decisões pendentes (não bloqueiam nada)

### Splash por tema no PWA

**Levantado em 31/08/2026**.

O app nativo (Etapa D) tem splash screens em tema claro e escuro. A PWA também
poderia ter, adaptando-se ao tema do utilizador — mas o Safari exige que o splash
seja definido no manifest por tema, e isso criaria 20+ ficheiros adicionais e uma
regra de build complexa. **Decisão tomada: deixado de fora de propósito** — só
entra se o Gabriel disser que vale a pena o overhead.

---

### Screenshots do manifest usam dados de demonstração

**Levantado em 31/08/2026**, na Etapa B.

O `manifest.json` já tem `screenshots` com URLs apontando a dados de exemplo.
Para a App Store de verdade, a Apple exige screenshots em tamanhos específicos
(540×720, 1170×2532, etc.). Capturar esses screenshots e tratá-los é **fora do
escopo da Etapa B** — ficava pro momento em que se submete à loja (Etapa F).
Hoje fica com dados de demonstração só pra validar que a estrutura está certa.

---

### Ícones antigos (v2/v3) continuam em `public/`

**Levantado em 31/08/2026**.

O diretório `public/icons/` tem o novo ícone (`icon-v4.svg`) e as PNGs geradas
dele. Os ícones das versões anteriores (v2 e v3) continuam lá, não foram apagados
— **de propósito**, pra não quebrar o cache de quem já tem o app instalado como
PWA. Quando a Etapa F (submissão) passar, esses ficheiros antigos podem sair.

---

## PWA

### Botão de instalar o app

**Por que ficou de fora**: seria um atalho pra instalar o FinApp como PWA
(ícone próprio, abre sem a barra do navegador). Decisão: **deixado de lado**,
não é "falta fazer" — é decisão tomada. O plano comercial já prevê o FinApp
sair de PWA e virar app nativo (ver decisão registrada em 20/08/2026), então
não vale investir numa tela pra uma etapa que vai ser substituída.

**Se um dia mudar de ideia**: revisitar só se o plano de sair de PWA mudar.

---

## Resolvido (fica registrado por onde passou)

### "Despesas"/"Receitas" do Início viraram fluxo de caixa

**Resolvido em 01/09/2026.** Bug relatado pelo Gabriel: pagou uma parcela
referente a Agosto já em Setembro (o dinheiro só saiu da conta nesse dia), e
o "Total do mês" do Início não refletiu o pagamento em lugar nenhum —
investigação confirmou com teste real que o total de Agosto E o de Setembro
ficavam idênticos antes e depois de pagar (`despesaRealizadaMes` soma por
CRONOGRAMA: mês fechado conta o valor cheio, pago ou não).

Decisão do Gabriel (confirmada com o Gestor antes de mexer): o Início passa a
somar por FLUXO DE CAIXA — pela data real de cada lançamento —, sem tocar na
função que Despesas/Metas/Resumo Anual/Copiloto usam (essas continuam com o
número de cronograma, de propósito). Nova função `despesaRegistradaMes`
(`utils/lancamentos/resumoMensal.ts`).

**O problema estrutural por baixo**: parcelas já tinham um lançamento-espelho
com a data real do pagamento (`pagarMesParcela`); despesas fixas (gerais e do
veículo) não tinham NADA — só `pagoPorMes: { mes: true }`, um booleano sem
hora nem dia. Corrigido "de vez" (opção escolhida pelo Gabriel entre 3): agora
marcar uma fixa como paga também grava um lançamento-espelho com `data:
hojeIso()` (mesmo padrão da parcela, origem `'fixa'` nova). Sem migração:
fixas marcadas pagas ANTES desta mudança não têm espelho, e o fluxo de caixa
trata isso caindo de volta no mês de vencimento — o mesmo resultado de
sempre, não uma aproximação nova. Só pagamentos DAQUI PRA FRENTE ganham data
real.

26 testes novos em `resumoMensal.test.ts` cobrindo os casos (mês fechado,
mês corrente, com espelho, sem espelho, veículo), mais testes de serviço
(`lancamentosService.test.ts`, `veiculoService.test.ts`) provando que
lançamento + `pagoPorMes` gravam na MESMA escrita atômica, e um teste de
página em `Inicio.test.tsx` fixando o caso exato do advogado.

### Contas e cartões mudaram-se inteiros para Definições

**Resolvido em 01/09/2026**, em dois tempos.

Em **31/08** foi só o formulário de criar: o campo de nome + tipo que vivia
dentro da seção "Cartões e contas", na própria tela de Cartões, virou uma
folha em Definições ("Registo" → "Nova conta ou cartão"). A lista do que já
existe e a gestão de cada um (renomear, remover, dia de fatura, pelo menu "⋯"
de cada pílula) ficaram em Cartões.

Em **01/09** o Gabriel reconsiderou e pediu a gestão toda no mesmo sítio. A
folha passou a chamar-se "Contas e cartões" e faz agora tudo: criar,
renomear, remover, juntar um 2.º método à mesma instituição e acertar os dois
dias da fatura. A seção "Cartões e contas" saiu inteira da tela de Cartões,
que ficou só com o que se lê (KPIs, quadros, faturas, transferências).

Resolve de quebra a dúvida sobre o "+" de Cartões só abrir "Adicionar
transferência": com "criar conta/cartão" fora da tela, esse "+" passa a ter
só mesmo um fluxo — não precisa de virar menu.

**Inconsistência assumida de propósito**: nesta folha as ações de cada item
são botões visíveis na linha (o desenho da lista de categorias, que é o
padrão de Definições), e não o menu "⋯" (`MenuAcoesItem`) que Transações,
Parcelas e Veículo usam para editar item de lista. O Gabriel decidiu assim
com o custo à vista — não é um esquecimento a corrigir depois.

### "Adicionar X" no cabeçalho — tentado e revertido no mesmo dia

**Tentado e revertido em 31/08/2026.** Chegou a existir um "+" por página no
cabeçalho, substituindo os botões "Adicionar X" espalhados pelas telas (ver
commits `04c01c8`, `8f99fb3`, `253a821`, revertidos em `236c3e2`/`260eeba`).
O Gabriel rejeitou assim que viu, com firmeza: o cabeçalho não recebe nada de
novo sem ele pedir primeiro — regra geral daqui pra frente, não só deste
caso. Os botões "Adicionar X" voltam a ficar dentro de cada tela, como
sempre estiveram.

### Cinco ícones no cabeçalho não cabem com 44 pontos de largura

**Resolvido em 31/08/2026**, pela hipótese 1 da lista original: tirar botões
do cabeçalho, e não redesenhar os outros. O Gabriel decidiu que desfazer e
refazer saem de lá — eram as duas únicas ações do cabeçalho que não abriam
nada. Ficaram o tema e o sino dos lembretes.

Com dois botões em vez de cinco, a conta passa a fechar: 2 × 44 = 88 pontos,
onde antes eram precisos 220. O desenho de cada ícone continua nos 30 pontos
(discreto, como sempre foi) — quem tem os 44 é a área de toque invisível à
volta dele. O espaço entre os dois passou de 1 para 14 pontos, que é o que
faz as duas áreas encostarem sem se sobreporem: sem isso um toque na
fronteira ia parar ao botão errado.

Medido ao vivo num telemóvel de 375 pontos, com a pré-visualização local: a
marca "FinApp" fica inteira, "setembro 2026" fica inteiro e os dois botões
têm 44×44 pontos cada um, sem se tocarem nem roubarem toques às setas do mês.
Sobram ainda ~26 pontos de folga.

**320 pontos, resolvido em 31/08/2026**: o Gabriel topou tirar a marca
"FinApp" do cabeçalho como solução — abaixo de 350 pontos ela some
(`@media (max-width: 350px)` em `Header.module.css`), o que sobra é espaço de
sobra pro mês por extenso. Em qualquer telemóvel real de hoje (375 pontos ou
mais, o mínimo que a Apple ainda suporta) a marca continua visível — só some
no caso extremo do iPhone SE de 1ª geração.

Pelo caminho apareceu um bug pior do que o corte original: esconder a logo
com `display: none` faz o item deixar de existir no grid, e o mês — que não
tinha `grid-column` explícito, só a logo e as ações tinham — auto-posicionava
na coluna que sobrou (a 1, não a do meio), competindo por espaço com os
ícones em vez de ter a faixa central só para si. Cortava PIOR do que antes.
Corrigido dando `grid-column: 2` explícito ao `.mes`. Medido ao vivo a 320
pontos, em Início e em Cartões (3 ícones): "Agosto 2026" cabe inteiro nos
dois.

### Dois ícones dentro de uma pílula nunca chegam aos 44 pontos de largura

**Resolvido em 31/08/2026**: os ícones colados dentro das pílulas de gerir
saíram e deram lugar a um único botão "⋯", com os 44 pontos de largura e de
altura, que abre o mesmo menu de ações que todas as listas do app já usam. Nos
locais de abastecimento (Veículo) o menu tem Renomear e Remover; nas contas e
cartões tem Adicionar método, Renomear e Remover — o terceiro ícone entrou
junto porque tinha exatamente o mesmo problema de toque. Os campos de escrever
que vivem na pílula do cartão de crédito (dia de fecho e de vencimento)
ficaram onde estavam: são campos, não ações. Nada mudou no que cada ação faz,
nem nos avisos de confirmação.

### Ícone "maskable" do manifest

**Resolvido em 31/08/2026**: o manifest passou a ter os ícones em imagem
(192, 512 e 1024 px), gerados a partir do mesmo desenho que já existia
(`icon-v4.svg`) por um script novo, `npm run icones`. O de 512 px é declarado
duas vezes, uma como ícone normal e outra como "maskable" — o desenho já tem
folga de sobra para o recorte redondo do Android (a marca ocupa 75% do raio
seguro), por isso não foi preciso um desenho novo. Não fez falta ninguém a
desenhar: o SVG continua a ser a única fonte, e trocar o desenho volta a ser
trocar um ficheiro e correr um comando.

### `usePullToRefresh` recalculava a tela a cada milímetro de arrasto

**Resolvido em 22/08/2026**: reescrito pra escrever direto nos nós do DOM
(`refConteudo`/`refIndicador`/`refIcone`) a cada frame do arrasto, em vez de
passar pelo `setState` do React — mesmo padrão já usado em `useDragToClose`.
React só re-renderiza nas transições de verdade (mostrar/esconder o
indicador, mudar de cor ao passar do limite, começar a recarregar).
Verificado ao vivo com gestos de toque simulados: puxão pequeno volta com
mola, puxão além do limite arma e recarrega.

---

## Verificação visual pendente (quando concluída, sai desta lista)

_(vazio no momento — fontes e cores estavam aqui até 22/08/2026, quando
passei a verificar ao vivo com o navegador em vez de esperar aprovação
manual.)_
