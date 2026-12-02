# Remodelação: definições, conta, temas e copiloto

Pedido do Gabriel a 01/12/2026, depois de testar a Control Fin Dev. Junta o ponto 4 de `remodelacao-depois-da-1.0.md` (definições) com a revisão dos temas e do copiloto. Só na app nativa (`movel/`). A referência de padrão é a Meu TVDE (`/Users/cast/Projetos/Dev/TVDE-Pro/movel/`): o que ela resolve melhor, a FinApp segue.

Ordem: A (definições e conta), C (copiloto), B (temas, o maior). O desenho passa pelo Fable, é decidido pelo `finapp-advisor`, escreve o `finapp-dev`, revê o `finapp-revisor`. Uma segunda opinião de fora (council e modelos externos) entra no desenho.

## A. Definições e conta

1. **Cartão da conta (topo das Definições).** O toque no cartão está fraco. Passa a seguir o padrão da Meu TVDE: cartão claramente tocável que abre a folha da conta.
2. **Apagar conta só no cartão da conta**, como na Meu TVDE. Sai o botão solto das Definições (Sobre). Fica um só, menos exposto.
3. **Folha da conta completa, como na Meu TVDE:**
   - foto (escolher, trocar, apagar): já existia desde a 1.0, fica, mas arrumada no cartão;
   - nome;
   - método de entrada (e-mail e senha, Apple, Google), novo;
   - mudar a senha (só para quem tem senha);
   - mudar o e-mail, novo;
   - apagar a conta.
4. **Botões e linhas soltos nas Definições:** arrumar espaçamento, agrupamento e hierarquia pelo padrão da Meu TVDE.
5. **Já decidido antes:** a moeda da conta passa para o topo; sem «Início da semana» nem agrupamento por semanas (despesas, receitas, análise); tirar sobras do TVDE.
6. **Folha do Veículo:** com o interruptor desligado fica um vazio estranho; ligada também está desajeitada. Redesenhar a altura e o conteúdo.
7. **Ajuda e suporte:** abre a página pública `suporte.html` (a Apple exige uma), no mesmo servidor da política de privacidade. O texto da página está desatualizado (apagar conta e entrada pela Apple e Google): atualizar.

## B. Temas

Os 3 temas novos (Terracota, Noite azul, Papel e tinta) quase não mudam: o fundo é da mesma cor e só mudam os botões. Redesenhar para serem diferentes de verdade, com fundos próprios, claro e escuro, como a Meu TVDE (vários temas, cada um com tons). Mantém-se o teste de contrastes (`temasContraste.test.ts`).

## C. Copiloto

A folha do copiloto abre desalinhada: texto solto, espaçamentos fracos. Redesenhar a folha (cabeçalho, mensagens, campo, sugestões) pelo mesmo padrão das outras folhas.

## Especificação decidida (advisor, 01/12/2026)

Desenho do Fable, decidido pelo `finapp-advisor`, com uma segunda opinião externa (Codex). Os valores exatos dos temas estão em «B» abaixo.

### Ritmo comum (todas as folhas e ecrãs)

Entre blocos `espaco.secao`; título do bloco ao cartão `espaco.medio`; dentro do cartão `paddingHorizontal espaco.margem` e fio `tema.separador`; fim da folha `espaco.margem`. Nas folhas, UM `Botao tamanho="grande"` (largura toda) no fim; acabam os botões `neutro` pequenos encostados à esquerda. Linhas com `altura.linhaLista` (56).

### A1. Definições (`movel/ecras/EcraDefinicoes.tsx`), de cima a baixo

1. Cartão da conta (toque `resposta="encolher"` em vez de `fundo`, chevron `ChevronRight`, navega para `/conta` no lote A2; até lá abre o que já abre).
2. **Geral:** Moeda da conta (seletor inline, sobe para a 1.ª linha), Idioma, Modo discreto, Notificações.
3. **Registo:** Categorias de despesa, Fontes de receita, Contas e cartões.
4. **Veículo:** interruptor Veículo; só ligado aparece a linha «Opções do veículo» (valor: motorização). Nota por baixo: «Desligado, o Veículo sai da navegação e do registo rápido. Nada é apagado.» O interruptor deixa de abrir folha.
5. **Aparência:** Tema, «Claro ou escuro» (a antiga linha Aparência), Cores do aplicativo (só Terracota), Cor do botão flutuante, Número em destaque.
6. **Dados:** Backup, Caixa de saída.
7. **Sobre:** Ajuda e suporte, Política de privacidade, Versão. (O «Apagar a conta» sai do Sobre só no lote A2.)
8. **Desenvolvimento** (só na Dev): 2 LINHAS (Ecrã de prova, Vitrine dos componentes), não 2 botões soltos.
   Sai: a linha «Início da semana» (lote S) e a linha Veículo do Geral. `SecaoDefinicoes` ganha 2 props pequenas: `rodape` (nota por baixo) e fundo `superficie2` sem sombra para uso dentro de folhas.

### A1. Folha «Opções do veículo» (`FolhaVeiculo.tsx`)

Altura que nunca muda: rótulo «Motorização» + cartão `superficie2` com 3 linhas de 44 (Elétrico, Combustão, Híbrido) e visto na atual (grava ao tocar, não fecha); nota «Decide o que o abastecimento pergunta: kWh, litros ou os dois.»; segundo cartão com «Cor do Veículo» e «Ícone das despesas» (abrem os seletores atuais). Sai o `Seletor` inline.

### A2. Ecrã «Minha conta» (novo `app/(conta)/conta.tsx` + `ecras/EcraConta.tsx`, registado no `Stack` de `app/(conta)/_layout.tsx` como `definicoes` e `caixa`)

- Foto: avatar 88 centrado e tocável, por baixo `Botao fantasma pequeno` «Alterar foto» / «Adicionar foto». Sem foto abre logo a galeria; com foto abre o `MenuAcoesItem` («Escolher outra foto», «Apagar foto» em perigo).
- Cartão 1 (`LinhaDefinicao`): Nome (valor ou «Sem nome»), E-mail (só Apple ou Google: sem seta, não toca), Método de entrada (só leitura: «E-mail e senha», «Apple», «Google»; vários: «Apple e Google»; função nova ao lado de `confirmacaoDaConta` em `movel/conta/entrarSocial.ts`, a ler `providerData`), Senha (só com senha; ••••••••).
- Cartão 2: Sair (o alerta de confirmação atual fica igual).
- Cartão 3, sozinho no fim: Apagar conta (título em `tema.vermelho`, seta; `LinhaDefinicao` ganha `tom="perigo"`). Reaproveita a `FolhaApagarConta` e a confirmação atuais.
- Nota só Apple ou Google: «Entrou com a Apple. O e-mail e a senha são geridos na sua conta Apple.» (igual para o Google.)
- `BotaoPerfil` não muda (abre as Definições). `useFolhasDaConta.aberta` e `abrirMinhaConta` saem; as folhas de Sair, Senha e Apagar passam para o `EcraConta`. Sem cartão dentro de cartão.
- Folha Senha: os 2 campos atuais, primário grande «Alterar senha», por baixo fantasma «Esqueci-me da senha» (`enviarRecuperacaoSenha`).
- Folha Nome: «Nome», «Como quer ser chamado», «Guardar».

### A3. Mudar e-mail

Folha «E-mail»: campos «E-mail novo» e «Senha atual»; primário grande «Enviar ligação»; nota «O e-mail só muda quando abrir a ligação que enviamos para o endereço novo. Depois, entre de novo com ele.» Reautenticação por senha (`reauthenticateWithCredential`) e `verifyBeforeUpdateEmail`, em `movel/conta/` (sem mexer em `src/`). Só para quem tem senha. Erros: «Escreva o e-mail novo.», «Escreva um e-mail diferente do atual.», «Escreva a senha atual.», «Este e-mail já tem conta.» Depois de abrir a ligação o Firebase termina a sessão: a pessoa entra com o e-mail novo.

### S. Semanas

Sai a opção «Início da semana» e o agrupamento por semanas (Despesas: alternador Mês/Semana e `SeletorSemana`; Receitas: o mesmo; Análise: o cartão «Gasto por semana»; confirmar o Veículo). Ficam: `cfg.diaInicioSemana` nos dados e o calendário do `SeletorData` (1.ª coluna); `src/utils/datas-e-semanas` (a web usa). Vista «semana» guardada no aparelho passa a «mês». Apagar os testes da vista por semana precisa do OK do Gabriel.

### C. Copiloto (`ecras/FolhaCopiloto.tsx`, continua `grande`)

1. Aviso de dados, se houver. 2. Campo a toda a largura (`superficie2`) com o enviar DENTRO à direita: `Botao primario soIcone` (seta para cima, nome acessível «Perguntar»), desligado com o campo vazio. 3. Nota por baixo, `letra.rotulo` `textoSuave`: «As contas são feitas aqui, no telemóvel.» 4. Sem conversa: rótulo «Sugestões» + cartão `superficie2` com as 5 sugestões em LINHAS de 44. 5. Com conversa: as trocas logo abaixo da nota (a mais recente em cima), `espaco.secao` entre trocas; pergunta em `letra.corpo` `peso.medio`; resposta em cartão `superficie2` `raio.cartao`; «Separar» em `secundario pequeno`; sugestões descem para o fim com o rótulo «Outras perguntas». O campo fica em cima, nada preso ao teclado.

### B. Temas

6 temas, cada um em claro e escuro: Anel laranja (omissão), Terracota (intocado), Noite azul, Papel e tinta (neutro), Petróleo (novo), Ameixa (novo). Cada um com fundo, manchas, superfícies e acento próprios; hoje 3 herdam a mesma base `friaClara`/`friaEscura`. 6 tons por tema = os 6 campos que o `Tema` já tem (`fundo`, `fundoMesh[0]`, `superficie`, `superficie2`, `destaque`, `texto`), valores à mão. Sem verde, vermelho nem âmbar como acento. `roxo` vira azul só no Ameixa.
Noite azul claro: fundo `#e3ecfa`; manchas `#b9d2f7` `#c9dcfa` `#c3d3f3`; superfícies `#f7faff` `#dfe8f6` `#cddaee`; texto `#0b1730`, suave `#44546e`; destaque e botão `#1c64c8` (letra `#ffffff`), destaqueTexto `#154d9e`. Escuro: fundo `#060d1f`; manchas `#17346b` `#102a57` `#1a2f66`; superfícies `#0f1c3a` `#172850` `#203465`; texto `#f2f6ff`, suave `#9db0d4`; destaque e botão `#60a6fc` (letra `#060d1f`), destaqueTexto `#7fb8fd`.
Ameixa claro: fundo `#f1eafa`; manchas `#dccbf5` `#e9d3f3` `#d6d0f7`; superfícies `#fcfaff` `#ebe2f6` `#dcd0ee`; texto `#1c1230`, suave `#5a4d70`; destaque e botão `#6d3fc4` (letra branca), destaqueTexto `#5b31ab`. Escuro: fundo `#120b1e`; manchas `#35205c` `#3d1d52` `#272060`; superfícies `#1e1433` `#291c45` `#352558`; texto `#f6f0ff`, suave `#b3a3cf`; destaque e botão `#b99bfd` (letra `#120b1e`), destaqueTexto `#c4abfd`.
Petróleo (azul-esverdeado, matiz ~200°) e Papel e tinta neutro (cinzento-marfim `#dad9d2` / carvão `#292a2b`, liso; o `#121314` inicial ficou a menos de 3 do Anel laranja e subiu na revisão de 01/12/2026): valores a fechar e medir pelo mesmo método (neutros com croma 0,005 a 0,02). Os 3 temas já feitos não podem partilhar objetos de base.
Seletor: folha «Tema» com uma linha por tema, mini-interface real (fundo com mancha, um cartão de vidro, uma pílula no acento e um número verde), tocar aplica logo e a folha fica aberta (`radio`, linha de 56). Sem migração: os ids ficam. Testes novos em `temasContraste.test.ts`: fundos diferentes entre temas no mesmo modo; mancha ≥ 1,12:1 do fundo; cartão vs fundo ≥ 1,06:1; matiz do verde e do vermelho estáveis e destaque a ≥ 30° de ambos; sem base partilhada. A lista de «temas já refeitos» cresce a cada lote para os testes nunca nascerem a falhar.

### Lotes, por ordem

A1 Definições arrumadas · A2 Minha conta · A3 Mudar e-mail (antes, rever os 3 modelos de e-mail na consola do Firebase) · S Semanas · C Copiloto · B1 testes · B2 Noite azul e manchas do Anel · B3 Papel e tinta · B4 Ameixa e Petróleo · B5 folha «Tema» · B6 docs e instalar · A4 texto do `public/suporte.html` (só sai com um push). Cada lote: as 4 verificações, `finapp-revisor`, instalar na Control Fin Dev.

## Estado

| Tópico       | Estado                                                                                            |
| ------------ | ------------------------------------------------------------------------------------------------- |
| A1           | feito (01/12/2026; por rever e instalar)                                                          |
| A2           | feito (01/12/2026; por rever e instalar)                                                          |
| C            | feito (01/12/2026; por rever e instalar)                                                          |
| C, 2.ª volta | feito (02/12/2026; por rever e instalar)                                                          |
| B1, B2       | feito (01/12/2026; por rever e instalar)                                                          |
| B3, B4       | feito (01/12/2026; por rever e instalar)                                                          |
| B5           | feito (01/12/2026; por rever e instalar)                                                          |
| A3           | feito (02/12/2026; por rever e instalar). Falta rever os modelos de e-mail na consola do Firebase |
| A4           | feito (02/12/2026; só texto de `public/suporte.html`, sai com o próximo push)                     |
| S, B6        | por fazer                                                                                         |
