# Brief do advisor: preparação da loja e passagem de segurança, sem conta paga (12/11/2026)

O que se adianta da P14 (TestFlight) e da P15 (App Store) sem a conta Apple Developer validada, sem o iPhone e sem publicar nada. Regras comuns como em `briefs-p10-final.md` (sem push; commits locais por assunto; verificações verdes; só a conta de TESTE; capturas fora do git; sem dependências novas). Nada aqui publica, cria contas, mexe nas regras do Firebase em produção, nem decide preço ou o que é pago. Sem `prebuild` (a configuração final lê-se sem gerar o projeto). [G] = conhecimento geral, confirmar no primeiro passo. Perguntas novas ao Gabriel: 64 em diante.

## Ordem

1. **S (segurança e qualidade), antes da P13b** (pequena, sem disco).
2. **P13b** (`briefs-p13b.md`).
3. **L (textos e materiais da loja)**, só documentos e capturas.
4. **P11b passo 0** (`briefs-p11-p13.md`) só se, ao chegar aqui, houver pelo menos 7 GiB livres E a conta paga continuar por validar há mais de uns dias; parar no passo 0. **P12b espera pela conta paga** e pela forma como a Wallet entrega o cartão (pergunta 63d): sem toques nem Atalhos no simulador não se prova nada que valha o disco.

## S: passagem de segurança e qualidade da nativa

Já verificado pelo advisor (não repetir, só confirmar no fim): sem `console.log` no código da app (só em `movel/scripts/`); sem segredos no git além da configuração pública do Firebase (`src/services/firebaseConfig.ts`, pública por design); sem uid, e-mail nem UDID nos documentos; ATS sem cargas arbitrárias (`NSAllowsArbitraryLoads` falso); só a permissão da galeria (`app.config.ts`, com teste); o ecrã de prova e a vitrine só na variante dev (`movel/app/prova.tsx`); `movel/ios` e `movel/build` fora do git; a função da IA verifica o token do Firebase e conta 20 por dia no servidor (`api/copiloto-ia.ts:83`, `:130`).

1. **Auditoria de dependências:** `npm audit --omit=dev` na raiz e em `movel/`, SÓ relatório (nunca `audit fix`, nunca atualizar). Num relatório curto em `docs/movel.md` (secção nova «Segurança antes dos testers»): o que é alto ou crítico e chega ao código que corre na app; o resto só contado. O que pedir atualização vai para a lista do Gabriel.
2. **Teste estático sem `console.log`** em `movel/` (fora de `scripts/`, testes e `dev/`), ao jeito de `acessibilidadeEstatica.test.ts`. `console.warn` e `console.error` continuam permitidos (é por eles que os erros se veem).
3. **Configuração da loja em `app.config.ts`, com teste em `app.config.test.ts`:** (a) declaração de criptografia: só a do sistema (HTTPS), `ITSAppUsesNonExemptEncryption = false` [G: `ios.config.usesNonExemptEncryption`]; (b) manifesto de privacidade com os dados recolhidos [G: `ios.privacyManifests`]: e-mail, informação financeira, conteúdo do utilizador (foto de perfil), todos ligados à conta, para o funcionamento da app, sem rastreio (`NSPrivacyTracking` falso, sem domínios de rastreio); juntar, sem apagar, os motivos de API que o Expo já gera; (c) na variante de produção não pode haver `NSLocalNetworkUsageDescription` nem `NSBonjourServices` (são do dev client): conferir com `APP_VARIANT=production npx expo config --type introspect` [G], sem gerar o projeto; se aparecerem, dizê-lo (não remendar o Info.plist à mão). (d) Versão: fica `0.1.0` até à P14; nessa altura passa a `1.0.0` com número de compilação 1 (não mudar agora).
4. **Dados guardados no telemóvel:** confirmar e escrever em `docs/movel.md` o que fica no MMKV (espelhos da conta, caixa de saída, sessão do Firebase), que sai ao terminar a sessão e ao apagar a conta (os testes da P2 e da P9i), e que hoje não está cifrado para além da proteção do iOS. Cifrar é pergunta (64 em diante), não se faz agora.
5. **Regras do RTDB:** NÃO mexer. Escrever em `docs/movel.md` duas notas para o Gabriel: (a) só o dono lê e escreve, sem `.validate` além do contador da IA; (b) o contador `iaUso/{dia}` aceita qualquer número ≥ 0 escrito pelo próprio dono, por isso quem souber pode repor a sua cota (custo da IA; entra na P7f).

**Testes e mutações:** pôr um `console.log` num ecrã parte o teste 2; tirar a declaração de criptografia ou o manifesto parte o `app.config.test.ts`.

## L: textos e materiais da loja (sem publicar)

Pasta nova `docs/loja/` (só texto; sem dados reais, sem e-mail nem nome do Gabriel: usar `<contacto>`):

1. **`politica-de-privacidade.md`, rascunho em PT-PT:** o que se guarda (e-mail, nome, foto, lançamentos, contas e cartões, fundos, veículo, TVDE), onde (Firebase, Google, na UE ou não: confirmar a região da base de dados na configuração pública e não adivinhar), quem vê (só o dono), o que fica no telemóvel, o widget e o Apple Pay quando existirem (marcado «quando existir»), a IA como capítulo à parte com «por decidir» (P7f, perguntas 21 e 22), como apagar a conta (Definições, Minha conta) e o que se apaga. No topo: RASCUNHO, não publicado.
2. **`ficha-app-store.md`:** nome e subtítulo propostos, descrição curta e longa, palavras-chave, categoria (Finanças), classificação etária, URL de suporte e de privacidade (`<por publicar>`), e as respostas do questionário de privacidade do App Store Connect iguais ao manifesto do item S3. Preço e o que é pago: «por decidir» (pergunta 15).
3. **Nota para a revisão da Apple:** o que a app faz, que é preciso conta (e-mail e senha), que há conta de demonstração `<por criar pelo Gabriel>`, onde está apagar a conta.
4. **Capturas de ecrã:** guião (6 ecrãs: Início, Registo rápido, Cartões, Planeamento, Análise, Veículo), feitas no simulador do maior iPhone exigido [G: 6,9 polegadas; confirmar] com a conta de TESTE e dados de exemplo inventados, barra de estado limpa (`xcrun simctl status_bar override`), claro; guardadas em `movel/build/capturas-loja/` (fora do git). Antes, ver se os dados da conta de teste parecem reais; se parecerem, não capturar e pôr na lista. Só se houver 5 GiB livres (reaproveitar a compilação do `dd-sim`, sem compilar outra).
5. **Ícone:** `movel/assets/icon.png` já tem 1024×1024 sem transparência (verificado); só confirmar que é o desenho final (pergunta).
6. **Atualizar `docs/lancamento-app-store.md` para a nativa:** hoje fala da Capacitor (`ios/App/App/Info.plist`, `TARGETED_DEVICE_FAMILY = "1,2"`); passar a apontar para `movel/` (iPhone só, `supportsTablet: false`), marcar o que S e L deixaram feito e acrescentar: link da política dentro da app (depois de haver URL), registo de falhas para os testers, TestFlight interno antes do externo.

**Decisão do advisor:** a P14 compila e arquiva localmente com `xcodebuild` (as mesmas ferramentas de hoje, sem conta Expo nem EAS); EAS só se o arquivo local falhar. Fica na lista como decidido.

**Critérios de «feito»:** verificações verdes; testes e mutações de S; `docs/loja/` com os 3 textos; `lancamento-app-store.md` atualizado; `docs/README.md` com a pasta nova; `HISTORICO.md`; `PENDENCIAS.md` com o que fica para o Gabriel.

**NÃO fazer:** publicar a política ou mudar o site; criar contas (demonstração, Expo, App Store Connect); mexer nas regras do Firebase ou na consola do Google; `npm audit fix` ou atualizar pacotes; `prebuild`; escrever preço ou divisão pago/gratuito; pôr o link da política na app antes de haver URL.
