# Política de privacidade da FinApp

> Versão publicada em `public/privacidade.html` (servida pela Vercel em `/privacidade.html`) a 28/11/2026, para a versão 1.0 grátis. Se mudar aqui, mudar também na página e a data.

Última atualização: 28 de novembro de 2026

A FinApp é uma aplicação de finanças pessoais. Esta página explica que dados guarda, onde, quem os vê e como os apagar.

## 1. Que dados a FinApp guarda

Só o que escreve ou escolhe na app, ligado à sua conta:

- **Conta:** o e-mail e a senha de entrada (a senha fica com o serviço de autenticação do Google/Firebase; a FinApp nunca a vê nem a guarda) e um identificador interno da conta.
- **Perfil:** o nome (opcional) e a foto de perfil (opcional, reduzida no próprio telemóvel antes de ser guardada).
- **Finanças:** receitas, despesas e transferências (valor, data, descrição, categoria), contas e cartões, faturas e parcelas, despesas fixas, orçamento e metas, fundos.
- **Veículo e TVDE:** abastecimentos, despesas e quilómetros do veículo, semanas de TVDE e respetivos valores.
- **Preferências:** tema, cores, módulos ligados, modo discreto, moeda e início da semana.
- **Erros técnicos:** quando a app falha, guarda na sua conta um registo com a mensagem do erro, a pilha técnica (o rasto que diz em que parte do código falhou), o ecrã em que estava e a hora, no máximo 30 registos e durante 14 dias. Está ligado à sua conta e só ela o lê. Nada é filtrado automaticamente, por isso a mensagem pode, em casos raros, conter um texto que estava no ecrã no momento da falha. Não é enviado a nenhum serviço de análise e apaga-se com a conta.

A FinApp **não** usa a localização, a câmara, o microfone, os contactos nem a lista de fotos inteira: só abre a galeria quando escolhe a foto de perfil, e só vê a foto que escolher. Não tem publicidade, não tem análise de utilização e **não faz rastreio**.

## 2. Onde ficam guardados

- **Na nuvem:** no Firebase (Google), na Realtime Database da FinApp, que fica na Europa (região `europe-west1`, Bélgica; é o que consta da configuração da app). A autenticação (e-mail e senha) é tratada pelo Firebase Authentication, também do Google.
- **No telemóvel:** uma cópia da sua conta para a app abrir sem rede, a sessão iniciada e uma «caixa de saída» com os registos que ainda não chegaram ao servidor. Ficam na pasta privada da app, protegidos pela proteção normal do iOS (código do telemóvel). Não estão cifrados além disso. Quando termina a sessão, a cópia da conta e a sessão apagam-se do telemóvel; os registos por enviar ficam, para não os perder, e apagam-se ao apagar a conta.
- **Ficheiros que cria:** o backup que exporta é um ficheiro seu, que guarda onde escolher. Fica, durante a partilha, numa pasta temporária da app.

## 3. Quem vê os seus dados

Só o próprio utilizador. As regras da base de dados deixam ler e escrever os dados de uma conta apenas à própria conta com sessão iniciada. A FinApp não vende nem partilha os seus dados com terceiros e não os usa para publicidade. Quem administra o projeto Firebase da FinApp tem, tecnicamente, acesso à base de dados, como em qualquer serviço na nuvem; não a consulta, a não ser para resolver um problema que o utilizador tenha pedido.

## 4. Inteligência artificial

O Copiloto da app funciona no telemóvel, com contas feitas no próprio aparelho. A FinApp não envia os seus dados a nenhum serviço de inteligência artificial. Se isso mudar, esta política muda antes e a app pede o seu consentimento.

## 5. Como apagar a sua conta e os seus dados

Dentro da app: toque na foto ou na inicial do perfil, no topo do ecrã, abra **Minha conta** e escolha **Apagar a conta**. Escreva a senha para confirmar. É irreversível: apaga a conta de entrada e **todos** os dados guardados nela (finanças, veículo, TVDE, preferências, registos de erros e a cópia de segurança do backup), e limpa o telemóvel, incluindo os registos por enviar. Quem quiser guardar uma cópia exporta o backup antes (Definições, Backup).

Se não conseguir entrar, escreva para gc982020@gmail.com e a conta é apagada a pedido.

## 6. Os seus direitos

Pode ver os seus dados na própria app, corrigi-los, exportá-los (backup) e apagá-los. Pode pedir informações ou apresentar uma queixa em gc982020@gmail.com. Na União Europeia tem ainda direito a reclamar junto da autoridade de proteção de dados do seu país.

## 7. Crianças

A FinApp não é dirigida a crianças e não recolhe dados de propósito de menores.

## 8. Alterações

Se esta política mudar, a data de cima muda e, havendo alteração importante, a app avisa.

## 9. Contacto

gc982020@gmail.com
