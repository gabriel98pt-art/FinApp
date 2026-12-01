# FinApp 1.0 grátis: o que falta para estar completa

Feito a 28/11/2026 a partir de uma análise do `finapp-advisor` (comparando com a Meu TVDE / TVDE Pro, quase pronta para a loja) revista por um council de três ângulos: revisor da Apple, utilizador novo, riscos de dados e custos. As regras da Apple citadas são conhecimento geral, não reverificadas. Atualizado a 01/12/2026.

**Já feito:** versão 1.0 (compilação 5, a app nativa) aprovada pela Apple e lançada pela API a 01/12, a pedido do Gabriel, com o estado READY_FOR_DISTRIBUTION; só para iPhone, com as opções dos Macs com Apple Silicon e do Vision Pro desligadas (recomendação unânime do advisor, do Fable e do council); antes de lançar, páginas de privacidade e suporte conferidas com Control Fin e cópia da conta repetida (B3, 01/12); política de privacidade e página de suporte no ar (conferido a 29/11, as duas respondem), ligadas em Definições › Sobre; criar conta dentro da app com aviso da política (A1); conta nova vazia conferida ecrã a ecrã (A2); prova de apagar a conta a sério (A5); rótulos de privacidade publicados (A6); compilação 5 enviada com a chave da API (o Gabriel já não precisa de entrar no Xcode), válida e ligada à versão 1.0 no lugar da 4 (A7, 30/11); capturas novas na ficha, 6 pt-BR e 6 pt-PT por ordem, com as antigas guardadas em `movel/build/capturas-loja/media-BR` e `media-PT` (A8, 30/11); plano Spark e chave do Firebase só com login (B2); cópia da conta do Gabriel fora do git (B3); compilação 4 testada pelo TestFlight no iPhone (B4); versão em Definições › Sobre (C1); TVDE fora da nativa e Veículo desligado numa conta nova (C3); ecrã de arranque com logótipo (C4); barra de estado legível no login (C5); apagar conta dentro da app; conta de demonstração com dados inventados; modo demo para capturas; nota de revisão em inglês; arquivo de produção da compilação 2 conferido; PT-BR; caixa de saída separada por conta; Copiloto da nativa sem envio para IA. Da 1.1, já feito: olho da senha, Minha conta e Apagar conta nas Definições, Adicionar conta no Cartões vazio, e-mails do Firebase no idioma da app.

## A. Sem isto não se envia ou é rejeitada

Nada por fazer. O A9 ficou feito a 30/11/2026: o push 1 pôs no ar a política e o suporte com o nome Control Fin (CI verde, as duas páginas conferidas) e a versão 1.0 foi enviada para revisão pela chave da API às 14:36, com lançamento manual. A ficha pt-PT não tinha o link da política; ficou com o mesmo link da pt-BR.

## B. Antes de abrir a estranhos

| #   | Tópico                                                                                                                                                                                                                                 | Tamanho | De quem                                       |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | --------------------------------------------- |
| B1  | **Limites de tamanho nas regras do banco** (`.validate`), para uma conta abusiva não esgotar a quota de todos. Regras prontas no projeto, sem registo de publicação: a 1.0 saiu sem elas. Cuidado com contas antigas (`migracoes.md`). | Médio   | Claude (advisor decide), à espera de publicar |

## C. Qualidade mínima de uma 1.0

Nada por fazer. O C2 passou para a 1.0.1 (decisão do advisor a 30/11: uma compilação 6 à última hora atrasava o envio e arriscava o código).

## Para a 1.0.1 (compilação nova depois da aprovação)

Decidido pelo advisor a 30/11/2026, a partir da revisão antes do envio. A versão da loja já não se atualiza pela internet: tudo isto vai numa compilação nova, com nova revisão da Apple.

- Dividir uma prestação no cartão: em commits locais, revisto pelo finapp-revisor. Falta ligar a Impress de setembro e o monitor de novembro ao formato novo (OK do Gabriel) e instalar no iPhone.
- C2: explicar termos para quem chega (fatura, fecho, parcelas).
- Ecrã de entrada escuro mesmo com o telefone em claro.
- O tema arranca escuro em cada aparelho, por isso o revisor da Apple vê a app em escuro (as capturas são claras). Mudar o tema na conta não chega.
- Fonte de receita «TVDE» por omissão em contas novas (`src/constants/categorias.ts`; o `src/` está congelado).
- Teste completo no iPad: a app abre em janela de iPhone e a entrada aparece bem, o resto não foi visto.
- Capturas: «Alimentaç…» cortado e meio ecrã vazio (02 e 06).
- Esquema `exp+finapp` do dev client no Info.plist (inofensivo).
- Domínio próprio e e-mail de suporte (hoje Gmail pessoal e endereço da Vercel; ver as marcas registadas antes de comprar).

## D. Pode ficar para 1.1

Confirmação de e-mail; Entrar com Apple e com Google (têm de sair juntos); notificações push; ícones escuros e tingidos; relatório de falhas (bastam TestFlight e Xcode); link para Termos (vale o contrato padrão da Apple); Android; widget; Apple Pay.

## Ordem recomendada (plano do advisor, 30/11/2026)

Regra dos pushes (Gabriel e advisor, 30/11/2026): enquanto o repositório for público não há limite de número, mas cada push precisa do aval do advisor, no fim de um lote fechado. Sem o aval não há push, e o advisor pode mandar esperar por mais trabalho para juntar tudo num só push (nada de commit, push, commit, push). Antes de cada push passa na máquina o mesmo que a CI corre (as 4 verificações, os testes e o export do `movel/`) e a procura de segredos nos commits novos, com o git sem alterações por guardar. Depois de cada push, confirmar que a CI ficou verde e que `privacidade.html` e `suporte.html` abrem em produção. Enquanto a Apple revê, não se envia nada que mexa em `public/privacidade.html`, `public/suporte.html`, `vercel.json`, `api/`, nas dependências ou na configuração do build (`package.json`, `vite.config`); se o deploy da Vercel falhar, volta-se logo ao deploy anterior. O repositório é público, por isso a CI da FinApp não gasta os $5 por mês do GitHub (os gastos vêm dos repositórios privados).

1. Feito a 30/11. Claude: verificação completa local, sem simulador (a do /verify, mais o `npm ci` e o export iOS do `movel/`, como na CI). Depois, com OK do Gabriel, o push 1 (mais de 170 commits; também atualiza a web congelada). Confirmar que a CI passou e que as duas páginas estão no ar.
2. Feito a 30/11. Claude, com OK do Gabriel: Adicionar para revisão, pela chave da API.
3. Durante a revisão, Claude: só a parte do B1 que não toca no Firebase. Feita a 30/11: as regras novas estão no projeto, por publicar, e a conta do Gabriel, os backups, a conta de teste e a de revisão passam nelas. Depois da aprovação e antes de Lançar: publicar as regras pela CLI do Firebase, correr a bateria REST com a conta de teste e voltar logo às anteriores se algo falhar. O B1 não trava a 1.0 (decisão do advisor a 30/11). Repetir a cópia da conta (B3). Sem push. O passo a passo está em `docs/planos/b1-regras-banco.md`.
4. Feito a 01/12. Claude, a pedido do Gabriel: Lançar pela API, só para iPhone (Mac e Vision Pro desligados).
5. Claude: lote da 1.0.1 em commits locais. O Gabriel decide o domínio e o e-mail de suporte e faz o teste no iPad, se não houver simulador. No fim vêm o push do lote, a compilação nova e, com OK, a revisão.
6. Gabriel, depois Claude: data de vencimento das parcelas (`PENDENCIAS.md`). À espera de o Gabriel explicar o que está errado.
7. Gabriel: rentabilização, uma assinatura dentro da app, a mesma em todos os aparelhos. À espera da decisão dele.

## Plano da 1.1 (manual do Meu TVDE, decidido pelo advisor a 28/11/2026)

Feito antes do envio: nota de revisão em inglês, auditoria checklist-design de Login, Sign up, Resetting password, Empty State, Settings e Deleting account, e as correções simples (ajuda na senha, frase da recuperação, aviso ao apagar a conta, e-mails do Firebase em português).

Já feito a 28/11: verificações protegidas, atualizações pela internet (OTA) só na variante dev; desde 30/11 a versão da loja sai sem OTA, modo demo, design system por páginas e o agente do quadro.

Para depois do envio, por esta ordem:

1. Unslop e auditor de cara de IA e animação (Fable audita, advisor corta, finapp-dev aplica, revisor confere com capturas). O vidro + terracota fica.
2. Checklist-design completa (cerca de 50 listas, no máximo 2 auditores de cada vez).
3. Entrar com Apple e confirmação de e-mail só junto com Google. Face ID só com o OK do Gabriel (dependência nova). Termos e motivo de saída: não fazer.
