-- =============================================================================
-- 1765 — A ATA FECHADA NÃO RECEBE LINHA, TAMBÉM NO BANCO (fase 358)
--
-- A revisão do banco da 1764 achou: o servidor conferia se a ATA estava aberta
-- numa transação e gravava a linha em outra, e nem a política nem o gatilho de
-- quem escreve (1673) olham o estado da ATA. Com a fila despejando as linhas da
-- noite enquanto o líder fecha a ATA, uma linha entrava na ATA já fechada, que é
-- justamente o que a fase quis impedir.
--
-- O gatilho lê o estado da ATA travando a linha dela (FOR SHARE): o fechamento,
-- que é um UPDATE na ATA, espera a linha terminar, ou a linha espera o fechamento
-- e é recusada. É SECURITY DEFINER só para poder travar a linha da ATA (a
-- aplicação lê a ATA, mas travar pede mais); devolve só a recusa, nada da ATA.
-- Sem sessão é a manutenção do banco, que não passa por ele.
-- =============================================================================

CREATE OR REPLACE FUNCTION app_trava_linha_na_ata_fechada() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp AS $$
DECLARE v_status text;
BEGIN
  IF app_current_user() IS NULL THEN RETURN NEW; END IF;
  SELECT status INTO v_status FROM ata WHERE id = NEW.ata_id FOR SHARE;
  IF v_status IN ('fechada', 'fechada_com_pendencia') THEN
    RAISE EXCEPTION 'ata_fechada' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;

REVOKE ALL ON FUNCTION app_trava_linha_na_ata_fechada() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_linha_na_ata_fechada ON ata_note;
CREATE TRIGGER trg_linha_na_ata_fechada BEFORE INSERT ON ata_note
  FOR EACH ROW EXECUTE FUNCTION app_trava_linha_na_ata_fechada();

-- -----------------------------------------------------------------------------
-- O IDENTIFICADOR DA FILA É DE QUEM ESCREVEU (as duas revisões da 1764).
--
-- Único na instituição inteira, o `client_op_id` de outra pessoa colidia, e a
-- linha de quem envia era respondida como "já registrada" e apagada do aparelho
-- sem nunca existir. Único por autor, a colisão só acontece com a própria linha,
-- que é o reenvio.
-- -----------------------------------------------------------------------------
DROP INDEX IF EXISTS uq_ata_note_client_op;
CREATE UNIQUE INDEX IF NOT EXISTS uq_ata_note_autor_client_op ON ata_note (author_id, client_op_id)
  WHERE client_op_id IS NOT NULL;

-- -----------------------------------------------------------------------------
-- A HORA EM QUE A LINHA CHEGOU É DO BANCO (revisão da 1764).
--
-- Desde a 358 a tela mostra as duas horas lado a lado, e a aplicação podia
-- escrever `created_at` (a concessão era da tabela inteira): uma linha "chegou"
-- quando o corpo dissesse. A aplicação escreve só as colunas que preenche.
-- -----------------------------------------------------------------------------
REVOKE INSERT ON ata_note FROM rede_app;
GRANT INSERT (ata_id, house_id, author_id, body, restricted, happened_at, offline, client_op_id)
  ON ata_note TO rede_app;
