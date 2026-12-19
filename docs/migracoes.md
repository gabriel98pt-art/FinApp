# Migrações de dados

Escrito a partir da leitura do código. Se divergir do código, vale o código: corrija o documento.

A FinApp **não tem versão de esquema gravada na conta** e não tem passos de migração numerados (ao contrário da TVDE Pro). Os dados antigos tratam-se de duas formas: **normalização na leitura** e **migração preguiçosa na primeira escrita**. Este documento fixa as regras para quando o formato dos dados mudar, na app iOS e, no futuro, no Android.

## Como é hoje

- **Normalização na leitura** (nada é gravado de volta):
  - `normalizarConfig` (`services/cfgService.ts`): põe os valores por omissão campo a campo (`CONFIG_PADRAO`), limpa o que vem de uma base partilhada (nome, foto, `kpiDestaque`) e reconstrói a lista de contas e cartões (`instituicoes`).
  - `normalizarTvde` (`services/tvdeService.ts`): repõe mapas que o Realtime Database transforma em listas com buracos (`fixMapa`) e dá valores por omissão ao TVDE.
- **Migração preguiçosa de `instituicoes`:** uma conta antiga só tem os campos `contasCartoes`, `tipoCartao` e datas da fatura. Na leitura, a lista de instituições é **sintetizada em memória** (`instituicoesGravadas: false`). Só na primeira escrita real sobre contas ou cartões é que a árvore inteira é gravada (`patchInstituicoes`). Gravar só um ramo antes disso faria as outras contas desaparecerem da lista.
- **Backup** (`services/backupService.ts`): o ficheiro tem `versao: 1`; sem `versao` é aceite como 1; outra versão é recusada com mensagem. Antes de restaurar, os dados atuais vão para `_seguranca`; se essa cópia falhar, nada é sobrescrito.
- Campos antigos que já ninguém usa **ficam na conta**, ignorados (por exemplo `currency`, `fontesReceita`, `kpisMobile`). Não há lista completa deles (confirmar).

## A regra

**Cada passo de leitura tem de aceitar valores de formatos mais novos e ser idempotente.**

Como a versão não é gravada, uma conta antiga volta a passar por toda a normalização em cada leitura, já sobre dados escritos pela build atual. Se um passo antigo «limpa» um valor com a lista do seu tempo, apaga valores novos. Por isso:

- Os valores aceites de cada lista ou enum ficam num só sítio (constante exportada). Os passos usam essa constante em vez de escreverem os valores à mão.
- Um valor novo entra no tipo **e** na constante. Se faltar, o typecheck deve falhar.
- Ler duas vezes dá o mesmo que ler uma.
- **Nunca gravar durante a leitura.** Escrever ao ler muda o comportamento e arrisca a conta real (duas janelas abertas ao mesmo tempo disputariam a escrita). A migração acontece na primeira escrita real.
- **Nunca apagar dados da conta** numa migração. Campos obsoletos deixam de ser lidos; o que está no banco fica.
- Antes de mudar o formato de algo que já existe na conta: **backup** (a app já o faz) e um teste com uma conta no formato antigo.

## Mudança de cálculo sem migração: ciclo da fatura (03/12/2026)

`cicloDaFatura` passou a cobrir o ciclo do próprio mês nos cartões com vencimento depois do fecho, mas só a partir de `MES_CORTE_CICLO_CERTO` (`2026-12`, `utils/cartoes-e-parcelas/fatura.ts`). O corte é fixo no código e igual para todos: não há campo novo, nada se grava e nada se migra. Faturas, pagamentos (`faturasPagas`, `fatMes`), ajustes manuais, `pagoPorMes="fatura"` e espelhos `parc` de nov/2026 para trás mantêm o mesmo ciclo e o mesmo valor. Consequência aceite: nesses cartões o ciclo de nov/2026 (compras de 3/10 a 2/11, por exemplo com fecho dia 2) não é cobrado por nenhuma fatura. Se o corte mudar, as faturas já gravadas mudam de ciclo: não o mexer sem este cuidado.

## Contagem pela fatura paga (v1.2.0, 19/12/2026)

«Pago» e «A pagar» **derivam-se** dos dados que já existiam mais `cfg.faturasPagas`; nenhum lançamento antigo é reescrito. Campos novos, todos opcionais (a versão anterior ignora-os): `juros`, `automatico` e `migracao` no pagamento; `cfg.faturasAdiadas`, `cfg.debitoAutomaticoFatura`, `cfg.debitoFalhado`, `cfg.contagemPorFatura`; `debitoFalhado` em fixas e parcelas.

- **Cópia de segurança:** `users/{uid}/_seguranca/antesDaContagemV120` (`services/contagemService.ts`). Grava-se uma vez, na primeira abertura, antes de qualquer escrita da versão nova, e nunca por cima. Fica até a conta ser apagada. A própria pessoa repõe em Definições > Backup, uma só vez (`repostaEm`): uma segunda reposição escreveria por cima da cópia de «desfazer restauração». Conta sem nada no cartão recebe logo `cfg/contagemPorFatura`, sem cópia nem aviso. Nos cartões que vencem depois de fechar, o ciclo de nov/2026 entra na fatura de nov/2026 (`ciclosDaFatura`).
- **Ao repor:** o estado atual, com o que se registou depois da mudança, vai para a cópia de «desfazer restauração» e só depois `fin_v5` é substituído. Esses registos saem da app até se desfazer a restauração.
- **Repetir é seguro:** os pagamentos confirmados (`mig_<cartão>_<mês>`) e os do débito automático (`auto_<cartão>_<mês>`) têm id fixo, e uma fatura sem saldo em aberto não recebe outro.
- **Saldos:** um pagamento confirmado na migração não tem conta de origem, por isso não mexe no saldo de nenhuma conta.
- **Publicar as regras** (`firebase deploy --only database`) antes de sair a versão: o nó da cópia é novo.

## Para uma mudança de formato

1. Escrever o tipo novo e a constante dos valores aceites.
2. Normalizar na leitura: o formato antigo continua a funcionar (valor por omissão ou conversão em memória).
3. Escrever só o formato novo, e só quando o utilizador gravar algo.
4. Teste com um estado antigo, um estado novo e a leitura repetida.
5. Registar no `HISTORICO.md` e neste documento.

**Nós novos e regras do banco (B1).** Um domínio ou nó novo logo abaixo de `fin_v5`, de `users/{uid}` ou de `_seguranca` tem de entrar primeiro em `database.rules.json`, e as regras têm de ser publicadas antes de sair a versão que o grava. Senão, as gravações são recusadas. O mesmo vale para textos com mais de 4000 caracteres ou registos com mais de 10 níveis em `fin_v5`. Ver `docs/planos/b1-regras-banco.md`.

**Agendadas (F5, 03/12/2026).** `fin_v5/agendadas` é um nó novo só da nativa: a regra está em `database.rules.json` e tem de ser publicada (`firebase deploy --only database`) antes de a versão que o grava sair. A web nunca o lê nem o escreve, e a normalização da `cfg` não lhe toca. O backup e o restauro levam-no (copiam `fin_v5` inteiro); o desfazer não lhe toca. Sem migração: ao ler, `agendadasDoBanco` ignora o que não tem a forma certa, sem apagar nada.

## Pacotes guardados na caixa de saída (app nativa)

A caixa de saída (`docs/movel.md`) guarda pacotes de escrita no telemóvel e pode reenviá-los horas ou dias depois, até depois de uma versão nova da app. Por isso:

- Um pacote é uma lista de valores absolutos por caminho (reenviar é idempotente) e usa o formato da versão que o criou. Uma mudança de formato que quebre a leitura de campos antigos tem de ser lida na leitura (como todas as migrações), nunca exigir reescrever pacotes pendentes.
- Nunca se reescreve nem se apaga um pacote pendente ou em quarentena numa migração. A quarentena é dado do utilizador.
- A fila e a quarentena são por conta; migrar a conta A não toca nos pacotes da B.
- Dois aparelhos com a mesma conta: a última escrita a chegar ao servidor ganha, também para um pacote antigo reenviado tarde.

## Corrigir dados reais da conta

Quando uma correção na conta real se baseia em emails, faturas ou extratos:

- Ler todas as mensagens de cada conversa do email, não só a primeira. Duas faturas parecidas só são repetidas se a hora, o número e o valor coincidirem.
- Procurar também pelo valor exato (por exemplo «8,45») e pela data, com um dia de margem, e não só pelo remetente. Dizer quantos emails foram lidos.
- «Não encontrei fatura» nunca é «não existe». Propor apagar só depois de duas procuras diferentes sem resultado, mostrando a prova. Um registo com dados errados corrige-se, não se apaga; apagar fica para o fim, um registo de cada vez.
- Os números mostrados antes de aplicar saem de uma contagem feita por script, com a lista ao lado. Antes de dizer o que uma fatura traz ou não traz, abrir uma e confirmar.
- Cópia de segurança antes, confirmar que a conta não mudou desde a cópia, uma só escrita, e reler no fim.

Porquê: a 29/11/2026 um carregamento real de 8,45 € foi apagado porque a segunda fatura do dia estava na mesma conversa do email e não foi lida.

## Android

Os dados vivem no Firebase, por isso a app Android lê os mesmos dados. Qualquer migração tem de funcionar para quem ainda usa a versão antiga da app no iPhone: nunca gravar um formato que a versão anterior não saiba ler.
