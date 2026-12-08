-- =============================================================================
-- 1767 — O AVISO DA OCORRÊNCIA NÃO SE PERDE (fase 364)
--
-- A ocorrência é gravada numa transação e o aviso (ao líder, à técnica, à
-- coordenação, à Enfermagem, à Subgerência e a quem teve o relato pedido) sai
-- DEPOIS, pelo barramento do próprio processo. Se o servidor cair entre gravar e
-- avisar, ou se o ouvinte falhar (o banco reiniciando, por exemplo), a ocorrência
-- fica registrada e ninguém é avisado. O reenvio da fila (358) cobria só quem
-- reenvia; a educadora que viu a ocorrência na lista não reenvia nada.
--
-- Hoje a abertura anota, na MESMA transação, que o aviso está por sair; o servidor
-- marca quando cada parte saiu sem falha; e uma varredura, no próprio servidor,
-- manda de novo o que ficou por sair. O escalonamento é único por ocorrência e
-- nível (`app_emit_escalation`), e o aviso de relato pedido tem a sua própria marca,
-- para não chegar duas vezes.
--
-- A tabela guarda só o identificador e as marcas: nada do fato.
-- =============================================================================

CREATE TABLE IF NOT EXISTS incident_notice_pending (
  incident_id     uuid PRIMARY KEY REFERENCES incident(id),
  house_id        uuid NOT NULL REFERENCES house(id),
  created_at      timestamptz NOT NULL DEFAULT clock_timestamp(),
  -- O aviso a cada pessoa que teve o relato pedido (1666) saiu.
  notices_sent_at timestamptz,
  -- O escalonamento saiu para todos os níveis. Com as duas marcas, a pendência acabou.
  sent_at         timestamptz,
  -- Quantas vezes a varredura tentou. Fica para quem investiga um aviso que não chegou.
  attempts        integer NOT NULL DEFAULT 0 CHECK (attempts >= 0)
);
COMMENT ON TABLE incident_notice_pending IS
  'O aviso da ocorrência por sair (fase 364): anotado na mesma transação da abertura, marcado quando os avisos diretos e o escalonamento saem sem falha, e reenviado pela varredura do servidor enquanto não sai. Só o identificador e as marcas; nada do fato.';
CREATE INDEX IF NOT EXISTS ix_incident_notice_pending_aberta ON incident_notice_pending (created_at)
  WHERE sent_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_fk_incident_notice_pending_house ON incident_notice_pending (house_id);

-- A aplicação lê e escreve só pelas funções abaixo.
ALTER TABLE incident_notice_pending ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON incident_notice_pending FROM PUBLIC;
REVOKE ALL ON incident_notice_pending FROM rede_app;

-- A pendência nasce na transação da abertura, pela pessoa que abriu. Repetir não duplica.
CREATE OR REPLACE FUNCTION app_ocorrencia_a_avisar(p_incident uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_house uuid;
BEGIN
  SELECT i.house_id INTO v_house FROM incident i
   WHERE i.id = p_incident AND i.opened_by = app_current_user();
  IF v_house IS NULL OR NOT app_quem_chama_esta_ativo() OR NOT coalesce(app_house_in_scope(v_house), false) THEN
    RAISE EXCEPTION 'fora_de_escopo' USING ERRCODE = 'insufficient_privilege';
  END IF;
  INSERT INTO incident_notice_pending (incident_id, house_id) VALUES (p_incident, v_house)
  ON CONFLICT (incident_id) DO NOTHING;
END $$;
REVOKE ALL ON FUNCTION app_ocorrencia_a_avisar(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_ocorrencia_a_avisar(uuid) TO rede_app;

-- Marca uma parte como saída: 'diretos' (os avisos de relato pedido) ou 'escalonamento'.
-- Pela pessoa que abriu, logo depois de avisar; ou pela varredura, sem identidade.
CREATE OR REPLACE FUNCTION app_ocorrencia_avisada(p_incident uuid, p_parte text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF p_parte NOT IN ('diretos', 'escalonamento') THEN
    RAISE EXCEPTION 'parte_invalida' USING ERRCODE = 'check_violation';
  END IF;
  IF app_current_user() IS NOT NULL AND NOT EXISTS (
       SELECT 1 FROM incident i WHERE i.id = p_incident AND i.opened_by = app_current_user()) THEN
    RAISE EXCEPTION 'fora_de_escopo' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_parte = 'diretos' THEN
    UPDATE incident_notice_pending SET notices_sent_at = coalesce(notices_sent_at, clock_timestamp())
     WHERE incident_id = p_incident;
  ELSE
    UPDATE incident_notice_pending SET sent_at = coalesce(sent_at, clock_timestamp()),
           notices_sent_at = coalesce(notices_sent_at, clock_timestamp())
     WHERE incident_id = p_incident;
  END IF;
END $$;
REVOKE ALL ON FUNCTION app_ocorrencia_avisada(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_ocorrencia_avisada(uuid, text) TO rede_app;

-- O que a varredura reenvia: as pendências com mais de p_segundos, de até três dias
-- (ocorrência mais antiga que isso já não é aviso, é histórico), com o que o aviso
-- precisa saber e nada do fato. Só sem identidade: é o servidor, e não uma pessoa,
-- quem varre. Cada chamada conta uma tentativa.
CREATE OR REPLACE FUNCTION app_ocorrencias_por_avisar(p_segundos integer)
RETURNS TABLE (incident_id uuid, house_id uuid, opened_by uuid, category text,
               health_related boolean, medication_related boolean, offline boolean,
               happened_at timestamptz, diretos_pendentes boolean, cobrados uuid[])
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF app_current_user() IS NOT NULL THEN
    RAISE EXCEPTION 'so_o_servidor' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN QUERY
    WITH vez AS (
      UPDATE incident_notice_pending p SET attempts = p.attempts + 1
       WHERE p.sent_at IS NULL
         AND p.created_at < clock_timestamp() - make_interval(secs => greatest(p_segundos, 30))
         AND p.created_at > clock_timestamp() - interval '3 days'
      RETURNING p.incident_id, p.notices_sent_at
    )
    SELECT i.id, i.house_id, i.opened_by, i.category, i.health_related, i.medication_related,
           i.offline, i.happened_at, v.notices_sent_at IS NULL,
           coalesce((SELECT array_agg(s.user_id) FROM statement_request s
                      WHERE s.entity = 'incident' AND s.entity_id = i.id), '{}')
      FROM vez v JOIN incident i ON i.id = v.incident_id;
END $$;
REVOKE ALL ON FUNCTION app_ocorrencias_por_avisar(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_ocorrencias_por_avisar(integer) TO rede_app;
