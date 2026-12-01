# Documentação da FinApp

Índice. Cada ficheiro cobre um assunto. O resumo curto para trabalhar está em `../CLAUDE.md`.
Escrito a partir da leitura do código. Se algo divergir do código, vale o código: corrija o documento.

## Como o código está organizado

| Ficheiro                                                 | Assunto                                                                         |
| -------------------------------------------------------- | ------------------------------------------------------------------------------- |
| [arquitetura.md](arquitetura.md)                         | Camadas, fluxo de dados, arranque, decisões já tomadas                          |
| [dados-e-api.md](dados-e-api.md)                         | Firebase: caminhos, serviços, sync, auth, regras, tipos, IA                     |
| [migracoes.md](migracoes.md)                             | Como tratar dados antigos e mudar o formato sem perder nada                     |
| [stores.md](stores.md)                                   | Stores zustand: o que cada uma guarda e quem a alimenta                         |
| [telas-e-rotas.md](telas-e-rotas.md)                     | Rotas, telas, folhas, layout, mapa interno dos ficheiros grandes                |
| [componentes.md](componentes.md)                         | Componentes de UI com as props                                                  |
| [hooks.md](hooks.md)                                     | Hooks                                                                           |
| [utils.md](utils.md)                                     | Lógica pura, ficheiro a ficheiro, e constantes                                  |
| [estilos-e-design-system.md](estilos-e-design-system.md) | CSS, tokens, movimento, regras de design                                        |
| [design-system/](design-system/README.md)                | Uma página por componente da app nativa (Botao, CampoTexto, BottomSheet, Toast) |
| [glossario.md](glossario.md)                             | Termos do domínio (fatura, parcela, fundo, mês visível...)                      |

## Como trabalhar, testar e publicar

| Ficheiro                                                               | Assunto                                                                                                     |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| [testes-e-ci.md](testes-e-ci.md)                                       | Testes, cobertura, lint, CI                                                                                 |
| [verificacao.md](verificacao.md)                                       | Skill `verify`, lista protegida e guarda das verificações no CI                                             |
| [ios-e-deploy.md](ios-e-deploy.md)                                     | PWA, Capacitor/iOS, Vercel, Firebase                                                                        |
| [scripts-e-ferramentas-dev.md](scripts-e-ferramentas-dev.md)           | `scripts/`, ecrãs de desenvolvimento                                                                        |
| [movel.md](movel.md)                                                   | `movel/`: app nativa Expo, o que partilha de `src/`, variantes, PDF                                         |
| [formato-carregamentos-meu-tvde.md](formato-carregamentos-meu-tvde.md) | Ficheiro JSON de carregamentos que a Meu TVDE exporta para a FinApp importar                                |
| [dicas-de-organizacao.md](dicas-de-organizacao.md)                     | Problemas e sugestões de melhoria (nada aplicado, a decidir uma a uma)                                      |
| [lancamento-app-store.md](lancamento-app-store.md)                     | Checklist de lançamento nas lojas (iOS primeiro, depois Android)                                            |
| [loja/](loja/)                                                         | Rascunhos para a loja: política de privacidade, ficha, nota da revisão, guião das capturas (nada publicado) |

## Já existiam (não mexidos)

- [../HISTORICO.md](../HISTORICO.md): diário de mudanças, entrada nova sempre no topo.
- [../PENDENCIAS.md](../PENDENCIAS.md): o que ficou por fazer e porquê.
- [arquivo/RELATORIO_AUDITORIA.md](arquivo/RELATORIO_AUDITORIA.md): auditoria antiga.
- [plano-app-apple.md](plano-app-apple.md) e [plano-mobile-capacitor.md](plano-mobile-capacitor.md): planos da app nativa.
- [planos/migracao-react-native.md](planos/migracao-react-native.md): plano da reescrita nativa em React Native + SwiftUI (11/11/2026; a P0 está feita, ver [movel.md](movel.md)).
- [planos/lancamento-1.0-topicos.md](planos/lancamento-1.0-topicos.md): o que falta para a 1.0 grátis na App Store (28/11/2026).
- [planos/b1-regras-banco.md](planos/b1-regras-banco.md): limites de tamanho nas regras do banco (B1, 30/11/2026), com a verificação, a publicação, a bateria de testes e como voltar atrás.
- [planos/temas-da-app.md](planos/temas-da-app.md): os 6 temas da app nativa (Terracota, Noite azul, Anel laranja, Papel e tinta, Petróleo, Ameixa) com todos os tokens e contrastes (01/12/2026).
- [planos/remodelacao-depois-da-1.0.md](planos/remodelacao-depois-da-1.0.md): o que o Gabriel quer remodelar depois da 1.0 (temas, entrada, cadastro do perfil, definições, tutorial), por ordem (01/12/2026).
- [planos/dividir-prestacao-no-cartao.md](planos/dividir-prestacao-no-cartao.md): pagar uma prestação com outro cartão e dividi-la no cartão sem contar a dobrar (plano de 01/12/2026, por implementar).
- [planos/decisoes-auditoria-ui.md](planos/decisoes-auditoria-ui.md): decisões do Gabriel sobre a auditoria de UI e movimento da nativa (16/11/2026) e a ideia de plano pago.
- [planos/quando-voltares.md](planos/quando-voltares.md): resumo curto para o Gabriel: estado, decisões, roteiro da primeira sessão no iPhone.
- [arquivo/EQUIPES_AUDITORIA.md](arquivo/EQUIPES_AUDITORIA.md): equipas da auditoria.
- `design/`: análise da barra de abas e do topo.
- `arquivo/workflow/`: registos de trabalho (`checks`, `graph`, `progress`) de análise, grelha, vidro e visual-fase2.
- Comentários do código que citam «seção X.Y» (por exemplo «seção 4.4») referem-se ao `SPEC_REESCRITA_COMPLETA.md`, a especificação original da reescrita. Está só no disco do Gabriel, fora do git. A explicação de cada regra está no próprio comentário e nestes documentos.
