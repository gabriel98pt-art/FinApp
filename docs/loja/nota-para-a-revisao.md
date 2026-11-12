# Nota para a revisão da Apple (rascunho)

> **RASCUNHO, NÃO ENVIADO.** Vai no campo «Notas da revisão» do App Store Connect. A conta de demonstração ainda não existe: `<por criar pelo Gabriel>` (pergunta 68). A conta e a senha escrevem-se só no App Store Connect, nunca no git.

**O que a app faz.** A FinApp é uma app de finanças pessoais: registo de receitas e despesas, cartões e faturas, parcelas, planeamento (orçamento e fundos), análise e acompanhamento do veículo e de semanas de TVDE. Não vende nada, não tem anúncios nem compras na app e não faz rastreio.

**Precisa de conta.** A app abre num ecrã de entrada com e-mail e senha (Firebase Authentication). Para a revisão, use a conta de demonstração:

- E-mail: `<por criar pelo Gabriel>`
- Senha: `<por criar pelo Gabriel>`

A conta tem dados de exemplo inventados. Não há registo de contas dentro da app.

**Onde se apaga a conta (diretriz 5.1.1(v)).** Toque na foto ou na inicial do perfil, no topo do ecrã, abra «Minha conta» e escolha «Apagar a conta» (a vermelho, no fim). A app pede a senha e apaga a conta e todos os dados. Se a revisão apagar a conta de demonstração, escreva para `<contacto>` para a repor.

**Dados e privacidade.** Os dados ficam na conta do utilizador e só ele os lê. Declarados no manifesto de privacidade, todos ligados à conta e só para o funcionamento da app: e-mail, nome, identificador da conta, informação financeira, foto de perfil, outro conteúdo escrito pelo utilizador e outros dados de diagnóstico (o registo dos erros da app, na própria conta). Sem rastreio.

**Permissões.** Só a galeria de fotos, quando se escolhe a foto de perfil. Não pede localização, câmara nem notificações.

**Rede.** Os dados vivem no Firebase (Europa). Sem rede a app abre com a última cópia e envia os registos quando a ligação volta.

**Inteligência artificial.** `<por decidir>` (fase P7f). Nesta versão, o Copiloto corre no telemóvel e não envia dados.

**Contacto para a revisão:** `<contacto>`
