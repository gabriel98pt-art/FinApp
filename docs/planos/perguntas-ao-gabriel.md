# Perguntas ao Gabriel (P4 a P6)

Reunidas pelo advisor em 12/11/2026 a partir de `PENDENCIAS.md`. A recomendação vem primeiro em cada pergunta. Nada disto foi decidido por ti: a nativa segue o comportamento da web até responderes.

1. **Instalar no iPhone (limite de 3 apps da conta gratuita).** Esperar pela conta paga se chegar esta semana; senão, apagar a TVDE Pro Dev por uns tempos. É preciso também para testar o PDF real de 13 páginas. Recomendação: sim.
2. **A importação da web passa a usar a função nova** (a mesma que a nativa usa)? Corrige dois defeitos antigos: dois pagamentos da mesma fatura no mesmo extrato e a despesa fixa apanhada em dois meses. Recomendação: sim.
3. **Bloquear, nas duas apps, apagar um registo ligado a uma parcela, fatura ou despesa fixa?** Hoje a nativa pede confirmação explícita; a web deixa apagar. Recomendação: sim.
4. **Antes de pagar uma fatura, confirmar no servidor que a lista não mudou** (uma leitura a mais por pagamento)? Recomendação: sim.
5. **Pagar um mês de parcela num cartão de crédito passa a pedir rede?** Recomendação: sim.
6. **Editar uma parcela grava só os campos alterados?** Evita apagar a marca «fatura» posta noutro aparelho. Recomendação: sim, antes de a nativa substituir a web.
7. **Recusar, nas duas apps, uma edição de parcela que deixe meses pagos fora do plano?** Hoje a nativa pede confirmação. Recomendação: sim.
8. **Soma dos meses acertados que não bate com o total:** manter só o aviso? Recomendação: sim, manter.
9. **Valor da fatura na importação:** usar o mesmo de Cartões (com o valor acertado à mão)? Hoje a web não o usa. Recomendação: sim.
10. **Botões Desfazer e Refazer no menu Mais?** A web tirou-os a 01/11/2026 e o desfazer de faturas tem um bloqueio (escreve a lista antiga sem conferir). Recomendação: não, por agora.
11. **«Importar» desligado quando o servidor recusou** (tenta-se de novo pela Caixa de saída): manter? Recomendação: sim.
12. **A web escrever «Planeamento» e corrigir o texto antigo do «Desfazer» em Importar?** São só textos. Recomendação: sim.
13. **Links da app só para o registo (P15)?** Hoje qualquer rota abre por link. Recomendação: sim.
14. **A web passar a usar as outras funções puras da nativa** (registo, cartões, extrato, transferências)? Recomendação: não agora, só as que corrigem defeitos (pergunta 2).
15. **O que é pago e o que é grátis,** e se a IA do Copiloto é paga. Decidir antes da P7f. Ver `PENDENCIAS.md`.

16. **Recusar `. # $ [ ] /` também ao CRIAR categorias, fontes e locais na web?** Hoje só se recusa ao renomear. Com uma barra no nome de uma categoria, o teto do orçamento grava-se num sítio errado e estraga o teto dessa categoria sem aviso (com um ponto, o Firebase recusa). Os nomes que já existem ficam e nada se apaga. Convém verificar na tua conta se já existe uma categoria assim. Recomendação: sim.

17. **Nome do fundo sem os espaços das pontas também na web?** A nativa já os tira. Recomendação: sim.
18. **Contribuir para um fundo que foi apagado noutro aparelho:** recusar em vez de o ressuscitar só com o valor? Hoje acontece na web e (com uma janela curta) na nativa. Recomendação: sim.
19. **Esconder a taxa de poupança (o anel e a percentagem) no modo discreto da Análise?** Hoje só se escondem os euros. Recomendação: não, só mostra proporções.
20. **Na web, apagar um teto do orçamento passa a perguntar antes, como na nativa?** Recomendação: sim.
21. **A IA do Copiloto existe na versão da loja?** Recomendação: sim, desligada por omissão e com consentimento.
22. **A IA é paga ou grátis,** e pagamos o Gemini? No escalão grátis a Google pode usar o que se envia para melhorar os produtos dela (confirmar nas condições). Recomendação: pagar o Gemini se a IA for para a loja.
23. **A web também passa a pedir consentimento antes de enviar à IA?** Hoje envia sem perguntar. Recomendação: sim, na mesma fase.
24. **Lançar a receita de uma semana TVDE só com rede** (como pagar faturas)? Sem rede, dois aparelhos podiam lançar a mesma semana duas vezes. Recomendação: sim.

25. **Dois registos do Veículo no mesmo dia aparecem sempre pela ordem em que foram gravados, nas duas apps?** Hoje a ordem pode mudar entre o iPhone e o computador, porque o comparador da web devolve -1 também nas datas iguais. A correção mais segura é `a.data < b.data ? 1 : a.data > b.data ? -1 : 0` (a ordenação do JavaScript é estável). Muda a web. Recomendação: sim.
26. **O modo discreto passa a esconder os valores do TVDE também na web?** Hoje a web mostra-os; a nativa vai escondê-los. Recomendação: sim.
27. **As horas do TVDE com vírgula («7,5h» em vez de «7.5h»), nas duas apps?** É só texto. Recomendação: sim.
28. **No TVDE (aba Extras), quando a conta destino guardada já foi apagada, o seletor deve dizer «Escolher conta…» em vez de mostrar a primeira conta?** Hoje mostra a primeira da lista como se fosse a escolhida, e engana. Muda a web. Recomendação: sim.
29. **Na web, editar a despesa criada ao marcar uma fixa do Veículo como paga corta a ligação à fixa:** passa a contar duas vezes nos totais e na fatura, e desmarcar já não a tira. A nativa mantém a ligação. Corrigir a web? Recomendação: sim.
30. **Levar «Não foi uma recarga, mover para despesas» também à lista de Abastecimentos do Veículo, nas duas apps?** Hoje só existe no extrato. Recomendação: sim, na P8d.
31. **Apagar o `EcraEmBreve` e o teste dele, que já nenhuma rota usa, e também `vazioParaLeitura`, o campo `vazioNativa` e os testes deles?** Recomendação: sim, no fim da P8.
32. **Na web, os km só aceitarem números escritos normalmente?** Hoje «12abc» grava 12. Recomendação: sim, junto com a pergunta 14.
33. **Marcar uma fixa como paga em dois aparelhos sem rede deixa de criar dois espelhos?** Hoje cria dois, e o Início conta o valor duas vezes. Correção: o espelho passa a ter um nome fixo (fixa + mês), nas duas apps, para as fixas do veículo e as gerais. Os espelhos antigos ficam como estão. Recomendação: sim.
34. **Uma fixa do veículo nova passa a começar no mês em que é criada?** Hoje a web não grava o mês de início, e a fixa aparece «a pagar» em todos os meses passados. Recomendação: sim, nas duas apps.
35. **Na web, criar e apagar locais de abastecimento só com rede, como já acontece ao renomear?** A lista grava-se inteira: dois aparelhos sem rede fazem desaparecer o local criado no outro. Os abastecimentos não se perdem. A nativa já o fará na P8d. Recomendação: sim.
36. **Na web, editar ou encerrar uma fixa (do veículo e geral) grava só os campos mudados?** Hoje reescreve a fixa inteira. Um aparelho com dados antigos apaga a marca de «paga» feita noutro, mas o espelho fica: a fixa volta a «a pagar» e marcar outra vez conta duas vezes. É a mesma ideia da pergunta 6. Recomendação: sim.
37. **Na web, «Apagar» uma despesa fixa que já terminou antes de hoje deixa de a estender até hoje?** Hoje a web põe o fim no mês de hoje e os meses entre o fim antigo e hoje voltam a aparecer «a pagar». A nativa já recusa («Esta fixa já terminou antes de hoje.»). Recomendação: sim, nas duas apps.
38. **Editar uma semana TVDE já registada nas finanças não muda a receita registada.** A web deixa editar sem avisar. Mostrar na folha «A receita já registada não muda: desfaça e registe de novo.», nas duas apps? Recomendação: sim.
39. **Na web, a % frota, as horas e as viagens passam a só aceitar números escritos normalmente?** Hoje «12abc» grava 12, «7,5» viagens grava 7, e a % frota vazia grava 0 % (receita a mais). A nativa já recusa. Recomendação: sim, com a pergunta 32.
40. **Escolher o número da semana ao registar?** Hoje o «+» abre sempre a seguir à última registada, e uma semana esquecida no meio já não se consegue registar. Recomendação: sim, nas duas apps, numa fase à parte.
41. **Uma semana TVDE com receita 0 ou negativa (aluguer maior que a faturação) deixa de se poder registar nas finanças, também na web?** A nativa recusa com «Esta semana não tem receita para registar.». A web lança uma receita de 0 € ou negativa, que tira dinheiro aos totais. Recomendação: sim.
42. **Pôr na folha da semana um interruptor «Semana de teste», nas duas apps?** Hoje uma semana marcada como teste por engano só se corrige na base de dados. Recomendação: sim, numa fase à parte.
43. **Semana antiga sem recarga própria: ao editá-la, a folha propõe as cargas do veículo (a web faz o mesmo).** Manter? Recomendação: sim, o valor fica à vista antes de guardar.
44. **RESOLVIDA (12/11/2026): as três já estão na lista aprovada do plano (secção 5); `expo-image-picker` e `expo-image-manipulator` instaladas na P9g (12/11/2026, versões fixas); `expo-sharing` instalada na P9h (12/11/2026, 58.0.23, versão fixa, sem plugin).** Aprovar 3 dependências para a P9: `expo-sharing` (backup em ficheiro), `expo-image-picker` e `expo-image-manipulator` (foto; a `reduzirImagem` da web usa canvas, que a nativa não tem). Sem elas o backup só sai como texto e a foto muda-se na web. Recomendação: sim às três.
45. **Número em destaque: gravar só a página que mudou (`kpiDestaque/{pagina}`), nas duas apps?** Hoje a web grava o mapa inteiro: dois aparelhos a mexer em páginas diferentes pisam-se. Recomendação: sim, depois da P9b (até lá a nativa copia a web).
46. **Corrigir o texto da folha «Cor do botão flutuante» nas duas apps?** Diz que o botão veste a cor da página, mas o botão é sempre preto/creme (`src/layout/Fab.tsx`); a cor só aparece no menu «Novo lançamento» e no registo rápido. Proposta: «A cor aparece no menu Novo lançamento e no registo rápido.» Recomendação: sim.
47. **Desfazer nas Definições:** cor, ícone e cores do aplicativo deixam ponto de desfazer (o serviço chama `snapshotHistorico`); interruptores, número em destaque e notificações não. Recomendação: manter como a web até haver botão Desfazer (pergunta 10); nessa altura tirar o ponto às cores, para ficar tudo igual.
48. **Exportar a Caixa de saída também com os registos ainda por enviar** (não só os recusados e as cópias)? São o que se perde se a app for apagada antes de enviar. Recomendação: sim.
49. **Oferecer o verde na grelha das Cores do aplicativo?** Hoje a grelha (a mesma das categorias) não tem verde, nem para «Positivo». Recomendação: sim, usar a grelha das fontes de receita.
50. **Desligar os quatro tipos de notificação não se guarda: as quatro voltam sozinhas.** A lista vazia (`notificacoesAtivas: []`) não existe no RTDB, que a trata como ausente, e ausente quer dizer as quatro ligadas. Na web e na nativa o último interruptor desligado volta a ligar-se depois de recarregar. Recomendação: não deixar desligar o último (ou guardar «nenhuma» de outra forma), nas duas apps.
51. **Corrigir a web para não rebentar com uma cor guardada que não é texto?** Se `coresApp/{tema}/{token}` tiver um número, uma lista ou um objeto (só por mão na base de dados), o `useAplicarCoresPersonalizadas` lança e a app web cai; a nativa mostra o padrão. A correção é uma linha (`typeof cor === "string"`). Recomendação: sim. **Corrigida na web em 12/11/2026, só o caso de crash** (valores que não são texto são ignorados; o resto não mudou).
52. **Categorias e fontes com o mesmo nome partilham o ícone e a cor.** Exemplo: «Outros» existe nas duas listas. Renomear a categoria «Outros» leva o ícone e a cor também à fonte «Outros», que fica sem eles; uma categoria chamada «Veículo» veste a cor do Veículo. Corrigir nas duas apps: ao renomear, copiar em vez de mover quando o nome antigo ainda existe na outra lista. Recomendação: sim, numa fase à parte.
53. **Renomear a fonte que o TVDE usa** (`tvde/cfg/fonteReceita`) não a acompanha: as semanas novas continuam a ser lançadas com o nome antigo, que já não está na lista. Juntar esse caminho à mudança de nome, nas duas apps. Recomendação: sim, numa fase à parte.
54. **Apagar a última categoria (ou fonte) faz voltar as 8 (ou 4) padrão,** porque a base de dados não guarda listas vazias. A nativa recusa apagar a última («Tem de ficar pelo menos uma.»). Fazer o mesmo na web? Recomendação: sim.
55. **Apagar uma categoria deixa o teto, o ícone e a cor dela guardados.** Uma categoria nova com o mesmo nome herda-os. Manter, como a web? Recomendação: manter.
56. **Apagar uma conta ou cartão apaga também os pagamentos de fatura registados nele, o saldo inicial e a fatura manual** (os lançamentos ficam). O aviso não o diz. Dizer no aviso, nas duas apps? Recomendação: sim. **A nativa já o diz (P9f, 12/11/2026); a web espera pela resposta.**
57. **Os dias de fecho e de vencimento da fatura: a web apaga o dia em silêncio quando se escreve fora de 1 a 31** (um «45» tira o dia que lá estava) e grava a cada tecla. A nativa grava ao sair do campo, só se mudou, e recusa fora de 1-31 com «Escolha um dia de 1 a 31.». Fazer o mesmo na web? Recomendação: sim.
58. **«Repor os dados de antes» só existe na nativa.** O serviço de backup da web já guarda uma cópia de segurança antes de cada restauração (uma só; a seguinte substitui-a) e tem a função de a repor (`restaurarSnapshotDeSeguranca`), mas a web não tem botão para isso: quem restaura o ficheiro errado só recupera por fora. A nativa tem o botão «Repor os dados de antes» (P9h, 12/11/2026). Pôr o mesmo botão na web? Recomendação: sim, é pequeno e já está testado no serviço.

Aviso (não é pergunta): se tiveres uma categoria com `/ . # $ [ ]` no nome, renomeia-a em Definições, Categorias. Desde a P7c, até lá não se lhe muda teto, ícone nem cor, na web e na nativa (antes, o teto era gravado no sítio errado sem aviso). Uma conta onde isso já aconteceu pode ter `orcamentos/Casa` com um objeto dentro em vez de um número; não se verificou se o cálculo do orçamento aguenta isso.

Também por decidir: a ligação automática TVDE Pro → FinApp e a recarga da frota movida passar a contar na fatura (recomendo manter, é o que a web faz).
