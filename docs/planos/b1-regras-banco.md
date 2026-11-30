# B1: limites nas regras do Realtime Database (proposta do advisor, 30/11/2026)

## 1. Veredito sobre o momento

**Não publicar durante a revisão da Apple. Publicar depois da aprovação e antes de carregar em Lançar.**

- O lançamento é manual: enquanto a app não estiver na loja, não há público a criar contas na nativa. O ganho de publicar já é quase nulo.
- O revisor grava na conta de demonstração (despesa, cartão, carregamento, metas, foto, apagar conta). Uma recusa vinda de um erro nas regras dá rejeição e dias perdidos. O risco é pequeno, mas o ganho é nenhum.
- Durante a revisão: o finapp-dev prepara o ficheiro, corre a verificação offline (4a) e deixa as regras prontas, sem publicar. Feito a 30/11: as regras já estão no projeto (commits `670dd64` e `6c4be08`), por publicar.
- Depois da aprovação e antes de Lançar: publicar, correr a bateria REST (4b) e as provas na app (10 min). Não há commit novo depois do 4b (ver 5.3). Se tudo passar, Lançar. Se falhar, voltar atrás (secção 5) e lançar na mesma: o B1 não bloqueia a 1.0.
- O plano (`docs/planos/lancamento-1.0-topicos.md`, passo 3) já diz isto, incluindo publicar e testar antes de Lançar.

## 2. O que as regras conseguem e o que não conseguem (dizer ao Gabriel)

As regras do RTDB **não sabem contar registos nem medir o tamanho de uma conta**. Uma conta abusiva pode sempre gravar milhares de registos pequenos. O B1 trava o abuso barato, que é um só pedido com megabytes ou lixo em caminhos inventados. Não é uma defesa completa. A defesa a sério (App Check e alertas de uso) fica para a 1.1, e é preciso olhar o uso no painel do Firebase na primeira semana.

Decisões de desenho, todas a favor de nunca recusar uma escrita legítima:

| Tema              | Decisão                                                                                                                                                                                                                                  | Porquê                                                                                                                                                                                                  |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Textos            | No máximo 4000 caracteres em `fin_v5`. `cfg/foto` até 42 000 (= `FOTO_MAX_CHARS` de `src/utils/dados/perfil.ts`). `erros_app` até 20 000 (a pilha de erro não é cortada). `_seguranca` até 42 000 (leva uma cópia do `cfg`, com a foto). | O texto mais longo na conta do Gabriel tem 107 caracteres. Os campos da nativa vão até 120. A web não tem `maxLength` nas notas, por isso fica uma folga de 30×.                                        |
| Profundidade      | No máximo 10 níveis abaixo de `fin_v5` e 12 abaixo de `_seguranca/snapshotAntesRestauracao`. A partir daí, nada pode ter filhos.                                                                                                         | A conta real tem no máximo 7. Sem este fundo, abaixo do último nível com regra o texto não teria limite.                                                                                                |
| Nós contentores   | `users/{uid}`, `fin_v5`, `cfg`, `iaUso`, `erros_app`, `_seguranca` e `snapshotAntesRestauracao` têm de ser objetos (`newData.hasChildren()`). Em `_seguranca`, só `snapshotAntesRestauracao`.                                            | Sem isto, um texto solto no lugar do nó passava por cima das regras dos filhos (brecha encontrada pelo finapp-dev). Apagar não é afetado.                                                               |
| Nós desconhecidos | Em `users/{uid}`, só `fin_v5`, `erros_app` e `_seguranca`. Em `fin_v5`, só `cfg`, `iaUso` e os 9 domínios de `EstadoConta` (`src/types/estado.ts`).                                                                                      | São todos os caminhos gravados por `src/`, `movel/` e `api/` (procurado `users/${uid}/...` em tudo). Na cópia da conta do Gabriel e nos 7 backups `finapp-backup-*` não aparece nenhuma outra chave.    |
| Números           | **Sem intervalos.** Só `iaUso` mantém o `>= 0` que já existe.                                                                                                                                                                            | Há valores negativos legítimos (saldos iniciais, ajustes). Contas antigas podem ter euros com casas decimais. Um número ocupa 8 bytes, por isso não pesa na quota.                                      |
| Padrão das chaves | **Nenhum.**                                                                                                                                                                                                                              | Há chaves com acentos, espaços e parênteses (nomes de categorias e contas, em `saldosIniciais`, orçamentos e cores), e ids antigos como `1206` e `cleanup-750`. O RTDB já limita uma chave a 768 bytes. |
| Apagar            | Nada muda.                                                                                                                                                                                                                               | O `.validate` não corre quando o valor novo é `null`: apagar registos e apagar a conta (`remove(users/{uid})`) continuam a funcionar sempre.                                                            |

Como o RTDB valida (confirmado pela documentação, e as provas 4b confirmam outra vez):

- Um `update` com caminhos fundos (a caixa de saída, faturas, importação) só valida os nós escritos e os ascendentes deles, não os irmãos. Um registo antigo só volta a ser validado se for reescrito.
- Um `set` em `fin_v5` (restaurar backup na web) e um `update` por domínio (desfazer/refazer na web, `historicoService.ts:94,108`) reescrevem domínios inteiros. Nesses casos **toda a conta antiga é validada de novo**. É por isso que os limites são largos e que a verificação offline (4a) corre sobre a conta real e os backups. Resultado de hoje: tudo OK.
- Mudança visível: restaurar na web um ficheiro de backup com uma chave de topo desconhecida passa a falhar inteiro. A cópia `_seguranca` já foi gravada antes e nada se perde. Os backups `financas_*.json` do AppFinanceiro já são hoje recusados pela app, porque não têm `dados`.

## 3. Regras exatas (`database.rules.json`)

Geradas por `gerar_regras.py` (ficou na `<pasta temporária>`, fora do projeto) para não haver gralhas nos 39 nomes `$`. O ficheiro pronto é `database.rules.json`, copiado tal e qual, com o Prettier a formatar. As regras vão no fim deste documento.

## 4. Testes

### 4a. Antes de publicar (durante a revisão, sem tocar no Firebase)

1. `python3 -I scripts/b1-verificar-arvore.py <cópia da conta do Gabriel> <backups finapp-backup-*.json>`: tem de dar tudo OK. Já corrido a 30/11: 8 de 8 OK.
2. Gerar a árvore da conta de revisão para a pasta temporária (`CONTA_REVISAO=<pasta temporária>/revisao.json npx jest dev/demo/contaRevisao`, dentro de `movel/`) e passá-la pelo mesmo script.
3. Ler por REST a conta de teste e a de revisão (`GET users/{uid}/fin_v5.json`) para a pasta temporária e passá-las pelo script.
4. Nota: o emulador do Firebase precisa de Java, que esta máquina não tem. Instalar Java é uma dependência nova e precisa do OK do Gabriel. Não é preciso: o script mais a bateria seguinte chegam.

### 4b. Depois de publicar: bateria REST com a conta de teste

idToken por `identitytoolkit ... accounts:signInWithPassword` (chave pública de `src/services/firebaseConfig.ts`, credenciais em `.claude/finapp-qa-credentials.local`). Base: `<databaseURL>/users/{uid}/...json?auth=<idToken>`. Antes de começar, `GET fin_v5` para a pasta temporária. No fim, apagar só os nós criados na prova (prefixo `-b1teste`).

**Têm de passar (200):**

1. `PATCH fin_v5.json` com vários caminhos, como faz a caixa de saída: `despesasCorrentes/-b1teste1` (registo completo com `descricao` de 4000 caracteres), `parcelas/-b1teste2`, `cfg/saldosIniciais/Conta Teste (1)` com acento, `cfg/faturasPagas` em lista.
2. `PUT fin_v5/cfg/foto.json` com um data URL JPEG de 42 000 caracteres. Depois repor o valor que lá estava (ou `""`).
3. `PUT fin_v5/iaUso/<hoje>.json` com `if-match`, como em `api/copiloto-ia.ts`: o valor atual + 0.
4. `POST erros_app.json` com `pilha` de 15 000 caracteres. Depois `DELETE` desse erro.
5. `PUT _seguranca/snapshotAntesRestauracao.json` com `{versao:1, criadoEm, dados:<fin_v5 da conta de teste>}`.
6. `PUT fin_v5.json` com a própria `fin_v5` lida no início. É o restauro: tem de dar 200 e a conta fica igual (comparar com um `GET`).
7. `PATCH fin_v5.json` com um registo a 10 níveis de profundidade (`receitas/-b1teste3/a/b/c/d/e/f/g` = 1). O nível 10 tem de passar.
8. `DELETE` de cada nó `-b1teste*`: 200.
9. Conta descartável: `accounts:signUp`, `PUT fin_v5/receitas/-x.json`, `DELETE users/{uid}.json` (200) e `accounts:delete`. É o caminho que o revisor faz ao criar e apagar uma conta.

**Têm de ser recusadas (401 Permission denied):** 10. `PUT fin_v5/lixo/x.json` = 1, e também `PATCH fin_v5.json {"lixo/x": 1}` (prova que o ascendante desconhecido é validado num caminho fundo). 11. `PUT users/{uid}/outra.json` = 1. 12. `PUT fin_v5/receitas/-b1teste4/descricao.json` com 4001 caracteres (o 4000 passou no 1: a fronteira fica provada). 13. `PUT fin_v5/cfg/foto.json` com 42 001 caracteres. `PUT fin_v5/cfg/nome.json` com 4001. 14. `PUT fin_v5/receitas/-b1teste5/a/b/c/d/e/f/g/h.json` = 1 (nível 11). 15. `PUT erros_app/-x/mensagem.json` com 20 001 caracteres. 16. `PUT fin_v5/iaUso/<dia>.json` = -1 (regra que já existia). 17. `PUT users/{uid}.json` = "texto" e `PUT fin_v5.json` = "texto". Atenção: se um destes passasse, apagava a conta de teste. Por isso só correm depois de guardar a cópia do início. Se algum passar, restaurar logo com essa cópia e voltar atrás nas regras. 18. `PUT users/<outro uid>/fin_v5/x.json` com o token da conta de teste (já era recusado). 19. Brecha do texto solto (corrigida a 30/11): `PUT fin_v5/iaUso.json`, `PUT erros_app.json` e `PUT _seguranca.json` com um texto de 5000 caracteres. `PUT _seguranca/snapshotAntesRestauracao.json` = "texto". Os 4 têm de ser recusados. Atenção: se um passar, substituiu o nó: repor com a cópia do início. 20. `PUT _seguranca/outra.json` = 1 e `PUT _seguranca/outra/a/b.json` = "x": recusados.

**Têm de passar também (nós que ainda não existem e apagar):** 21. Numa conta descartável nova (sem `iaUso`, `erros_app` nem `_seguranca`): `PUT fin_v5/iaUso/<hoje>.json` = 1, `PATCH erros_app.json {"-e1": {mensagem, url, timestamp}}` e o teste 5. Os 3 dão 200. 22. `PATCH erros_app.json {"-e1": null}` (apaga o último erro, como faz a poda de `erroService.ts`) e `DELETE _seguranca.json`: 200.

### 4c. Na app, com a conta de teste (nativa no iPhone ou no simulador, um de cada vez)

Despesa, receita, cartão novo, pagar fatura, carregamento, meta/fundo com contribuição, renomear categoria, foto de perfil, importar um PDF. No fim, a caixa de saída tem de estar vazia e sem nada em quarentena. Na web (que continua no ar): uma despesa e um desfazer. Depois, `GET` da conta de revisão e passá-la pelo script: tem de dar OK.

## 5. Publicar e voltar atrás

**Publicar** (depois da aprovação):

1. Confirmar no painel do Firebase (Realtime Database › Regras) que as regras no ar são iguais às de `670dd64^:database.rules.json` (as de antes do B1). Se não forem, parar e mostrar a diferença.
2. `npx firebase-tools deploy --only database --project finapp1-20d00`.
3. Bateria 4b e provas 4c. As regras já estão no commit local `670dd64`, mais o commit da correção da brecha. Não há commit novo de regras, só o B1 marcado no quadro. Sem push.
4. Repetir a cópia da conta do Gabriel (B3), só a ler, para `~/Documents/FinApp cópias/`, e passá-la pelo script.

**Voltar atrás** (qualquer falha nos testes 1 a 9, um 200 nos testes 10 a 18, ou queixa do Gabriel ou do revisor):

1. `git show 670dd64^:database.rules.json > <pasta temporária>/regras-antigas.json`. A seguir, publicar esse ficheiro: copiá-lo por cima de `database.rules.json` só para o deploy e repor logo com `git checkout -- database.rules.json`, ou colá-lo no painel. Depois `npx firebase-tools deploy --only database --project finapp1-20d00`. Para tirar o B1 do git, usar `git revert`, nunca reescrever o histórico. Fica ativo em segundos. O painel também guarda o histórico de versões, como alternativa.
2. As regras não mudam nem apagam dados: voltar atrás não precisa de reparar nada na conta.
3. Na web, as escritas recusadas mostraram um aviso e não ficaram gravadas: refazê-las. Na nativa, uma recusa vai para a quarentena da caixa de saída (`src/services/outbox.ts:27`) e não se perde. Depois de voltar atrás, reenviar pela Caixa de saída (`recolocarDaQuarentena`).
4. Se o mesmo teste falhar 2 vezes, parar e mostrar o pedido e a resposta. Não ajustar as regras às cegas.

## 6. Riscos que ficam

- Abuso por quantidade de registos: as regras não o travam (ver 2).
- Restaurar na web um backup feito à mão com chaves estranhas passa a falhar (atómico, sem perda).
- Uma nota com mais de 4000 caracteres escrita na web seria recusada: aviso na web, quarentena na nativa. É improvável, e a nativa limita a 120.
- Um domínio novo numa versão futura obriga a mexer nas regras ANTES de sair a versão. Isto tem de ficar escrito em `docs/migracoes.md` e em `docs/dados-e-api.md`.

## Anexo: database.rules.json

```json
{
  "rules": {
    "users": {
      "$uid": {
        ".read": "auth != null && auth.uid === $uid",
        ".write": "auth != null && auth.uid === $uid",
        ".validate": "newData.hasChildren()",
        "fin_v5": {
          ".validate": "newData.hasChildren()",
          "cfg": {
            ".validate": "newData.hasChildren()",
            "foto": {
              ".validate": "newData.isString() && newData.val().length <= 42000"
            },
            "$c2": {
              ".validate": "!newData.isString() || newData.val().length <= 4000",
              "$c3": {
                ".validate": "!newData.isString() || newData.val().length <= 4000",
                "$c4": {
                  ".validate": "!newData.isString() || newData.val().length <= 4000",
                  "$c5": {
                    ".validate": "!newData.isString() || newData.val().length <= 4000",
                    "$c6": {
                      ".validate": "!newData.isString() || newData.val().length <= 4000",
                      "$c7": {
                        ".validate": "!newData.isString() || newData.val().length <= 4000",
                        "$c8": {
                          ".validate": "!newData.isString() || newData.val().length <= 4000",
                          "$c9": {
                            ".validate": "!newData.isString() || newData.val().length <= 4000",
                            "$c10": {
                              ".validate": "(!newData.isString() || newData.val().length <= 4000) && !newData.hasChildren()"
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          },
          "iaUso": {
            ".validate": "newData.hasChildren()",
            "$dia": {
              ".validate": "newData.isNumber() && newData.val() >= 0"
            }
          },
          "$d1": {
            ".validate": "$d1.matches(/^(receitas|despesasFixas|despesasCorrentes|parcelas|eventos|fundos|transferencias|veiculo|tvde)$/) && (!newData.isString() || newData.val().length <= 4000)",
            "$d2": {
              ".validate": "!newData.isString() || newData.val().length <= 4000",
              "$d3": {
                ".validate": "!newData.isString() || newData.val().length <= 4000",
                "$d4": {
                  ".validate": "!newData.isString() || newData.val().length <= 4000",
                  "$d5": {
                    ".validate": "!newData.isString() || newData.val().length <= 4000",
                    "$d6": {
                      ".validate": "!newData.isString() || newData.val().length <= 4000",
                      "$d7": {
                        ".validate": "!newData.isString() || newData.val().length <= 4000",
                        "$d8": {
                          ".validate": "!newData.isString() || newData.val().length <= 4000",
                          "$d9": {
                            ".validate": "!newData.isString() || newData.val().length <= 4000",
                            "$d10": {
                              ".validate": "(!newData.isString() || newData.val().length <= 4000) && !newData.hasChildren()"
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        },
        "erros_app": {
          ".validate": "newData.hasChildren()",
          "$e1": {
            ".validate": "!newData.isString() || newData.val().length <= 20000",
            "$e2": {
              ".validate": "!newData.isString() || newData.val().length <= 20000",
              "$e3": {
                ".validate": "(!newData.isString() || newData.val().length <= 20000) && !newData.hasChildren()"
              }
            }
          }
        },
        "_seguranca": {
          ".validate": "newData.hasChildren()",
          "snapshotAntesRestauracao": {
            ".validate": "newData.hasChildren()",
            "$s2": {
              ".validate": "!newData.isString() || newData.val().length <= 42000",
              "$s3": {
                ".validate": "!newData.isString() || newData.val().length <= 42000",
                "$s4": {
                  ".validate": "!newData.isString() || newData.val().length <= 42000",
                  "$s5": {
                    ".validate": "!newData.isString() || newData.val().length <= 42000",
                    "$s6": {
                      ".validate": "!newData.isString() || newData.val().length <= 42000",
                      "$s7": {
                        ".validate": "!newData.isString() || newData.val().length <= 42000",
                        "$s8": {
                          ".validate": "!newData.isString() || newData.val().length <= 42000",
                          "$s9": {
                            ".validate": "!newData.isString() || newData.val().length <= 42000",
                            "$s10": {
                              ".validate": "!newData.isString() || newData.val().length <= 42000",
                              "$s11": {
                                ".validate": "!newData.isString() || newData.val().length <= 42000",
                                "$s12": {
                                  ".validate": "(!newData.isString() || newData.val().length <= 42000) && !newData.hasChildren()"
                                }
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          },
          "$outro": {
            ".validate": false
          }
        },
        "$outro": {
          ".validate": false
        }
      }
    }
  }
}
```
