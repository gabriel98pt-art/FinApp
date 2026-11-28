---
name: verify
description: Verifica a FinApp de ponta a ponta antes de dar uma mudança por feita ou de fazer commit. Corre testes, lint, typecheck, formatação e build na raiz, e lint, tipos e testes na app nativa (`movel/`). Usar sempre antes de dar algo por feito, depois de corrigir falhas e quando o Gabriel pedir para verificar.
---

# Verificar a FinApp

Uma mudança só está pronta quando TUDO abaixo passa, com prova (saída dos comandos). Sem prova, não está feito.

## Regras que nunca se quebram

1. **Nunca editar as verificações.** Os ficheiros em `.github/verificacoes-protegidas.txt` (CI, ESLint, Vitest/Jest, tsconfig, Prettier, esta skill, a guarda) só o Gabriel muda, à mão. A guarda do CI (`.github/workflows/guarda-verificacoes.yml`) fica vermelha no push. Se uma verificação parece errada, parar e perguntar; nunca a mudar para passar.
2. **Teste instável: nunca saltar, repetir nem pôr esperas.** Proibido `it.skip`, `.only`, `xit`, `retryTimes`, `retry:`, `waitForTimeout`, `sleep`, e repetir a corrida até passar. Procurar a causa (relógio, ordem, estado partilhado, promessa por esperar) e corrigi-la no código ou no teste. Não achando a causa: parar e perguntar.
3. **No máximo 3 rondas de correção.** Ronda = ler o erro, corrigir, voltar a correr. À 3.ª falhada, parar, mostrar o log e o que já se tentou e esperar pelo Gabriel. O mesmo erro 2 vezes seguidas conta como ronda perdida.
4. **Só fazer commit com tudo verde**, e dizer no relatório o que foi corrido e o que não foi.

## Passo 1: raiz (por esta ordem, parar à primeira falha)

```bash
npx vitest run --reporter=dot --silent && npm run lint && npm run typecheck && npm run format:check && npm run build
```

## Passo 2: app nativa (`movel/`, a CI corre o mesmo)

Em série, um de cada vez (o jest com `-i` para não esgotar a máquina):

```bash
cd movel && npx eslint . && npx tsc --noEmit && npx jest --silent -i
```

Se a mudança só toca em `src/` ou só em `movel/`, pode saltar-se o outro passo; dizer no relatório porquê.

Sem smoke test no simulador por agora. A web (`src/`) está congelada: só se mexe lá com OK do Gabriel.

## Passo 3: relatório (máximo 10 linhas)

Por cada passo: comando, passou/falhou. Dizer o que NÃO foi verificado. Ronda de correção em que estás (0 a 3).
