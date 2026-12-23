#!/usr/bin/env bash
# ============================================================
# O VIGIA (fase 404): o serviço travado volta sozinho.
#
#   sudo install -o root -g root -m 755 scripts/vigia.sh /usr/local/sbin/rede-acolher-vigia
#   sudo cp scripts/servidor/rede-acolher-vigia.cron /etc/cron.d/rede-acolher-vigia
#
# O systemd religa o serviço que CAI; o que fica de pé sem responder, ele não vê. De minuto em
# minuto isto pergunta /health. Na terceira falha seguida reinicia o serviço, no máximo uma vez
# a cada quinze minutos. Se quem não responde é o banco, não reinicia nada: avisa.
# Calado quando está tudo bem; o que ele escreve, o cron manda por e-mail à TI.
#
# Ele mora no mesmo servidor: se a máquina ou a internet do Pão cair, quem avisa é alguém de
# fora (§12.13).
# ============================================================
set -uo pipefail
PASTA="${VIGIA_DIR:-/run/rede-acolher-vigia}"
SAUDE="${VIGIA_SAUDE:-http://127.0.0.1:3000/api/v1/health}"
SERVICO="${VIGIA_SERVICO:-rede-acolher}"
umask 077
mkdir -p "$PASTA" || exit 1
AGORA=$(date +%s)
numero() { local n; n=$(cat "$PASTA/$1" 2>/dev/null); [[ "$n" =~ ^[0-9]+$ ]] && echo "$n" || echo 0; }

if curl -fsS -m 10 -o /dev/null "$SAUDE" 2>/dev/null; then
  [ "$(numero falhas)" -ge 3 ] && echo "O Rede Acolher voltou a responder em $(date '+%d/%m %H:%M')."
  echo 0 > "$PASTA/falhas"
  exit 0
fi

FALHAS=$(( $(numero falhas) + 1 ))
echo "$FALHAS" > "$PASTA/falhas"
[ "$FALHAS" -lt 3 ] && exit 0

if ! pg_isready -q -t 5; then
  # Uma vez a cada quinze minutos, e não uma por minuto.
  if [ $(( AGORA - $(numero avisou) )) -ge 900 ]; then
    echo "$AGORA" > "$PASTA/avisou"
    echo "O Rede Acolher não responde porque o BANCO não responde ($(date '+%d/%m %H:%M')). Confira o PostgreSQL e o espaço em disco."
  fi
  exit 1
fi

[ $(( AGORA - $(numero reiniciou) )) -lt 900 ] && exit 1
echo "$AGORA" > "$PASTA/reiniciou"
echo "O Rede Acolher ficou $FALHAS minutos sem responder; reiniciei o serviço em $(date '+%d/%m %H:%M')."
systemctl restart "$SERVICO"
