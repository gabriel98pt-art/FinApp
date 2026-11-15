# Quando voltares

Escrito a 12/11/2026. Lê de cima para baixo. Uma coisa de cada vez.

## O próximo passo

1. Responde à **decisão 1** (lá em baixo): como pomos a app nova no teu iPhone.
2. Depois disso, faz a **primeira sessão no iPhone** (secção 3), comigo ao lado.

---

## 1. Onde estamos (em 5 linhas)

1. A app nova (nativa) já faz quase tudo o que a web faz: registar, cartões e faturas, parcelas, importar extratos, planeamento, análise, Veículo, TVDE, definições e backup.
2. Tudo isso passou nos testes automáticos e foi visto no simulador do Mac (iPhone 17 e iPhone SE).
3. **Nunca foi tocada num iPhone a sério.** Toques, vibração, VoiceOver e teclado só se provam com o teu dedo.
4. O widget e o registo pelo Apple Pay têm só a parte de cálculo feita. Falta a parte do iPhone, que precisa da conta Apple paga.
5. Falta também: a IA do Copiloto, o TestFlight e a App Store. Esperam pelas tuas decisões e pela conta paga.

---

## 2. As 8 decisões que só tu podes tomar

Por ordem de importância. O número entre parênteses é a pergunta em `perguntas-ao-gabriel.md`.

1. **Instalar a app no iPhone (1).** A conta grátis só deixa 3 apps, e as 3 são a FinApp Capacitor, a TVDE Pro Capacitor (a antiga) e a TVDE Pro Dev (React Native). **A TVDE Pro Dev não se apaga (vai ser lançada primeiro).** A FinApp nativa (variante dev) seria a quarta. Duas saídas: esperar pela conta paga da Apple, ou libertar a vaga da TVDE Pro Capacitor, só depois de confirmares que não guarda nada só no aparelho. **Decides quando chegares a casa (15/11/2026).**
2. **Corrigir os defeitos da web que mexem nos teus dados reais (2, 33, 36, 6, 16).** Exemplos: pagamentos de fatura duplicados ao importar; despesa fixa contada duas vezes. **Recomendo: sim, numa fase só, provada primeiro na conta de teste.**
3. **O que é pago e o que é grátis (15).** Decide antes da IA do Copiloto e da loja. **Recomendo: decidir só a ideia geral agora; os detalhes depois do TestFlight.**
4. **A IA do Copiloto na loja (21, 22, 23, 74).** **Recomendo: sim, desligada até a pessoa aceitar, e pagar o Gemini** (no plano grátis a Google pode usar o que se envia).
5. **Política de privacidade e contacto (67, 68).** **Recomendo: uma página simples na Vercel, um e-mail só da FinApp, e uma conta de demonstração com dados inventados para a Apple.**
6. **Quatro interruptores na consola do Google e Firebase (73).** Só tu tens acesso. **Recomendo: ligar os quatro.** Leva uns 15 minutos, eu guio.
7. **Confirmar as decisões que tomei por ti (60, 61, 62, 63, 76).** Gestos, acessibilidade, widget, Apple Pay, polimento. **Recomendo: ler e dizer só o que queres mudar.**
8. **Cifrar os dados no telemóvel (64).** **Recomendo: não, por agora.** O iPhone já cifra tudo quando tem código.

---

## 3. A primeira sessão no iPhone

Usa **sempre a conta de teste**, nunca a tua conta real. Conta com 1 hora.

### Antes

1. Liga o iPhone ao Mac com o cabo e desbloqueia-o.
2. Diz-me «instala a nativa». Eu compilo e instalo (preciso de uns 7 GB livres no disco, ver secção 5).
3. Na primeira vez: Definições do iPhone, Geral, VPN e gestão de dispositivos, confiar no teu nome.
4. Entra com a conta de teste.

### O que testar, por esta ordem

1. **Toques:** regista uma despesa e uma receita. Abre e fecha folhas a arrastar. Muda de mês.
2. **Vibração:** sente-se ao mudar o mês, os interruptores e ao guardar. Não vibra ao rolar nem ao mudar de aba.
3. **Modo discreto:** liga-o em cada aba (Início, Despesas, Cartões, Veículo, TVDE). Vê se algo fica por cima de algo.
4. **VoiceOver:** liga-o (Definições, Acessibilidade). Percorre o Início e o registo. Ouve se cada botão diz o que faz.
5. **Letra grande:** põe a letra no máximo. Vê se algum texto fica cortado.
6. **PDF real:** importa um extrato teu de 13 páginas. Vê se a app não fecha. **Não confirmes a importação.**
7. **Link com a app fechada:** fecha a app de vez. Abre o link de registo (eu dou-to). Vê se abre a folha certa.
8. **Backup cruzado, só na conta de teste:** exporta na web e restaura na nativa. Depois o contrário. Os números têm de bater.

A lista completa está em `PENDENCIAS.md`, secções «P10», «P13a» e «P13b».

### Como me avisar do que falhou

Para cada falha, escreve 4 coisas curtas:

1. Em que ecrã estavas.
2. O que tocaste.
3. O que esperavas.
4. O que aconteceu.

Uma captura ajuda. Diz também se estava em claro ou escuro e com letra grande ou normal.

---

## 4. O que NÃO deves fazer sozinho

1. Testar a app nova na **tua conta real**. Primeiro na conta de teste, comigo.
2. Restaurar um backup ou usar «Repor os dados de antes» na conta real.
3. Usar «Apagar a conta» na app nova. Só com uma conta descartável e comigo.
4. Fazer push ou publicar no git. Eu preparo, tu dizes «pode».
5. Apagar apps do iPhone sem falarmos. A TVDE Pro Dev guarda dados no aparelho: vemos antes o que se perde.
6. Mexer na consola do Firebase (regras, chaves) sem mim.

---

## 5. O disco do Mac

Hoje: cerca de 9,5 GB livres. Instalar no iPhone pede mais uns 7 GB.

### O que ocupa mais

1. `movel/build/dd-sim`: 10 GB. É a compilação para o simulador. Refaz-se sozinha.
2. Simuladores do Xcode: 17 GB. Têm as apps e os dados de teste.
3. Caches do Xcode de outros projetos (DerivedData): 4 GB.

### O que se pode apagar com segurança (pergunta 75)

1. **Sim:** as caches dentro de `movel/build/dd-sim` (cerca de 3 GB). Só demora mais a próxima compilação.
2. **Sim, antes da primeira sessão no iPhone:** a pasta `movel/build/dd-sim` inteira (10 GB). Não vamos usar o simulador nessa fase.
3. **Não:** os simuladores, o DerivedData de outros projetos, as pastas `ios/`, `node_modules/` e qualquer dado da conta.

Basta dizeres «podes limpar o dd-sim». Eu faço e confirmo quanto ficou livre.
