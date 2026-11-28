# FinApp 1.0 grátis: o que falta para estar completa

Feito a 28/11/2026 a partir de uma análise do `finapp-advisor` (comparando com a Meu TVDE / TVDE Pro, quase pronta para a loja) revista por um council de três ângulos: revisor da Apple, utilizador novo, riscos de dados e custos. As regras da Apple citadas são conhecimento geral, não reverificadas.

**Já feito:** política de privacidade escrita (página `public/privacidade.html`, por publicar), link em Definições › Sobre, apagar conta dentro da app, conta de demonstração com dados inventados, arquivo 1.0.0 de produção conferido, PT-BR, caixa de saída separada por conta, Copiloto sem envio para IA.

## A. Sem isto não se envia ou é rejeitada

| #   | Tópico                                                                                                                                                                                                          | Tamanho | Reaproveitar da TVDE Pro               |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | -------------------------------------- |
| A1  | **Criar conta dentro da app.** Hoje só há Entrar e Esqueci a senha; quem vem da loja fica parado. Com aviso da política antes de criar.                                                                         | Médio   | `movel/conta/aceite.ts`, `ligacoes.ts` |
| A2  | **Primeira vez com conta vazia.** Percorrer as 9 abas com conta nova: estados vazios com uma frase e o próximo passo (criar o 1.º cartão, registar a 1.ª despesa). O revisor da Apple vai criar uma conta nova. | Médio   | —                                      |
| A3  | **Página de suporte pública** (campo obrigatório no App Store Connect).                                                                                                                                         | Pequeno | `public/suporte/index.html`            |
| A4  | **Publicar a política e o suporte.** Hoje exige push de ~323 commits que também atualiza a web congelada; ver o que toca em `src/` ou publicar as páginas à parte.                                              | Pequeno | —                                      |
| A5  | **Prova real do apagar conta:** conta descartável, esperar mais de 5 minutos (sessão antiga), apagar, confirmar que sumiu no Firebase e que a caixa de saída não a recria.                                      | Pequeno | (também falta lá)                      |
| A6  | **Rótulos de privacidade no App Store Connect** iguais ao manifesto e à política.                                                                                                                               | Pequeno | `docs/loja/`                           |

## B. Antes de abrir a estranhos

| #   | Tópico                                                                                                                                                      | Tamanho |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| B1  | **Limites de tamanho nas regras do banco** (`.validate`), para uma conta abusiva não esgotar a quota de todos. Cuidado com contas antigas (`migracoes.md`). | Médio   |
| B2  | **Proteções na consola:** alerta de gastos no Google Cloud, chave do Firebase só para login, ver o plano do Firebase. Só configuração.                      | Pequeno |
| B3  | **Cópia da conta do Gabriel** exportada e guardada fora da app antes de abrir ao público.                                                                   | Pequeno |
| B4  | **TestFlight interno** com a compilação de produção: criar conta, registar, cartão e fatura, importar, sem rede, escuro, apagar.                            | Médio   |

## C. Qualidade mínima de uma 1.0

| #   | Tópico                                                                                      | Tamanho |
| --- | ------------------------------------------------------------------------------------------- | ------- |
| C1  | Versão da app e e-mail de suporte em Definições › Sobre (TVDE: `movel/utils/versaoApp.ts`). | Pequeno |
| C2  | Explicar termos para quem chega: fatura, fecho, parcelas, TVDE (desconhecido no Brasil).    | Pequeno |
| C3  | Módulo Veículo desligado numa conta nova (hoje vem ligado; TVDE já vem desligado).          | Pequeno |
| C4  | Ecrã de arranque próprio com logótipo (TVDE: `movel/app.config.ts:7-9`).                    | Pequeno |
| C5  | Hora da barra de estado escura no ecrã de entrada (visto no simulador).                     | Pequeno |

## D. Pode ficar para 1.1

Confirmação de e-mail; Entrar com Apple e com Google (têm de sair juntos); notificações push; ícones escuros e tingidos; relatório de falhas (bastam TestFlight e Xcode); link para Termos (vale o contrato padrão da Apple); Android; widget; Apple Pay.

## Ordem recomendada

1. A1 e A2 juntos (criar conta e conta vazia), pelo `finapp-dev`.
2. A3, C1, C3, C5 (pequenos) e depois A4 (publicar).
3. B1 e B2, com B3 antes de abrir.
4. Compilação 2 no TestFlight (B4) e prova A5.
5. App Store Connect: criar a app, A6, capturas, nota de revisão, enviar.

## Plano da 1.1 (manual do Meu TVDE, decidido pelo advisor a 28/11/2026)

Feito antes do envio: nota de revisão em inglês, auditoria checklist-design de Login, Sign up, Resetting password, Empty State, Settings e Deleting account, e as correções simples (ajuda na senha, frase da recuperação, aviso ao apagar a conta, e-mails do Firebase em português).

Para depois do envio, por esta ordem:

1. Skill `verify` e proteção das verificações (lista protegida e job no CI em `push`). O hook em `.claude/settings.json` só com o Gabriel presente.
2. Atualizações OTA com fingerprint (`expo-updates`): auditoria de dependência antes; precisa de login do Gabriel na Expo e de prova no iPhone.
3. Unslop e auditor de cara de IA e animação (Fable audita, advisor corta, finapp-dev aplica, revisor confere com capturas). O vidro + terracota fica.
4. Checklist-design completa (cerca de 50 listas, no máximo 2 auditores de cada vez).
5. Modo demo para capturas (só `__DEV__` e variante dev, sem escrever no banco).
6. Design system por páginas em `docs/design-system/`, com teste que falha se faltar uma página.
7. Agente do quadro de lançamento.
8. Da auditoria: mostrar senha, botão no Cartões vazio para Contas e cartões, Minha conta em Definições e ligação para apagar a conta em Ajuda e suporte. Entrar com Apple e confirmação de e-mail só junto com Google. Face ID só com o OK do Gabriel (dependência nova). Termos e motivo de saída: não fazer.
