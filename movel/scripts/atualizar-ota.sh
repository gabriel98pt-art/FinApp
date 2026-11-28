#!/bin/sh
# Envia uma atualização OTA (EAS Update). Uso: scripts/atualizar-ota.sh production|development "mensagem"
# Carrega o mesmo .env da build: o fingerprint inclui a config, por isso o ambiente tem de ser igual.
# Só as variáveis que o `app.config.ts` e o EAS leem são exportadas: o resto do .env não chega ao eas-cli.
# A versão do eas-cli está fixa (cadeia de fornecimento); mudá-la é uma decisão, não um `latest` de passagem.
# REGRA: não publicar nada enquanto uma versão estiver em revisão na Apple (ver docs/movel.md).
set -eu
cd "$(dirname "$0")/.."
VARIANTE="${1:-}"
case "$VARIANTE" in production | development) ;; *) echo "Uso: $0 production|development [mensagem]" >&2; exit 1 ;; esac
[ -f .env ] && . ./.env
[ -n "${EAS_PROJECT_ID:-}" ] || { echo "Falta EAS_PROJECT_ID no .env (corre primeiro eas init)." >&2; exit 1; }
APP_VARIANT="$VARIANTE"
# Exportar uma variável por definir é inofensivo (APPLE_TEAM_ID é opcional).
export EAS_PROJECT_ID APPLE_TEAM_ID APP_VARIANT
export LANG=en_US.UTF-8 LC_ALL=en_US.UTF-8
# Confirma o fingerprint antes de publicar: tem de ser o mesmo da build instalada, senão o update não chega.
echo "Fingerprint ($VARIANTE): $(npx expo-updates fingerprint:generate --platform ios | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).hash))')"
printf "Publicar no canal %s? Escreve sim: " "$VARIANTE"
read -r RESPOSTA
[ "$RESPOSTA" = "sim" ] || { echo "Cancelado." >&2; exit 1; }
# O eas exige --environment em modo não interativo (os ambientes têm o nome da variante).
exec npx eas-cli@27.10.0 update --non-interactive --environment "$VARIANTE" --channel "$VARIANTE" --message "${2:-Atualização}"
