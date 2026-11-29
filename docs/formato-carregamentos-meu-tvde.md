# Formato do ficheiro de carregamentos da Meu TVDE (versão 1)

O que a Meu TVDE (TVDE Pro) tem de exportar para a FinApp nativa importar os carregamentos elétricos.
Quem lê na FinApp: `movel/importacao/carregamentosTvde.ts` (Importar extrato, Escolher ficheiro).

## Ficheiro

- JSON, UTF-8, um só objeto.
- Nome: `carregamentos-meu-tvde-AAAA-MM-DD.json` (data da exportação). A FinApp reconhece-o pela
  extensão `.json` ou pelo tipo `application/json`; o nome em si não conta.
- Máximo 2 MB e 2000 carregamentos por ficheiro.
- Partilhado pela folha de partilha do iOS (para guardar em Ficheiros e depois escolher na FinApp).

## Campos do topo (todos obrigatórios)

| Campo           | Tipo   | Valor                                                             |
| --------------- | ------ | ----------------------------------------------------------------- |
| `formato`       | texto  | exatamente `"meu-tvde-carregamentos"`                             |
| `versao`        | número | exatamente `1`                                                    |
| `exportadoEm`   | texto  | data e hora ISO 8601 em UTC (`2026-11-29T10:00:00Z`); informativo |
| `moeda`         | texto  | exatamente `"EUR"`                                                |
| `carregamentos` | lista  | os carregamentos (ver abaixo)                                     |

Se `formato`, `versao` ou `moeda` não baterem certo, ou o JSON estiver partido, a FinApp recusa o
ficheiro inteiro.

## Cada carregamento

| Campo              | Obrigatório | Tipo           | Regras                                                                                               |
| ------------------ | ----------- | -------------- | ---------------------------------------------------------------------------------------------------- |
| `id`               | sim         | texto          | a chave do carregamento na TVDE Pro, que nunca muda; 1 a 64 carateres, só letras, números, `_` e `-` |
| `data`             | sim         | texto          | `AAAA-MM-DD`, data que existe no calendário                                                          |
| `local`            | sim         | texto          | 1 a 120 carateres (ex.: `Atlante Matosinhos`)                                                        |
| `kwh`              | sim         | número         | maior que 0 e até 500; pode ter decimais (`32.5`)                                                    |
| `custoCentimos`    | sim         | número inteiro | cêntimos, maior que 0 (`12,50 €` = `1250`)                                                           |
| `precoKwhCentimos` | não         | número inteiro | aceite mas não usado: a FinApp calcula `custo / kWh`                                                 |
| `hora`             | não         | texto          | `HH:MM`; a TVDE Pro hoje não a guarda: omitir                                                        |
| `nota`             | não         | texto          | texto livre (a FinApp guarda até 500 carateres)                                                      |

- Só carregamentos elétricos (`kwh > 0`). Abastecimentos a combustível ficam de fora na versão 1.
- NÃO exportar `contaCartao` nem `sessao`: são nomes da TVDE Pro que na FinApp podiam cair na fatura
  de um cartão errado.
- Um item que falhe alguma regra fica de fora e a FinApp diz quantos ignorou; o resto entra.
  Dois itens com o mesmo `id` no mesmo ficheiro: só o primeiro conta.
- Exportar todos (ou um intervalo de datas): a FinApp ignora sozinha os que já importou.

## Exemplo

```json
{
  "formato": "meu-tvde-carregamentos",
  "versao": 1,
  "exportadoEm": "2026-11-29T10:00:00Z",
  "moeda": "EUR",
  "carregamentos": [
    {
      "id": "-NxYz123abc",
      "data": "2026-11-20",
      "local": "Atlante Matosinhos",
      "kwh": 32.5,
      "custoCentimos": 1250,
      "precoKwhCentimos": 38,
      "nota": "texto livre"
    }
  ]
}
```

## O que a FinApp faz com ele

- Cada carregamento grava-se em `veiculo/cargas/tvde_{id}` com `{ data, kwh, custo, precoKwh, local, nota? }`.
  A chave fixa é o que impede importar o mesmo duas vezes: os que já existem nem aparecem
  («N já importados antes»).
- O `id` nunca aparece no ecrã da FinApp (listas, folhas, leitor de ecrã, avisos): fica só na chave.
- Os outros passam pela mesma comparação de duplicados da importação de extratos (valor igual, até
  14 dias, texto parecido): um carregamento que já entrou pelo extrato do banco (por exemplo uma
  despesa Atlante) aparece como possível duplicado e pode substituí-lo.
