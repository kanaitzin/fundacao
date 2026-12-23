#!/usr/bin/env bash
#
# BACKUP — o banco e os DOIS acervos que vivem fora dele.
#
# O que este script salva:
#   1. o banco inteiro, em formato `custom` (comprimido, restaurável seletivamente);
#   2. `ARQUIVOS_DIR` — os objetos do dossiê do acolhido: certidão, foto, laudo;
#   3. `ARQUIVO_DRIVE_DIR` — as cópias documentais arquivadas.
#
# O que ele NÃO salva, e é de propósito:
#   * a `CREDENTIAL_KEY`. Ela cifra as credenciais de acesso dos acolhidos
#     (gov.br, INSS, banco). Guardada junto do backup, deixa o cofre aberto
#     para quem encontrar a cópia; sem ela, o backup devolve bytes ilegíveis.
#     A chave vive em outro lugar, com outro dono, e é responsabilidade da
#     Fundação. Este script LEMBRA disso toda vez, e não faz por conta.
#
# Uso:
#   bash scripts/backup.sh [destino]
#
# Um backup que nunca foi restaurado não é backup: é uma esperança guardada em
# disco. Rode `scripts/restaurar.sh --ensaio` de vez em quando.

set -euo pipefail
# O que se copia é dado de criança: só o dono da cópia lê (fase 404).
umask 077

DESTINO="${1:-${BACKUP_DIR:-/var/backups/rede-acolher}}"
BANCO="${DATABASE_URL:?defina DATABASE_URL}"
DOSSIE="${ARQUIVOS_DIR:-./.arquivos}"
ACERVO="${ARQUIVO_DRIVE_DIR:-/var/lib/rede-acolher/arquivo}"
RETER_DIAS="${BACKUP_RETER_DIAS:-30}"

# O carimbo é a hora de Porto Alegre, e não a do servidor: quem procura o
# backup "de antes da reunião de terça" pensa na hora da casa.
CARIMBO="$(TZ=America/Sao_Paulo date +%Y-%m-%d-%H%M)"
PASTA="$DESTINO/$CARIMBO"

PGBIN="$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1 || true)"
DUMP="${PGBIN:+$PGBIN/}pg_dump"
PSQL="${PGBIN:+$PGBIN/}psql"

# O PAINEL DE SAÚDE DA IMPLANTAÇÃO (fase 185) lê daqui que o backup rodou, e
# como terminou. Só metadado: o carimbo e o tamanho, nunca o caminho de nada
# de dentro. Anotar não derruba o backup: se o banco não responder, avisa e
# segue. O ensaio de restauração faz um backup descartável e não anota
# (BACKUP_NAO_ANOTAR=1): ele não é o backup da casa.
anotar() {
  [[ "${BACKUP_NAO_ANOTAR:-}" == "1" ]] && return 0
  "$PSQL" -X -q -v ON_ERROR_STOP=1 -c \
    "SELECT app_anotar_implantacao('backup', $1, jsonb_build_object('carimbo', '$CARIMBO', 'mb', ${2:-0}))" \
    "$BANCO" > /dev/null 2>&1 || echo "⚠ não consegui anotar o backup no painel de saúde da implantação."
}
trap 'anotar false' ERR

mkdir -p "$PASTA"
echo "→ banco…"
# --no-owner: os objetos ficam com o dono do destino. Amarrar o dump aos donos do
# servidor de origem faz a restauração falhar exatamente quando ela é necessária:
# em OUTRA máquina.
# As PERMISSÕES vêm junto (fase 290). Até a 289 o dump ia com --no-privileges, e
# a cópia voltava sem nenhum GRANT ao rede_app: o sistema restaurado não lia nem a
# tabela das casas (provado em 08/11, permission denied). E elas são parte da
# segurança: o GRANT por coluna da 1679 e o que a 1680 tirou só existem nelas.
# Reaplicar à mão depois de restaurar (GRANT ... ON ALL TABLES) desfaria as duas
# sem aviso. O destino precisa do papel rede_app, que a instalação cria.
"$DUMP" --format=custom --no-owner --file="$PASTA/banco.dump" "$BANCO"
# E o que protege o banco de origem, ao lado do dump: a restauração de verdade compara
# o destino com esta lista (scripts/o-que-protege-o-banco.sql). Só nomes de tabela,
# coluna, função e papel; nenhum dado.
"$PSQL" -X -tA -v ON_ERROR_STOP=1 -f "$(dirname "${BASH_SOURCE[0]}")/o-que-protege-o-banco.sql" "$BANCO" \
  > "$PASTA/PERMISSOES.txt"

for par in "dossie:$DOSSIE" "acervo:$ACERVO"; do
  nome="${par%%:*}"; caminho="${par#*:}"
  if [[ -d "$caminho" ]]; then
    echo "→ $nome ($caminho)…"
    tar -czf "$PASTA/$nome.tar.gz" -C "$(dirname "$caminho")" "$(basename "$caminho")"
  else
    # Diretório ausente é AVISO, e não silêncio: o banco continuaria dizendo
    # que o arquivo existe, e a falta só apareceria na restauração.
    echo "⚠ $nome não encontrado em $caminho — nada salvo deste acervo."
  fi
done

# A soma existe para responder "este arquivo é o mesmo que saiu de lá?" — a
# mesma pergunta que a cópia documental faz ao Drive.
( cd "$PASTA" && sha256sum ./* > SOMAS.txt )

cat > "$PASTA/LEIA-ME.txt" <<FIM
Backup do Rede Acolher — $CARIMBO (hora de Porto Alegre)

Conteúdo:
  banco.dump      o banco inteiro (pg_restore --format=custom)
  dossie.tar.gz   objetos do dossiê do acolhido
  acervo.tar.gz   cópias documentais arquivadas
  PERMISSOES.txt  o que protege o banco (permissões, RLS, políticas, donos), para
                  a restauração conferir que o destino ficou igual
  SOMAS.txt       sha256 de cada arquivo acima

O QUE NÃO ESTÁ AQUI, E SEM O QUE ESTE BACKUP NÃO SE RESTAURA INTEIRO:

  CREDENTIAL_KEY — a chave que cifra as credenciais de acesso dos acolhidos.
  Sem ela, o cofre volta como bytes ilegíveis. Com ela guardada JUNTO desta
  pasta, o cofre volta ABERTO para quem encontrar a cópia.
  Ela vive em outro lugar, com outro dono.

Restaurar: bash scripts/restaurar.sh $PASTA <URL-do-banco-destino>
FIM

echo "→ retenção: apagando o que passou de $RETER_DIAS dias…"
find "$DESTINO" -maxdepth 1 -type d -name '20*' -mtime "+$RETER_DIAS" -exec rm -rf {} + 2>/dev/null || true

echo
echo "✓ backup em $PASTA"
du -sh "$PASTA"
trap - ERR
anotar true "$(du -sm "$PASTA" | cut -f1)"
echo
echo "LEMBRETE: a CREDENTIAL_KEY não está aqui, e sem ela o cofre não volta."
echo "Um backup que nunca foi restaurado não é backup."
