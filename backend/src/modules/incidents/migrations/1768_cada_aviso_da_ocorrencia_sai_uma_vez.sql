-- =============================================================================
-- 1768 — CADA AVISO DA OCORRÊNCIA SAI UMA VEZ (fase 364, a revisão do banco da 1767)
--
-- A 1767 tinha duas marcas para a ocorrência inteira, e a revisão provou num banco à
-- parte três falhas que perdiam ou repetiam o aviso:
--
--  * o reenvio pela fila (358) mandava só o escalonamento e a marca dele fechava também
--    a dos avisos de relato pedido, que nunca tinham saído;
--  * duas varreduras ao mesmo tempo (a troca de versão do servidor) devolviam a mesma
--    pendência, porque nada a reservava;
--  * o aviso de relato pedido não é idempotente (`app_emit_notification` é um INSERT), e
--    todo reenvio, inclusive depois de uma queda no meio da lista, mandava de novo a
--    quem já tinha recebido; e o escalonamento só é único no mesmo dia, e o reenvio
--    que cruza a meia-noite repetia os níveis que já tinham saído.
--
-- Hoje cada destinatário tem a sua marca (cada pessoa que teve o relato pedido e cada
-- nível do escalonamento), quem avisa pergunta o que ainda falta e manda só isso, e a
-- pendência só termina quando nada falta. A varredura reserva o que vai mandar por cinco
-- minutos. A pendência nasce só na transação que abriu a ocorrência, e a que passa de
-- três dias sem sair é dada por abandonada, e o servidor diz no log quais foram.
-- =============================================================================

-- O que saiu, destinatário por destinatário. `alvo` é o identificador da pessoa (relato)
-- ou o nome do nível (escalonamento).
CREATE TABLE IF NOT EXISTS incident_notice_sent (
  incident_id uuid NOT NULL REFERENCES incident_notice_pending(incident_id),
  kind        text NOT NULL CHECK (kind IN ('relato', 'nivel')),
  target      text NOT NULL CHECK (length(target) BETWEEN 1 AND 60),
  sent_at     timestamptz NOT NULL DEFAULT clock_timestamp(),
  PRIMARY KEY (incident_id, kind, target)
);
COMMENT ON TABLE incident_notice_sent IS
  'Cada aviso de ocorrência que saiu (fase 364): a pessoa que teve o relato pedido ou o nível do escalonamento. Quem avisa manda só o que ainda não está aqui. Nada do fato.';
ALTER TABLE incident_notice_sent ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON incident_notice_sent FROM PUBLIC;
REVOKE ALL ON incident_notice_sent FROM rede_app;

-- As duas marcas gerais da 1767 deixam de existir: quem diz o que saiu é a tabela acima,
-- e o fim da pendência é o `sent_at`.
DROP INDEX IF EXISTS ix_incident_notice_pending_aberta;
ALTER TABLE incident_notice_pending DROP COLUMN IF EXISTS notices_sent_at;
ALTER TABLE incident_notice_pending ADD COLUMN IF NOT EXISTS claimed_until timestamptz;
ALTER TABLE incident_notice_pending ADD COLUMN IF NOT EXISTS gave_up_at timestamptz;
CREATE INDEX IF NOT EXISTS ix_incident_notice_pending_aberta ON incident_notice_pending (created_at)
  WHERE sent_at IS NULL AND gave_up_at IS NULL;
COMMENT ON COLUMN incident_notice_pending.claimed_until IS
  'Até quando uma varredura reservou a pendência (1768): outra varredura, de outro processo, não a pega antes disso.';
COMMENT ON COLUMN incident_notice_pending.gave_up_at IS
  'Quando a varredura desistiu (1768): três dias sem o aviso sair. O servidor escreve no log o identificador.';

DROP FUNCTION IF EXISTS app_ocorrencia_avisada(uuid, text);
DROP FUNCTION IF EXISTS app_ocorrencias_por_avisar(integer);

-- A pendência nasce SÓ na transação que abriu a ocorrência (o `opened_at` é o `now()` dela):
-- ninguém planta pendência numa ocorrência antiga para fazer o aviso sair de novo.
CREATE OR REPLACE FUNCTION app_ocorrencia_a_avisar(p_incident uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_house uuid;
BEGIN
  SELECT i.house_id INTO v_house FROM incident i
   WHERE i.id = p_incident AND i.opened_by = app_current_user() AND i.opened_at = now();
  IF v_house IS NULL OR NOT app_quem_chama_esta_ativo() OR NOT coalesce(app_house_in_scope(v_house), false) THEN
    RAISE EXCEPTION 'fora_de_escopo' USING ERRCODE = 'insufficient_privilege';
  END IF;
  INSERT INTO incident_notice_pending (incident_id, house_id) VALUES (p_incident, v_house)
  ON CONFLICT (incident_id) DO NOTHING;
END $$;
REVOKE ALL ON FUNCTION app_ocorrencia_a_avisar(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_ocorrencia_a_avisar(uuid) TO rede_app;

-- Quem pode mexer no aviso de uma ocorrência: o servidor, sem identidade, ou a pessoa que a
-- abriu, com a conta ativa.
CREATE OR REPLACE FUNCTION app_mexe_no_aviso_da_ocorrencia(p_incident uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT coalesce(app_current_user() IS NULL
      OR (app_quem_chama_esta_ativo() AND EXISTS (
            SELECT 1 FROM incident i WHERE i.id = p_incident AND i.opened_by = app_current_user())), false)
$$;
REVOKE ALL ON FUNCTION app_mexe_no_aviso_da_ocorrencia(uuid) FROM PUBLIC;

-- O que ainda falta mandar: quem teve o relato pedido, ainda não respondeu e ainda não foi
-- avisado; e os níveis que já saíram (quem avisa conhece a lista dos níveis).
CREATE OR REPLACE FUNCTION app_aviso_da_ocorrencia(p_incident uuid)
RETURNS TABLE (relato_falta uuid[], niveis_saidos text[], pendente boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF NOT app_mexe_no_aviso_da_ocorrencia(p_incident) THEN
    RAISE EXCEPTION 'fora_de_escopo' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN QUERY
    SELECT coalesce((SELECT array_agg(s.user_id ORDER BY s.user_id) FROM statement_request s
                      WHERE s.entity = 'incident' AND s.entity_id = p_incident AND s.answered_at IS NULL
                        AND NOT EXISTS (SELECT 1 FROM incident_notice_sent n
                                         WHERE n.incident_id = p_incident AND n.kind = 'relato'
                                           AND n.target = s.user_id::text)), '{}'),
           coalesce((SELECT array_agg(n.target ORDER BY n.target) FROM incident_notice_sent n
                      WHERE n.incident_id = p_incident AND n.kind = 'nivel'), '{}'),
           EXISTS (SELECT 1 FROM incident_notice_pending p
                    WHERE p.incident_id = p_incident AND p.sent_at IS NULL AND p.gave_up_at IS NULL);
END $$;
REVOKE ALL ON FUNCTION app_aviso_da_ocorrencia(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_aviso_da_ocorrencia(uuid) TO rede_app;

-- Marca um destinatário que recebeu; repetir não faz nada. Sem pendência, não marca.
CREATE OR REPLACE FUNCTION app_ocorrencia_avisada(p_incident uuid, p_kind text, p_target text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF NOT app_mexe_no_aviso_da_ocorrencia(p_incident) THEN
    RAISE EXCEPTION 'fora_de_escopo' USING ERRCODE = 'insufficient_privilege';
  END IF;
  INSERT INTO incident_notice_sent (incident_id, kind, target)
  SELECT p.incident_id, p_kind, p_target FROM incident_notice_pending p WHERE p.incident_id = p_incident
  ON CONFLICT DO NOTHING;
END $$;
REVOKE ALL ON FUNCTION app_ocorrencia_avisada(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_ocorrencia_avisada(uuid, text, text) TO rede_app;

-- A pendência termina quando quem avisa diz que nada mais falta.
CREATE OR REPLACE FUNCTION app_ocorrencia_concluida(p_incident uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF NOT app_mexe_no_aviso_da_ocorrencia(p_incident) THEN
    RAISE EXCEPTION 'fora_de_escopo' USING ERRCODE = 'insufficient_privilege';
  END IF;
  UPDATE incident_notice_pending SET sent_at = coalesce(sent_at, clock_timestamp()), claimed_until = NULL
   WHERE incident_id = p_incident;
END $$;
REVOKE ALL ON FUNCTION app_ocorrencia_concluida(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_ocorrencia_concluida(uuid) TO rede_app;

-- A varredura: reserva por cinco minutos as pendências com mais de p_segundos e menos de três
-- dias, que nenhuma outra varredura reservou, e devolve o que o aviso precisa saber, sem o
-- fato. As de mais de três dias são dadas por abandonadas e voltam marcadas, para o log.
-- Só sem identidade: é o servidor, e não uma pessoa, quem varre.
CREATE OR REPLACE FUNCTION app_ocorrencias_por_avisar(p_segundos integer)
RETURNS TABLE (incident_id uuid, house_id uuid, opened_by uuid, category text,
               health_related boolean, medication_related boolean, offline boolean,
               happened_at timestamptz, abandonada boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF app_current_user() IS NOT NULL THEN
    RAISE EXCEPTION 'so_o_servidor' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN QUERY
    WITH desistiu AS (
      UPDATE incident_notice_pending p SET gave_up_at = clock_timestamp()
       WHERE p.sent_at IS NULL AND p.gave_up_at IS NULL
         AND p.created_at <= clock_timestamp() - interval '3 days'
      RETURNING p.incident_id
    ), vez AS (
      UPDATE incident_notice_pending p
         SET attempts = p.attempts + 1, claimed_until = clock_timestamp() + interval '5 minutes'
       WHERE p.sent_at IS NULL AND p.gave_up_at IS NULL
         AND (p.claimed_until IS NULL OR p.claimed_until < clock_timestamp())
         AND p.created_at < clock_timestamp() - make_interval(secs => greatest(p_segundos, 30))
         AND p.created_at > clock_timestamp() - interval '3 days'
      RETURNING p.incident_id
    )
    SELECT i.id, i.house_id, i.opened_by, i.category, i.health_related, i.medication_related,
           i.offline, i.happened_at, false
      FROM vez v JOIN incident i ON i.id = v.incident_id
    UNION ALL
    SELECT i.id, i.house_id, i.opened_by, i.category, i.health_related, i.medication_related,
           i.offline, i.happened_at, true
      FROM desistiu d JOIN incident i ON i.id = d.incident_id;
END $$;
REVOKE ALL ON FUNCTION app_ocorrencias_por_avisar(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_ocorrencias_por_avisar(integer) TO rede_app;
