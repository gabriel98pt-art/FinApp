# Remodelação depois da 1.0

Lista que o Gabriel pediu a 01/12/2026, depois do lançamento da 1.0. Faz-se um ponto de cada vez, por esta ordem (proposta, por confirmar com ele), e tudo só na app nativa (`movel/`).

**Contexto:** a app nasceu com o TVDE, mas o TVDE saiu da app. Várias coisas (definições, início da semana, textos) ainda vêm desse tempo e têm de ser repensadas sem o TVDE.

## 1. Temas que combinem com o ícone

- O tema de hoje (vidro + terracota) não combina com o ícone da app. É preciso refazê-lo a partir do ícone.
- Vem primeiro, porque muda o aspeto de todos os ecrãs. Assim não se redesenha o login e as definições duas vezes.
- O tema é decisão do Gabriel (`CLAUDE.md`, Design). Vale o padrão mínimo comum com a TVDE Pro, a não ser que ele decida outra coisa.

## 2. Ecrã de entrada (login)

- O ecrã está fraco: hoje só tem o nome da app.
- Pôr o ícone da app e centrar os elementos.
- Botões «Entrar com a Apple» e «Entrar com o Google». Servem também para criar conta.
- O botão «Criar conta» com e-mail fica bem mais pequeno, de forma mais inteligente.
- Reaproveitar: a TVDE Pro já tem o `movel/conta/entrarSocial.ts` (ver a memória de referência dos dados da TVDE Pro).

## 3. Cadastro do perfil (primeira entrada)

- Uma sequência de páginas que aparece quando a pessoa entra pela primeira vez:
  - escolher a moeda da conta;
  - categorias de despesa;
  - contas e cartões;
  - fontes de receita.
- O desenho fica com o agente Fable, com a ajuda do advisor.

## 4. Definições redesenhadas

- O ecrã está antigo e fraco.
- Há 2 botões de apagar conta: um no cartão do nome da conta e outro direto nas Definições. Fica só um, menos exposto.
- A moeda da conta passa para o topo da página, porque é muito útil.
- **Sem semanas (decidido a 01/12/2026):** a divisão por semanas era do TVDE e perde o sentido. Sai a opção «Início da semana» e sai o agrupamento por semanas nas Despesas, nas Receitas e na Análise. Tudo passa a ser por dia e por mês.
- Tirar outras sobras do TVDE que apareçam pelo caminho.

## 5. Tutorial para quem não sabe mexer

- Um guia simples para quem entra na app pela primeira vez e não sabe mexer.
- Fica depois do cadastro do perfil, para não se sobrepor a ele.

## Depois disto

- Assinatura: o que é grátis e o que é pago, e o RevenueCat. Atenção: as recomendações de 01/12 sobre a assinatura apontavam o nicho TVDE como trunfo, mas isso vinha da app antiga. O TVDE saiu da FinApp e tem agora uma app própria (Meu TVDE / TVDE Pro), por isso essa parte não conta.
- O botão de reembolso na despesa (`PENDENCIAS.md`).
- A atualização 1.0.1, com «Dividir no cartão» e o registo sem a caixa do dia (já prontos em commits locais), pode sair antes, sem esperar por esta lista.
