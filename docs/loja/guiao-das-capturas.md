# Guião das capturas para a loja

> **Feitas a 29/11/2026** (compilação 3, modo demo, iPhone 17 Pro Max 1320×2868): `movel/build/capturas-loja/pt-BR/` (ficha principal) e `pt-PT/` (localização Portugal), 6 cada, ordem decidida pelo advisor: Início, Registo rápido, Análise, Cartões, Metas (aba Metas do Planeamento), Veículo. Idioma da app mudado em Definições › Idioma. Antes: nem vai para o git (podem mostrar dados): ficam em `movel/build/capturas-loja/`, que está fora do git.

## Regras

- **Tamanho:** o maior iPhone que a Apple pede. [G] Hoje são 6,9 polegadas (1320×2868 px, p. ex. o simulador «iPhone 17 Pro Max»); confirmar no App Store Connect, que reduz sozinho para os tamanhos menores. A app é só iPhone.
- **Conta:** a conta de TESTE, nunca a do Gabriel. Antes de capturar, abrir a conta e ver se os dados parecem reais (nomes de comerciantes, valores, descrições). Se parecerem, não capturar: primeiro criar dados de exemplo inventados (ou usar a conta de demonstração, que já tem dados inventados desde 28/11/2026).
- **Aspeto:** tema claro; Modo discreto desligado; letra normal; sem avisos nem faixas amarelas (com rede).
- **Barra de estado limpa:** `xcrun simctl status_bar <simulador> override --time 9:41 --batteryState charged --batteryLevel 100 --wifiBars 3 --cellularBars 4`; no fim, `xcrun simctl status_bar <simulador> clear`.
- **Captura:** `xcrun simctl io <simulador> screenshot movel/build/capturas-loja/NN-nome.png`.
- **Compilação:** reaproveitar a do simulador (`movel/build/dd-sim`); não compilar de novo só para isto. Pede cerca de 5 GiB livres.

## Os 6 ecrãs (por esta ordem)

1. **Início:** o mês com saldo, receitas e despesas e algumas linhas recentes.
2. **Registo rápido:** a folha aberta com um valor, categoria e cartão preenchidos.
3. **Cartões:** a fatura de um cartão com as parcelas.
4. **Planeamento:** tetos do orçamento do mês e um fundo com progresso.
5. **Análise:** despesas por categoria e taxa de poupança.
6. **Veículo:** resumo do carro com abastecimentos recentes.

## Texto sobre as capturas (opcional)

Se a loja pedir legendas: uma frase curta por ecrã, sem aspas «», por exemplo «Registe em segundos», «Cartões e parcelas», «Planeie o mês», «Veja para onde vai o dinheiro», «O seu carro, em dia».
