# Lançamento nas lojas: checklist

Modelo copiado da TVDE Pro (10/11/2026) e adaptado. Nada disto está feito, salvo onde indicado. A FinApp vai a iOS primeiro e a Android depois; os itens marcados **[iOS]** não se aplicam ao Android.

Estado verificado no código: bundle `com.gabriel98pt.finapp`, versão `1.0` (build `1`), apagar conta dentro da app (`src/pages/conta/FolhaConta.tsx`), escolha de ficheiros por `<input type="file">` (importação de extratos e backup), `TARGETED_DEVICE_FAMILY = "1,2"` (iPhone e iPad: se só for iPhone no lançamento, mudar para `1` e evitar capturas e revisão de iPad).

As regras das lojas abaixo são conhecimento geral e **não foram reverificadas**: confirmar nas App Store Review Guidelines e no App Store Connect antes de submeter.

## 1. Segurança do Firebase

- [ ] Chave `apiKey`: restringir às APIs Identity Toolkit e Token Service; sem restrição de domínio (o Capacitor corre em `capacitor://localhost`). Testar login no iPhone e na web.
- [ ] `database.rules.json`: confirmar que só o dono lê e escreve e acrescentar `.validate` com limites de tamanho e forma por nó. Um `.validate` apertado demais pode rejeitar dados de contas antigas (ver `migracoes.md`).
- [ ] Firebase App Check em modo de monitorização primeiro, depois a impor.
- [ ] Orçamento e alertas de custo no Google Cloud.
- [ ] Política de senhas e proteção contra enumeração de e-mails no Firebase Auth.
- [ ] `GEMINI_API_KEY` só no painel da Vercel; limitar uso da função `api/copiloto-ia.ts` por conta.

## 2. Requisitos da loja

- [ ] Política de privacidade publicada (URL) e ligada de dentro da app (hoje não há link). Deve dizer que guarda e-mail, lançamentos, cartões e dados de veículo; onde ficam (Firebase); que o Copiloto envia dados à IA; como apagar a conta.
- [ ] Respostas de privacidade no App Store Connect (dados financeiros e de utilização, ligados à identidade).
- [x] Apagar a conta dentro da app: feito na web (Capacitor) e na nativa (P9i, `movel/ecras/conta/FolhaApagarConta.tsx`).
- [ ] Apagar a conta: **falta a prova real**. Na nativa está provado só por testes com o Firebase simulado (nenhuma conta foi apagada); apagar uma conta descartável do Gabriel a sério e ver o login e `users/{uid}` desaparecerem no servidor.
- [ ] Nota de revisão: como entrar e o que a app faz.
- [ ] Ícone 1024 px, capturas para os tamanhos exigidos (sem dados reais), descrição, categoria. **[iOS]**
- [ ] Permissões em `ios/App/App/Info.plist`: hoje não há textos de câmara nem fotos. Se algum fluxo abrir a câmara, é preciso `NSCameraUsageDescription`. **[iOS]**
- [ ] Versão e build: subir `CURRENT_PROJECT_VERSION` a cada envio. **[iOS]**
- [ ] Android: projeto Capacitor Android, ícones adaptativos, ficha da Play Store e formulário de segurança de dados. Ainda não existe.

## 3. Qualidade antes de enviar

- [ ] `npm test`, `npm run lint`, `npm run typecheck`, `npm run format:check`, `npm run build` verdes.
- [ ] Instalar no iPhone físico (`ios-e-deploy.md`) e percorrer: cadastro, lançamento, cartão e fatura, parcelas, importação, planeamento, TVDE, veículo, tema escuro, sem rede, apagar conta.
- [ ] Capturas de QA nunca no git (podem ter dados reais).

## 4. Depois do envio

- Decidir como ver erros de contas de outras pessoas (as regras só deixam o dono ler).
- Rever custos do Firebase e da IA na primeira semana.
