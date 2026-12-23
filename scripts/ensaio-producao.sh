#!/usr/bin/env bash
#
# ENSAIO DE PRODUÇÃO — o sistema sobe compilado, num banco virgem.
#
# Este projeto nunca tinha rodado assim. Tudo sempre correu por `tsx` (o
# servidor de desenvolvimento) e por `jest` (que compila em memória). O que se
# implanta é outra coisa: `dist/`, sem `src/`, sem `scripts/`, e sem nenhuma
# dependência de desenvolvimento.
#
# A diferença não é teórica. Da primeira vez que este ensaio rodou, encontrou:
#
#   * `dist/` com ZERO migrações. Os 76 arquivos `.sql` vivem em
#     `src/modules/…`, e o `tsc` não copia `.sql`. Quem implantasse só o
#     `dist/` — que é o que se implanta — subiria o serviço, veria `/health`
#     responder "ok" e descobriria o banco vazio. O `/health` responde ok
#     porque o banco existe; ele não sabe se as tabelas estão lá;
#   * a migração dependendo de `tsx`, que é dependência de DESENVOLVIMENTO.
#     Em `npm ci --omit=dev` o comando falha com "tsx: not found".
#
# Uso:  bash scripts/ensaio-producao.sh
#
# Ele não publica nada e não toca no banco de trabalho: cria um banco próprio,
# usa e derruba.

set -euo pipefail

RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PGBIN="$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1 || true)"
BANCO="rede_acolher_ensaio_producao"
PORTA="${PORTA_ENSAIO:-3997}"
BASE="${DATABASE_URL:-postgres://rede_admin:dev-only-change-me@127.0.0.1:5432/rede_acolher}"
ADMIN="${BASE%/*}/postgres"
ALVO="${BASE%/*}/$BANCO"

achados=0

# `cobrar` RECEBE O COMANDO, e não o resultado dele.
#
# A primeira versão era `<condição>; cobrar "texto" $?` — e com `set -e` o
# script MORRIA na condição falsa, antes de imprimir o ✗. Ele saía com código
# 0, sem dizer nada, exatamente quando encontrava um defeito. Um conferidor que
# falha calado é o pior tipo de conferidor: ele não avisa que parou, e quem
# roda conclui que está tudo certo.
cobrar() {
  local o_que="$1"; shift
  if "$@" > /dev/null 2>&1; then
    echo "  ✓ $o_que"
  else
    echo "  ✗ $o_que"
    achados=$((achados + 1))
  fi
}

echo "Ensaio de produção"
echo

echo "→ construindo…"
cobrar "o backend compila" bash -c "cd '$RAIZ/backend' && npm run build > /tmp/ensaio-build.log 2>&1"

n_sql=$(find "$RAIZ/backend/dist" -name '*.sql' 2>/dev/null | wc -l)
cobrar "as migrações foram para o dist ($n_sql arquivos)" test "$n_sql" -ge 70
cobrar "há um migrador compilado" test -f "$RAIZ/backend/dist/migrate.js"
cobrar "o timbre foi junto" test -f "$RAIZ/backend/dist/assets/timbre.png"

echo
echo "→ banco virgem…"
su postgres -c "$PGBIN/psql -h 127.0.0.1 -U postgres -c 'DROP DATABASE IF EXISTS $BANCO'" > /dev/null 2>&1
su postgres -c "$PGBIN/psql -h 127.0.0.1 -U postgres -c 'CREATE DATABASE $BANCO OWNER rede_admin'" > /dev/null 2>&1

cobrar "as migrações aplicam pelo binário compilado" \
  bash -c "DATABASE_URL='$ALVO' node '$RAIZ/backend/dist/migrate.js' > /tmp/ensaio-migrate.log 2>&1"
cobrar "o migrador diz quantas aplicou" \
  grep -qE "[0-9]+ no total" /tmp/ensaio-migrate.log

echo
echo "→ subindo o serviço…"
PORT="$PORTA" \
DATABASE_URL="$ALVO" \
DATABASE_APP_URL="${ALVO/rede_admin:dev-only-change-me/rede_app:dev-only-change-me-app}" \
  node "$RAIZ/backend/dist/main.js" > /tmp/ensaio-prod.log 2>&1 &
PID=$!
trap 'kill "$PID" 2>/dev/null || true' EXIT

for _ in $(seq 1 20); do
  sleep 1
  curl -sf -m 2 "http://127.0.0.1:$PORTA/api/v1/health" > /tmp/ensaio-health.json && break
done

cobrar "o serviço compilado responde /health" \
  grep -q '"status":"ok"' /tmp/ensaio-health.json
cobrar "e alcança o banco como a aplicação, não como dono" \
  grep -q '"db":"ok"' /tmp/ensaio-health.json

# Nenhum erro no arranque. Um serviço que sobe reclamando é um serviço que
# alguém vai aprender a ignorar.
cobrar "nenhum erro no arranque" \
  bash -c '! grep -qiE "\[Nest\].*ERROR|UnhandledPromiseRejection" /tmp/ensaio-prod.log'

cobrar "o arranque confere a conexão e diz qual papel usou" \
  grep -q "conexão de aplicação conferida" /tmp/ensaio-prod.log

# A porta para a internet (fase 179), no binário compilado: o que a suíte
# cobra no módulo tem de estar no servidor que sobe.
curl -s -D /tmp/ensaio-cabecalhos.txt -o /dev/null -H "Origin: https://pagina-qualquer.example" \
  "http://127.0.0.1:$PORTA/api/v1/health" || true
cobrar "o compilado responde sem cache e sem moldura" \
  bash -c "grep -qi '^cache-control: no-store' /tmp/ensaio-cabecalhos.txt && grep -qi '^x-frame-options: DENY' /tmp/ensaio-cabecalhos.txt"
cobrar "e não abre CORS para origem de fora" \
  bash -c "! grep -qi '^access-control-allow-origin' /tmp/ensaio-cabecalhos.txt"

# O corpo de tamanho real (fase 179): com o padrão de 100 KB, toda foto de
# celular dava 500 (o de verdade, com sessão, é da suíte). Um corpo de 1 MB sem sessão é recusado
# antes de ser lido; um de 30 MB volta 413, em português.
node -e 'process.stdout.write(JSON.stringify({email:"x@x.dev",password:"x",lixo:"a".repeat(1048576)}))' > /tmp/ensaio-corpo-1mb.json
node -e 'process.stdout.write(JSON.stringify({email:"x@x.dev",password:"x",lixo:"a".repeat(31457280)}))' > /tmp/ensaio-corpo-30mb.json
cobrar "o corpo de 1 MB sem sessão é recusado sem ser lido (fase 404)" \
  bash -c "c=\$(curl -s -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' --data-binary @/tmp/ensaio-corpo-1mb.json http://127.0.0.1:$PORTA/api/v1/auth/login); [ \"\$c\" = 401 ]"
cobrar "e o de 30 MB volta 413, dizendo que é grande demais" \
  bash -c "curl -s -H 'Content-Type: application/json' --data-binary @/tmp/ensaio-corpo-30mb.json http://127.0.0.1:$PORTA/api/v1/auth/login | grep -q 'grande demais'"
rm -f /tmp/ensaio-corpo-1mb.json /tmp/ensaio-corpo-30mb.json

echo
echo "→ o relógio do dia, compilado…"
#
# A linha do cron chamava `npm run relogio`, que é `tsx`, dependência de
# DESENVOLVIMENTO (análise de 30/09): no servidor de verdade o relógio nunca
# rodaria, e o dia da casa não existiria. Aqui ele roda como o cron o chama, e
# a conta de serviço nasce no banco virgem com uma casa para ele percorrer.
cobrar "o cron chama o relógio compilado" \
  grep -qE "^[^#].*npm run --silent relogio:prod" "$RAIZ/scripts/relogio.crontab"
cobrar "e o script dele não usa nada de desenvolvimento" \
  bash -c "cd '$RAIZ/backend' && node -e 'process.exit(/^node dist\\/relogio\\.js\$/.test(require(\"./package.json\").scripts[\"relogio:prod\"]) ? 0 : 1)'"
su postgres -c "$PGBIN/psql -h 127.0.0.1 -U postgres -d $BANCO -v ON_ERROR_STOP=1" > /tmp/ensaio-relogio-conta.log 2>&1 <<'SQL' || true
WITH i AS (INSERT INTO institution (name) VALUES ('Instituição do ensaio') RETURNING id),
     h AS (INSERT INTO house (institution_id, code, name, kind)
           SELECT id, 'AI3', 'Casa do ensaio', 'abrigo_institucional' FROM i RETURNING id)
INSERT INTO app_user (institution_id, email, full_name, password_hash, role)
SELECT id, 'relogio@ensaio.dev', 'Relógio do sistema', 'sem-senha', 'gestor_geral' FROM i;
SQL
cobrar "o relógio compilado roda o dia e sai com código 0" \
  bash -c "cd '$RAIZ/backend' && PATH=/usr/bin:/bin:\$(dirname \$(command -v node)) \
    DATABASE_URL='$ALVO' \
    DATABASE_APP_URL='${ALVO/rede_admin:dev-only-change-me/rede_app:dev-only-change-me-app}' \
    RELOGIO_USER_EMAIL=relogio@ensaio.dev \
    npm run --silent relogio:prod > /tmp/ensaio-relogio.log 2>&1"
cobrar "e diz que dia gerou, em quantas casas" \
  grep -qE "relógio · [0-9]{4}-[0-9]{2}-[0-9]{2} · 1 casa" /tmp/ensaio-relogio.log
cobrar "o aviso do fim do plantão roda compilado, como o cron o chama" \
  bash -c "cd '$RAIZ/backend' && grep -qE '^[^#].*fim-do-plantao:prod' '$RAIZ/scripts/relogio.crontab' \
    && DATABASE_URL='$ALVO' \
    DATABASE_APP_URL='${ALVO/rede_admin:dev-only-change-me/rede_app:dev-only-change-me-app}' \
    RELOGIO_USER_EMAIL=relogio@ensaio.dev \
    npm run --silent fim-do-plantao:prod > /tmp/ensaio-fim-do-plantao.log 2>&1 \
    && grep -q 'fim do plantão · 1 casa' /tmp/ensaio-fim-do-plantao.log"

echo
echo "→ e recusa subir com a conexão errada…"
#
# A prova do outro lado. Apontar `DATABASE_APP_URL` para a conexão do DONO é
# uma linha num arquivo de ambiente, feita por quem está com pressa porque "a
# aplicação está dando erro de permissão" — e o sistema subiria, funcionaria, e
# mostraria a casa inteira para o educador de plantão.
PORT="$((PORTA + 1))" \
DATABASE_URL="$ALVO" DATABASE_APP_URL="$ALVO" \
  node "$RAIZ/backend/dist/main.js" > /tmp/ensaio-recusa.log 2>&1 || true
cobrar "recusa subir quando a conexão passa por cima do RLS" \
  grep -q "RECUSANDO SUBIR" /tmp/ensaio-recusa.log
cobrar "e explica qual variável está trocada" \
  grep -q "DATABASE_APP_URL" /tmp/ensaio-recusa.log

echo
echo "→ derrubando…"
kill "$PID" 2>/dev/null || true
sleep 1
su postgres -c "$PGBIN/psql -h 127.0.0.1 -U postgres -c 'DROP DATABASE IF EXISTS $BANCO'" > /dev/null 2>&1

echo
if [[ $achados -eq 0 ]]; then
  echo "✓ o sistema sobe compilado, num banco virgem, sem nada de desenvolvimento."
  exit 0
fi
echo "✗ $achados achado(s). Não publique isto."
exit 1
