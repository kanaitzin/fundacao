-- =============================================================================
-- 1764 — A LINHA DA ATA GUARDADA SEM SINAL (fase 358)
--
-- Escolhido pelo dono em 06/12, entre as melhorias de
-- `docs/historico/melhorias-para-ponderar-06-12.md` (item 3): a linha da ATA é o
-- que mais se escreve à noite, quando o sinal falha, e desde a fase 267 ela dizia
-- *NÃO foi salvo*. Agora ela vai à fila do aparelho, como a chamada e a passagem,
-- e sobe quando o sinal volta.
--
-- Três coisas que a fila pede ao banco:
--
-- 1. NÃO GRAVAR DUAS VEZES. A fila reenvia o que não teve resposta. A linha leva
--    o identificador da operação (`client_op_id`), único, e o reenvio encontra a
--    linha que já existe. A ATA não se apaga: linha repetida seria para sempre.
--
-- 2. A HORA DE VERDADE. A linha guarda a hora em que foi escrita no aparelho
--    (`happened_at`), e é por ela que a ATA se ordena; a hora em que chegou ao
--    servidor continua em `created_at`, e `offline` diz que veio da fila. Quem
--    lê a ATA vê as duas quando são diferentes.
--
--    A hora do aparelho não é qualquer hora. Até aqui o servidor aceitava a
--    `happenedAt` do corpo sem limite nenhum, e uma linha podia nascer com data
--    de um mês atrás ou do ano que vem, no meio de uma ATA de outro dia. A trava
--    abaixo recusa a hora que ainda não chegou (com cinco minutos para o relógio
--    do aparelho) e a de mais de 72 horas, que é mais do que um fim de semana sem
--    sinal; e sem sessão é a manutenção do banco, que não passa por ela.
--
-- 3. A ATA FECHADA. A linha que sobe depois de o líder fechar a ATA não entra
--    nela (o servidor recusa com frase, e a fila abre o conflito para a
--    coordenação decidir; o caminho é o adendo). Isso é do servidor, e não daqui:
--    a mesma recusa vale para quem escreve com sinal.
-- =============================================================================

ALTER TABLE ata_note ADD COLUMN IF NOT EXISTS offline boolean NOT NULL DEFAULT false;
ALTER TABLE ata_note ADD COLUMN IF NOT EXISTS client_op_id text;
ALTER TABLE ata_note DROP CONSTRAINT IF EXISTS ata_note_client_op_tamanho;
ALTER TABLE ata_note ADD CONSTRAINT ata_note_client_op_tamanho
  CHECK (client_op_id IS NULL OR length(client_op_id) BETWEEN 8 AND 100);

CREATE UNIQUE INDEX IF NOT EXISTS uq_ata_note_client_op ON ata_note (client_op_id)
  WHERE client_op_id IS NOT NULL;

COMMENT ON COLUMN ata_note.offline IS
  'A linha foi escrita sem sinal e subiu pela fila do aparelho (fase 358).';
COMMENT ON COLUMN ata_note.client_op_id IS
  'O identificador da operação da fila: o reenvio encontra a linha e não grava outra.';

CREATE OR REPLACE FUNCTION app_trava_hora_da_linha() RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public, pg_temp AS $$
BEGIN
  IF app_current_user() IS NULL THEN RETURN NEW; END IF;
  IF NEW.happened_at > clock_timestamp() + interval '5 minutes' THEN
    RAISE EXCEPTION 'hora_da_linha_no_futuro' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.happened_at < clock_timestamp() - interval '72 hours' THEN
    RAISE EXCEPTION 'hora_da_linha_antiga' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_hora_da_linha ON ata_note;
CREATE TRIGGER trg_hora_da_linha BEFORE INSERT ON ata_note
  FOR EACH ROW EXECUTE FUNCTION app_trava_hora_da_linha();
