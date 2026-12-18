# Lançamento nas lojas: checklist

Modelo copiado da TVDE Pro (10/11/2026) e adaptado; passado para a app nativa (`movel/`, Expo) em 12/11/2026. Nada disto está feito, salvo onde indicado. A FinApp vai a iOS primeiro e a Android depois; os itens marcados **[iOS]** não se aplicam ao Android.

Estado verificado no código: bundle `com.gabriel98pt.finapp` (a variante dev é `.dev`), versão `0.1.0` em `movel/app.config.ts` (passa a `1.0.0`, compilação 1, na P14), **só iPhone** (`supportsTablet: false`: sem capturas nem revisão de iPad), apagar conta dentro da app (nativa: `movel/ecras/conta/FolhaApagarConta.tsx`; web: `src/pages/conta/FolhaConta.tsx`), backup e escolha de ficheiros pelo seletor do sistema. A nativa compila e arquiva localmente com `xcodebuild`, sem conta Expo nem EAS (decidido; EAS só se o arquivo local falhar). Os textos e materiais estão em `docs/loja/` (rascunhos, nada publicado).

As regras das lojas abaixo são conhecimento geral e **não foram reverificadas**: confirmar nas App Store Review Guidelines e no App Store Connect antes de submeter.

## 1. Segurança do Firebase

- [x] Chave `apiKey`: restringida a 29/11/2026 às APIs Identity Toolkit e Token Service (eram 25); restrição de aplicação Nenhuma (o SDK JS na nativa não envia referer nem bundle id, e o Capacitor corre em `capacitor://localhost`). Testado depois de 5 minutos com conta descartável: criar conta, entrar, renovar sessão, esqueci a senha, trocar senha, ler dados, apagar conta; uma API retirada devolve 403. Para voltar atrás: repor as 25 APIs na chave «Browser key (auto created by Firebase)».
- [ ] `database.rules.json`: confirmar que só o dono lê e escreve e acrescentar `.validate` com limites de tamanho e forma por nó. Um `.validate` apertado demais pode rejeitar dados de contas antigas (ver `migracoes.md`).
- [ ] Firebase App Check em modo de monitorização primeiro, depois a impor.
- [x] Orçamento e alertas de custo no Google Cloud: não se aplica enquanto o projeto estiver no plano Spark (grátis, sem faturação; ao passar a quota o serviço para em vez de cobrar). Criar ao mudar para Blaze.
- [ ] Política de senhas e proteção contra enumeração de e-mails no Firebase Auth.
- [ ] `GEMINI_API_KEY` só no painel da Vercel; limitar uso da função `api/copiloto-ia.ts` por conta. A função já verifica o token do Firebase e conta 20 por dia no servidor, mas o contador `iaUso/{dia}` pode ser reposto pelo próprio dono (nota em `movel.md`, «Segurança antes dos testers»; fica para a P7f).

## 2. Requisitos da loja

- [ ] Política de privacidade publicada (URL) e ligada de dentro da app (hoje não há link; **só se põe o link na app depois de haver URL**). Rascunho feito em `docs/loja/politica-de-privacidade.md` (e-mail, nome, foto, finanças, onde ficam, quem vê, o que fica no telemóvel, apagar a conta; o capítulo da IA e o do widget e Apple Pay estão marcados «por decidir» e «quando existir»). Falta: revisão do Gabriel, URL e contacto (pergunta 67).
- [x] Declaração de criptografia: `ITSAppUsesNonExemptEncryption = false` (só HTTPS), em `movel/app.config.ts`, com teste.
- [x] Manifesto de privacidade (`PrivacyInfo.xcprivacy`) com os dados recolhidos, ligados à conta, só para o funcionamento da app e sem rastreio, em `movel/app.config.ts`, com teste. **Só entra no projeto no próximo `prebuild`**; conferir no arquivo da P14.
- [ ] Respostas de privacidade no App Store Connect: rascunho igual ao manifesto em `docs/loja/ficha-app-store.md`. O registo de erros técnicos (`erros_app`) está declarado como «outros dados de diagnóstico» (sete tipos).
- [x] Apagar a conta dentro da app: feito na web (Capacitor) e na nativa (P9i, `movel/ecras/conta/FolhaApagarConta.tsx`).
- [ ] Apagar a conta: **falta a prova real**. Na nativa está provado só por testes com o Firebase simulado (nenhuma conta foi apagada); apagar uma conta descartável do Gabriel a sério e ver o login e `users/{uid}` desaparecerem no servidor.
- [ ] Nota de revisão: texto final em inglês em `docs/loja/nota-para-a-revisao.md` (28/11/2026), pronto a colar no App Store Connect. Conta de revisão própria criada a 29/11/2026: um Gmail só para a revisão (o link de «Esqueci a senha» chega ao Gabriel), com cópia dos dados inventados da conta de teste; entrar e ler os dados testado. Credenciais só em `.claude/finapp-revisao-credentials.local`, fora do git. Falta o Gabriel pô-las nos campos de início de sessão do App Store Connect.
- [ ] Ícone 1024 px (`movel/assets/icon.png`, 1024×1024 sem transparência, verificado; falta o Gabriel confirmar que é o desenho final, pergunta 69), capturas para o tamanho exigido (guião em `docs/loja/guiao-das-capturas.md`; ainda por fazer, sem dados reais), descrição e palavras-chave (rascunho em `docs/loja/ficha-app-store.md`), categoria Finanças. **[iOS]**
- [ ] Permissões: a nativa só pede a galeria de fotos (`NSPhotoLibraryUsageDescription`, para a foto de perfil), sem câmara nem microfone. Conferir no Info.plist do arquivo. Se algum fluxo novo abrir a câmara, é preciso `NSCameraUsageDescription`. **[iOS]**
- [ ] Na compilação de produção não pode haver `NSLocalNetworkUsageDescription` nem `NSBonjourServices` (são do dev client). A configuração de origem ainda os traz, mas uma fase de compilação do `expo-dev-launcher` tira-os de qualquer compilação Release (visto na compilação Release do simulador). Repetir a conferência no arquivo da P14, com `/usr/libexec/PlistBuddy -c Print <arquivo>.xcarchive/Products/Applications/*.app/Info.plist | grep -E 'NSBonjourServices|NSLocalNetworkUsageDescription'`: tem de não imprimir nada. A fase «Strip Local Network Keys for Release» do projeto falha em silêncio (se não correr, as chaves ficam e a Apple pede a permissão de rede local a quem abre a app), por isso só a conferência no arquivo a prova. **[iOS]**
- [ ] **Variante de produção no arquivo:** o projeto iOS tem de ser refeito com `APP_VARIANT=production` antes de arquivar (`movel/ios` fica com `FinAppDev` depois de capturas com o modo demo). Conferir no arquivo: `"variante":"production"` em `EXConstants.bundle/app.config` e os dados do demo fora do `main.jsbundle`. Conferido a 28/11/2026 no arquivo da compilação 2.
- [ ] Versão e build: `1.0.0` e compilação 1 na P14; subir a compilação a cada envio. **[iOS]**
- [ ] Registo de falhas para os testers: sem Crashlytics nem Sentry por agora (pergunta 65); usar os relatórios do TestFlight e do Xcode.
- [ ] Textos dos App Intents (Atalhos): sem a palavra «Apple» nas descrições, senão o envio falha com o erro 90626 (aconteceu a 18/12/2026 na compilação 7; há teste em `movel/plugins/comAtalhoWallet.test.ts`).
- [ ] Depois do upload, «EXPORT SUCCEEDED» não chega: esperar o processamento e confirmar em App Store Connect (API `/v1/apps/{id}/buildUploads`) que o envio não ficou FAILED.
- [ ] TestFlight interno (só o Gabriel) antes do externo.
- [ ] Android: projeto Android da app nativa (Expo), ícones adaptativos, ficha da Play Store e formulário de segurança de dados. Ainda não existe.

## 3. Qualidade antes de enviar

- [ ] `npm test`, `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm run build` verdes na raiz; em `movel/`, `npm run lint`, `npm run typecheck`, `npm test` e `npx expo export --platform ios`.
- [ ] `npm audit --omit=dev` revisto (relatório em `movel.md`, «Segurança antes dos testers»; sem `audit fix`).
- [ ] Instalar no iPhone físico (`ios-e-deploy.md` para a Capacitor, `movel.md` para a nativa) e percorrer: cadastro, lançamento, cartão e fatura, parcelas, importação, planeamento, TVDE, veículo, tema escuro, sem rede, apagar conta.
- [ ] Capturas de QA nunca no git (podem ter dados reais).

## 4. Depois do envio

- Decidir como ver erros de contas de outras pessoas (as regras só deixam o dono ler).
- Rever custos do Firebase e da IA na primeira semana.
