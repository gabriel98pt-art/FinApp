# FinApp 1.0 grátis: o que falta para estar completa

Feito a 28/11/2026 a partir de uma análise do `finapp-advisor` (comparando com a Meu TVDE / TVDE Pro, quase pronta para a loja) revista por um council de três ângulos: revisor da Apple, utilizador novo, riscos de dados e custos. As regras da Apple citadas são conhecimento geral, não reverificadas. Atualizado a 29/11/2026.

**Já feito:** política de privacidade e página de suporte no ar (conferido a 29/11, as duas respondem), ligadas em Definições › Sobre; criar conta dentro da app com aviso da política (A1); conta nova vazia conferida ecrã a ecrã (A2); versão em Definições › Sobre (C1); TVDE fora da nativa e Veículo desligado numa conta nova (C3); ecrã de arranque com logótipo (C4); barra de estado legível no login (C5); apagar conta dentro da app; conta de demonstração com dados inventados; modo demo para capturas; nota de revisão em inglês; arquivo de produção da compilação 2 conferido; PT-BR; caixa de saída separada por conta; Copiloto sem envio para IA. Da 1.1, já feito: olho da senha, Minha conta e Apagar conta nas Definições, Adicionar conta no Cartões vazio, e-mails do Firebase no idioma da app.

## A. Sem isto não se envia ou é rejeitada

| #   | Tópico                                                                                                                                                                                                                                                                                                                                                              | Tamanho | De quem                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | -------------------------- |
| A5  | ✅ Feito a 29/11 no simulador: conta descartável com mais de 6 min de sessão, apagada pela app; sumiu do login e do banco, e reabrir a app não a recriou. O «+» que parecia falhar ao 1.º toque depois de entrar era o aviso «Salvar Senha?» do iOS (invisível nas capturas do simulador); não é defeito. O aviso de apagar deixou de falar em TVDE (compilação 4). | Pequeno | Claude (com OK)            |
| A6  | ✅ Feito a 29/11: rótulos de privacidade publicados (7 tipos, sem rastreio) e URL da política.                                                                                                                                                                                                                                                                      | Pequeno | Gabriel (conta Apple)      |
| A7  | Compilação 5 (nome Control Fin, português declarado, sem atualizações pela internet, sem Meu TVDE no Importar) feita a 30/11, conferida e instalada no iPhone por Wi-Fi. **Falta enviá-la ao App Store Connect**: o Xcode perdeu a conta Apple (Gabriel volta a entrar em Xcode › Settings › Accounts) e ligá-la à versão 1.0 no lugar da 4.                        | Pequeno | Claude                     |
| A8  | Capturas novas feitas a 30/11 com a compilação 5 (6 pt-BR e 6 pt-PT, Cartão principal em vez de Visa), em `movel/build/capturas-loja/v5-media-BR` e `v5-media-PT` (1206×2622). **Falta trocá-las na ficha** (precisa do Chrome ligado ou do Gabriel a arrastar).                                                                                                    | Pequeno | Claude                     |
| A9  | Ficha com o nome «Control Fin: Gestão Financeira», textos, palavras-chave e nota novos (30/11); conta de revisão com os dados das capturas, Veículo e dezembro. Lançamento manual. Falta: compilação 5 ligada, capturas novas, política nova no ar (push com OK do Gabriel), e «Adicionar para revisão» com o OK dele.                                              | Médio   | Gabriel (conta Apple paga) |

## B. Antes de abrir a estranhos

| #   | Tópico                                                                                                                                                                                   | Tamanho | De quem                    |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | -------------------------- |
| B1  | **Limites de tamanho nas regras do banco** (`.validate`), para uma conta abusiva não esgotar a quota de todos. Hoje só há um. Cuidado com contas antigas (`migracoes.md`).               | Médio   | Claude (advisor decide)    |
| B2  | ✅ Feito a 29/11: plano Spark (grátis, sem alerta de gastos possível nem preciso); chave do Firebase só com login (2 APIs), testada.                                                     | Pequeno | Feito                      |
| B3  | ✅ Feito a 29/11: cópia da conta do Gabriel em Documentos › FinApp cópias (fora do git). Repetir antes de abrir ao público.                                                              | Pequeno | Feito                      |
| B4  | ✅ Feito a 30/11: compilação 4 instalada pelo TestFlight (grupo Equipa interna) no iPhone do Gabriel; conta e dados intactos, registar e apagar, modo avião e modo escuro sem problemas. | Médio   | Gabriel (conta Apple paga) |

## C. Qualidade mínima de uma 1.0

| #   | Tópico                                                                               | Tamanho | De quem |
| --- | ------------------------------------------------------------------------------------ | ------- | ------- |
| C2  | Explicar termos para quem chega: fatura, fecho, parcelas (o TVDE já saiu da nativa). | Pequeno | Claude  |

## D. Pode ficar para 1.1

Confirmação de e-mail; Entrar com Apple e com Google (têm de sair juntos); notificações push; ícones escuros e tingidos; relatório de falhas (bastam TestFlight e Xcode); link para Termos (vale o contrato padrão da Apple); Android; widget; Apple Pay.

## Ordem recomendada

1. C2 e B1, pelo `finapp-dev`.
2. A7 (compilação 3) e A8 (capturas).
3. B2 e B3 feitos a 29/11.
4. Com a conta Apple paga: B4 (TestFlight) e A5 (prova de apagar).
5. App Store Connect: A9 com A6, e enviar.

Nota: as páginas públicas já estão no ar, mas há cerca de 145 commits por enviar (push); um push também atualiza a web congelada.

## Plano da 1.1 (manual do Meu TVDE, decidido pelo advisor a 28/11/2026)

Feito antes do envio: nota de revisão em inglês, auditoria checklist-design de Login, Sign up, Resetting password, Empty State, Settings e Deleting account, e as correções simples (ajuda na senha, frase da recuperação, aviso ao apagar a conta, e-mails do Firebase em português).

Já feito a 28/11: verificações protegidas, atualizações pela internet (OTA) só na variante dev; desde 30/11 a versão da loja sai sem OTA, modo demo, design system por páginas e o agente do quadro.

Para depois do envio, por esta ordem:

1. Unslop e auditor de cara de IA e animação (Fable audita, advisor corta, finapp-dev aplica, revisor confere com capturas). O vidro + terracota fica.
2. Checklist-design completa (cerca de 50 listas, no máximo 2 auditores de cada vez).
3. Entrar com Apple e confirmação de e-mail só junto com Google. Face ID só com o OK do Gabriel (dependência nova). Termos e motivo de saída: não fazer.
