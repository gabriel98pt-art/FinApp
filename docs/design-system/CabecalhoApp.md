# CabecalhoApp

**Para que serve:** o cabeçalho da app, em três colunas: o [BotaoPerfil](BotaoPerfil.md) à esquerda (ou Voltar nas sub-páginas), o [SeletorMes](SeletorMes.md) compacto ao centro nos ecrãs que navegam por mês, e o [SinoNotificacoes](SinoNotificacoes.md) à direita. Vive dentro do [TopoApp](TopoApp.md).

**Props principais** (`movel/componentes/CabecalhoApp.tsx`): `rota` (decide Voltar e mês), `aoVoltar`, `irPara`. Exporta `ALTURA_CABECALHO` (44, abaixo da zona segura).

**Estados:** página principal (perfil); sub-página (Voltar); com ou sem seletor de mês. O Voltar limita o crescimento da letra para caber na altura fixa.

**Regras que lhe tocam** ([estilos-e-design-system.md](../estilos-e-design-system.md), Regras 5 e 10; `DESIGN.md`, regra 7): alvo de 44; nada novo no cabeçalho sem o Gabriel pedir.

**Exemplo** (`movel/componentes/TopoApp.tsx`):

```tsx
<CabecalhoApp rota={rota} aoVoltar={aoVoltar} irPara={irPara} />
```
