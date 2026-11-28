# Verificação e proteção das regras de revisão

Como o repositório garante que uma mudança não edita as verificações que a julgam. O GitHub Free não tem proteção de ramo e a FinApp não usa PRs (tudo vai direto para a main), por isso a garantia é um job do CI que olha para cada push.

- **Lista:** `.github/verificacoes-protegidas.txt` (CI, configs do ESLint, Vitest e Jest, tsconfig, Prettier, a skill `verify`, o `.claude/settings.json`). Caminhos a partir da raiz; uma linha a acabar em `/` é uma pasta; `*` vale qualquer texto.
- **No CI** (`.github/workflows/guarda-verificacoes.yml`, em `push` para a main): compara o commit anterior ao push com o novo. Falha se o push alterar um ficheiro da lista ou acrescentar a um ficheiro de teste `.skip`, `.only`, `.todo`, `xit`, `retryTimes`, `retry:`, `waitForTimeout`, `sleep(` ou uma espera com `setTimeout`. Nada do push é executado: só se lê a lista de ficheiros e o diff. A lista usada é a do commit anterior, para um push não a encolher.
- **Só o Gabriel muda a lista ou as verificações**, à mão. Nesse push a guarda fica vermelha: é o sinal esperado, e o push seguinte já compara com a versão nova.

## Limites

- Em `push`, o GitHub corre a versão do job que vem no próprio push: quem mexe no job pode enfraquecê-lo nesse push (a alteração ainda aparece como erro, porque o ficheiro está na lista). Sem proteção de ramo, um check vermelho não impede nada: a regra é não deixar a main com a guarda vermelha sem explicação.
- O push que cria a lista não é julgado: antes dele a lista não existia.
- Não há hook no Claude (o `.claude/settings.json` só entra com o Gabriel presente).
- A guarda só olha para linhas acrescentadas; os testes já existentes não contam.

## Skill `verify`

`.claude/skills/verify/SKILL.md`: ordem das verificações na raiz e em `movel/`, no máximo 3 rondas de correção e nenhuma tolerância a testes instáveis. Sem smoke test no simulador por agora.
