# FinApp — Design em resumo

Resumo para quem vai mexer em UI. A versão completa, com tokens e componentes, é [docs/estilos-e-design-system.md](docs/estilos-e-design-system.md): ler antes de mexer. Mudança de design é só design, sem lógica junto.

Direção: «vidro + terracota». Fundo quente em mesh, superfícies de vidro, texto castanho-tinta, terracota como acento. Padrão comum mínimo com a TVDE Pro; só muda por decisão do Gabriel.

## Regras

- Leitura: app de finanças pessoais, calma e exata. Dials: ENERGY 2, RHYTHM 2, MOTION 1.
- Ícones Lucide com um traço único: coerência do desenho e licença aberta (ISC).
- Nativo: pesos, ícones (tamanho e traço) e espaços só pelos tokens de `movel/tema.ts` (`peso.*`, `icone.*`, `espaco.*`).

1. Cores só por `src/styles/tokens.css`. Tamanhos de letra só pela escala de 6 (`--fs-*`; exceções: 13px em pílulas e segmentados, 17px em títulos de secção). Cantos por `--r-*`.
2. Movimento só por `src/styles/motion.css`. Respeitar `prefers-reduced-motion`.
3. Botões só pelo componente `Botao`: 5 estilos (primário, secundário, neutro, fantasma, perigo) e 3 tamanhos. Só um primário por ecrã. Em ações, vermelho só para apagar; como aviso (negativo, estourado, número de alertas) é permitido.
4. Alvos de toque de pelo menos 44px.
5. Claro e escuro sempre.
6. Textos sem «» e sem legendas a mais.
7. Nada novo no cabeçalho sem o Gabriel pedir.
8. Antes de mudar uma tela, ver como as outras resolvem o mesmo caso.
9. Nativo: o gesto e o toque têm de parecer iOS (e depois Android). O que for específico de uma plataforma fica isolado e comentado.
10. Nativo, vibração: só em poucos momentos, por `movel/componentes/vibrar.ts` (seleção ao mudar Segmentado, mês ou interruptor; toque leve ao abrir o menu de ações de um item; sucesso ao guardar um registo; aviso quando o servidor recusa um). Nunca em navegação (as abas não vibram), rolagem, teclas nem no `Botao`. Trocar de aba não anima; só o círculo da barra desliza.
11. Nativo: `movel/designEstatico.test.ts` falha com uma cor solta ou um tamanho de letra fora de `letra.*` em `componentes/` e `ecras/`; as poucas exceções estão escritas lá, com o porquê.
12. Acessibilidade: o nível alvo é a WCAG 2.2 AA mais as HIG da Apple.
13. Sem travessões nos textos da interface: ponto, dois pontos, vírgula ou · nos títulos de folha.
    Exceção: o aviso de despesa fixa encerrada do veículo (`movel/registo/registarVeiculo.ts`) mantém o travessão para igualar a web, até ela sair.
14. Nativo: sem título grande de 34 nos ecrãs das abas (saiu a 16/11, V11). O nome do ecrã vive na barra de abas; o título fica só para o leitor de ecrã (`Pagina`).

## Onde ver

- `npm run dev` e `/dev-preview.html`: ecrãs com dados de exemplo (`src/dev/`).
- Capturas ficam fora do git.
