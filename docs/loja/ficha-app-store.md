# Ficha da App Store (rascunho)

> **29/11/2026: rótulos de privacidade PUBLICADOS no App Store Connect; texto promocional, descrição, palavras-chave, URL de suporte e nota de revisão GUARDADOS na versão 1.0, em português do Brasil (a língua principal da ficha é pt-BR: «Registre», «celular», «planejamento», «quilômetros»). Os textos abaixo são a versão pt-PT de origem.** Antes: Textos propostos para o App Store Connect. Nada aqui foi submetido. Marcadores: `<por publicar>`, `<por decidir>`. Os limites de caracteres são conhecimento geral da Apple, [G]: confirmar no formulário.

## Identificação

- **Nome (30 máx.):** **Control Fin: Gestão Financeira** (30 caracteres, igual em pt-BR e pt-PT; decidido a 30/11/2026: o Gabriel escolheu a marca Control Fin porque já existe na loja a «FinApp - Finanças Pessoais», de outro programador, desde 2021; o advisor encurtou a parte descritiva para caber nos 30). No ecrã do iPhone a app chama-se Control Fin (compilação 5). App criada para iOS (a plataforma macOS também ficou criada, sem uso). SKU `finapp-ios`.
- **Subtítulo (30 máx.):** Despesas, cartões e faturas (28). O TVDE saiu da 1.0.
- **Identificador (bundle id):** `com.gabriel98pt.finapp`, o mesmo da versão Capacitor (a nativa entra por cima dela).
- **Categoria principal:** Finanças. Secundária: opcional (Produtividade).
- **Preço:** grátis na 1.0, sem compras na app.
- **Plataformas:** iPhone apenas (`supportsTablet: false`).

## Estado no App Store Connect (29/11/2026, decisões do advisor)

- Subtítulo, categorias (Finanças e Produtividade), direitos de conteúdo (sem conteúdo de terceiros) e classificação etária 4+ guardados.
- Copyright: «2026 Gabriel Castilho» (conta individual; o nome da app não pode ser titular).
- Preço: grátis (0) em todos os países.
- Disponível só em 7 países de língua portuguesa: Portugal, Brasil, Angola, Moçambique, Cabo Verde, Guiné-Bissau, São Tomé e Príncipe (Timor-Leste não existe na lista da Apple). Fica fora a China continental (exige avaliação de segurança e declaração de IA). Alargar depois é só marcar países.
- Macs com Apple silicon e Apple Vision Pro: desligados (nunca testados).
- Localização Português (Portugal) acrescentada: mesmo nome e subtítulo; texto promocional, descrição e palavras-chave em pt-PT (os textos abaixo), URL de suporte igual.
- Capturas: obrigatório «iPhone com Dynamic Island (tela média)» 1206×2622; as de 1320×2868 foram reduzidas com `sips` (proporção quase igual). pt-BR e pt-PT têm cada uma as suas 6 capturas; tela grande fica opcional e vazia.
- DSA (UE): declaração da conta ativa desde 22/11/2026 (vale para todas as apps). DAC7: «Informações ausentes» em Negócios › Conformidade, para o Gabriel ver.

## Texto promocional (170 máx.)

Registe despesas em segundos, veja o que falta pagar nos cartões e planeie o mês. Os seus dados ficam na sua conta, protegidos.

## Descrição

O Control Fin junta num só sítio as finanças do dia a dia.

REGISTO EM SEGUNDOS
Registe uma despesa ou uma receita em poucos toques, com valor, categoria, cartão e data. As compras a prestações e as despesas fixas ficam registadas mês a mês.

CARTÕES E FATURAS
Veja a fatura de cada cartão, o que já pagou e as parcelas que ainda faltam. Importe o extrato do banco e o Control Fin avisa dos lançamentos repetidos.

PLANEAMENTO
Defina tetos por categoria, acompanhe o orçamento do mês, crie fundos para os seus objetivos e veja quanto pode pôr de lado.

ANÁLISE
Para onde vai o dinheiro, mês a mês: categorias, receitas e taxa de poupança.

VEÍCULO
Abastecimentos, despesas fixas e quilómetros do carro, para saber quanto custa o carro por mês.

OS SEUS DADOS, PROTEGIDOS
Inicie sessão com e-mail e senha: os seus dados ficam na sua conta, protegidos, e não são vendidos nem partilhados. Funciona também sem rede: o que registar fica guardado no telemóvel e segue quando houver ligação. Modo discreto para esconder os valores. Exporte um backup quando quiser e apague a conta dentro da app.

Sem publicidade e sem rastreio.

## Palavras-chave (100 caracteres, separadas por vírgula, sem espaços)

controlo,financeiro,finanças,orçamento,parcelas,poupança,veículo,extrato,planeamento,gastos

(pt-BR: controle,financeiro,finanças,orçamento,parcelas,poupança,veículo,extrato,planejamento,gastos. Sem as palavras do subtítulo; «controle»/«controlo» porque «Control» não conta na pesquisa.)

(92 caracteres, conferir ao colar.)

## Endereços

- **Suporte:** https://finapp-brown.vercel.app/suporte.html (no ar desde 28/11/2026)
- **Privacidade:** https://finapp-brown.vercel.app/privacidade.html (no ar; ligada em Definições › Sobre)
- **Marketing:** opcional, vazio.

## Classificação etária

4+ (sem conteúdo sensível, sem acesso livre à Internet, sem compras na app). Responder «Não» a todas as perguntas do questionário. Muda se houver versão paga (pergunta 71).

## Direitos de exportação

Criptografia: só a do sistema (HTTPS). O `app.config.ts` já declara `ITSAppUsesNonExemptEncryption = false`, por isso o App Store Connect não pergunta a cada envio.

## Questionário de privacidade do App Store Connect

Os sete tipos são iguais ao manifesto de privacidade do `movel/app.config.ts` (`MANIFESTO_DE_PRIVACIDADE`). **Rastreio: Não.**

| Tipo de dado (Apple)         | Recolhido | Ligado à identidade | Rastreio | Finalidade           |
| ---------------------------- | --------- | ------------------- | -------- | -------------------- |
| Endereço de e-mail           | Sim       | Sim                 | Não      | Funcionamento da app |
| Nome                         | Sim       | Sim                 | Não      | Funcionamento da app |
| Identificador de utilizador  | Sim       | Sim                 | Não      | Funcionamento da app |
| Outra informação financeira  | Sim       | Sim                 | Não      | Funcionamento da app |
| Fotos ou vídeos              | Sim       | Sim                 | Não      | Funcionamento da app |
| Outro conteúdo do utilizador | Sim       | Sim                 | Não      | Funcionamento da app |
| Outros dados de diagnóstico  | Sim       | Sim                 | Não      | Funcionamento da app |

Tudo o resto (localização, contactos, histórico de navegação, compras, identificadores de publicidade, dados de utilização, relatórios de falhas e desempenho): **não recolhido**. Os «outros dados de diagnóstico» são só o registo `erros_app` (mensagem, pilha técnica, ecrã e hora do erro), que fica na conta do próprio utilizador.

Sete tipos, como no manifesto. O registo de erros técnicos (`erros_app`) conta como «outros dados de diagnóstico»: guarda mensagem, pilha e ecrã, ligados à conta, e nada se filtra, por isso não se promete que não leva dados pessoais.

## Capturas de ecrã e ícone

Ver `docs/loja/guiao-das-capturas.md`. Ícone: `movel/assets/icon.png` (1024×1024, sem transparência); falta o Gabriel confirmar que é o desenho final (pergunta 69).

## Nota para a revisão

Ver `docs/loja/nota-para-a-revisao.md`.
