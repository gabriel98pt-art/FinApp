# SeletorData

**Para que serve:** a escolha de data: Hoje e Ontem num toque e Escolher data a abrir um calendário em grelha numa folha. Exporta `rotuloCurto` e `rotuloDiaCompleto`.

**Props principais** (`movel/componentes/SeletorData.tsx`): `valor` (data ISO), `aoMudar`, `rotulo`.

**Estados:** Hoje, Ontem ou outra data (o terceiro botão mostra a data escolhida); calendário aberto, com o dia escolhido marcado. Cada dia da grelha é lido por extenso (a grelha mostra dias do mês anterior e do seguinte). Se não couber tudo, só o terceiro botão encolhe.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 5 e 7): alvo de 44; a data de hoje só entra por `hojeIso`.

**Exemplo** (`movel/ecras/FolhasDeFatura.tsx`):

```tsx
<SeletorData valor={data} aoMudar={setData} />
```
