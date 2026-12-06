-- ============================================================
-- A ESPERA QUE VENCE, E A NOTA DA CASA (fase 355, as revisões da 1760)
-- ============================================================
-- O que a revisão de segurança achou na portaria das oito casas, e o que o dono
-- decidiu em 06/12 (não pergunte de novo):
--   * a portaria lê, nas visitas de hoje, só as observações que a portaria
--     escreveu; a da equipe da casa aparece como *a casa deixou observação*,
--     sem o texto;
--   * a saída e a volta das crianças pelo portão valem nas oito casas, como as
--     visitas (é a mesma `app_registra_visita`; nada muda aqui);
--   * o Líder Noturno Geral continua liberando a espera nas oito, e passa a ser
--     avisado (no servidor, o nível `lider_noturno`).
--
-- 1. A espera vale no dia em que a pessoa chegou. A casa não decide, e a
--    pessoa não entra, por uma espera de outro dia; a portaria só a encerra
--    como *foi embora*.
-- 2. *Entrou* confere de novo, na hora de entrar, o que valia quando a pessoa
--    chegou: o contato ativo e autorizado, o combinado, e a criança ainda na
--    mesma casa. Entre a liberação e a entrada, a técnica pode ter tirado a
--    autorização.
-- 3. Os textos livres têm tamanho: a nota no portão, a da casa e a do desfecho
--    em 500, o documento em 60, o motivo do limite em 300.
-- 4. As visitas do dia no portão: a observação da casa só para quem não é da
--    portaria.

-- ------------------------------------------------------------
-- 3. O tamanho dos textos (antes das funções, que repetem a conta)
-- ------------------------------------------------------------
ALTER TABLE visit_wait DROP CONSTRAINT IF EXISTS visit_wait_tamanhos;
ALTER TABLE visit_wait ADD CONSTRAINT visit_wait_tamanhos CHECK (
  length(document_checked) <= 60 AND coalesce(length(note), 0) <= 500
  AND coalesce(length(decision_note), 0) <= 500 AND coalesce(length(outcome_note), 0) <= 500);
ALTER TABLE house_visit_limit DROP CONSTRAINT IF EXISTS house_visit_limit_tamanho;
ALTER TABLE house_visit_limit ADD CONSTRAINT house_visit_limit_tamanho
  CHECK (coalesce(length(reason), 0) <= 300);

-- O dia da espera, no fuso da instituição.
CREATE OR REPLACE FUNCTION app_espera_de_hoje(p_chegou timestamptz) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$ SELECT (p_chegou AT TIME ZONE app_fuso())::date = app_hoje() $$;

-- ------------------------------------------------------------
-- 1 e 2. A decisão e o desfecho
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION app_visita_decidir(p_wait uuid, p_liberar boolean, p_nota text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE w visit_wait%ROWTYPE;
BEGIN
  SELECT * INTO w FROM visit_wait WHERE id = p_wait FOR UPDATE;
  IF w.id IS NULL OR NOT app_registra_visita(w.house_id) THEN
    RAISE EXCEPTION 'espera_inexistente' USING ERRCODE = 'no_data_found';
  END IF;
  IF NOT app_decide_espera_de_visita(w.house_id) THEN
    RAISE EXCEPTION 'espera_e_da_casa' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF w.outcome IS NOT NULL THEN RAISE EXCEPTION 'espera_encerrada'; END IF;
  IF w.decision IS NOT NULL THEN RAISE EXCEPTION 'espera_ja_decidida'; END IF;
  IF NOT app_espera_de_hoje(w.arrived_at) THEN RAISE EXCEPTION 'espera_vencida'; END IF;
  IF p_liberar IS NULL THEN RAISE EXCEPTION 'decisao_obrigatoria'; END IF;
  IF NOT p_liberar AND coalesce(length(btrim(p_nota)), 0) < 5 THEN
    RAISE EXCEPTION 'motivo_obrigatorio';
  END IF;
  IF length(btrim(coalesce(p_nota, ''))) > 500 THEN RAISE EXCEPTION 'texto_longo'; END IF;
  UPDATE visit_wait
     SET decision = CASE WHEN p_liberar THEN 'liberada' ELSE 'nao_liberada' END,
         decided_at = now(), decided_by = app_current_user(),
         decision_note = nullif(btrim(coalesce(p_nota, '')), '')
   WHERE id = p_wait;
  INSERT INTO audit_event (actor_id, house_id, action, entity, entity_id, detail)
  VALUES (app_current_user(), w.house_id, 'visita.espera_decisao', 'visit_wait', p_wait,
          jsonb_build_object('liberada', p_liberar));
END $$;

CREATE OR REPLACE FUNCTION app_visita_desfecho(p_wait uuid, p_entrou boolean, p_nota text)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE w visit_wait%ROWTYPE; c person_contact%ROWTYPE; v_casa uuid; v_fora text; v_id uuid;
BEGIN
  SELECT * INTO w FROM visit_wait WHERE id = p_wait FOR UPDATE;
  IF w.id IS NULL OR NOT app_registra_visita(w.house_id) THEN
    RAISE EXCEPTION 'espera_inexistente' USING ERRCODE = 'no_data_found';
  END IF;
  IF w.outcome IS NOT NULL THEN RAISE EXCEPTION 'espera_encerrada'; END IF;
  IF p_entrou IS NULL THEN RAISE EXCEPTION 'desfecho_obrigatorio'; END IF;
  IF length(btrim(coalesce(p_nota, ''))) > 500 THEN RAISE EXCEPTION 'texto_longo'; END IF;
  IF p_entrou THEN
    IF w.decision IS DISTINCT FROM 'liberada' THEN RAISE EXCEPTION 'espera_nao_liberada'; END IF;
    IF NOT app_espera_de_hoje(w.arrived_at) THEN RAISE EXCEPTION 'espera_vencida'; END IF;
    -- O que valia quando a pessoa chegou, conferido de novo na hora de entrar.
    SELECT * INTO c FROM person_contact WHERE id = w.contact_id FOR UPDATE;
    SELECT s.house_id INTO v_casa FROM house_stay s
     WHERE s.person_id = w.person_id AND s.status = 'ativa';
    IF v_casa IS DISTINCT FROM w.house_id THEN RAISE EXCEPTION 'crianca_nao_esta_na_casa'; END IF;
    IF NOT c.active OR NOT c.visit_authorized THEN
      RAISE EXCEPTION 'visitante_sem_autorizacao';
    END IF;
    v_fora := app_fora_do_combinado(w.contact_id, now());
    IF v_fora IS NOT NULL THEN RAISE EXCEPTION 'fora_do_combinado: %', v_fora; END IF;
    IF EXISTS (SELECT 1 FROM visit WHERE contact_id = w.contact_id AND ended_at IS NULL) THEN
      RAISE EXCEPTION 'visita_ja_aberta';
    END IF;
    -- A casa liberou: a entrada não passa de novo pelo limite da hora.
    INSERT INTO visit (house_id, person_id, contact_id, document_checked, started_by, start_note)
    VALUES (w.house_id, w.person_id, w.contact_id, w.document_checked, app_current_user(),
            left(nullif(btrim(concat_ws(' ', w.note, p_nota)), ''), 1000))
    RETURNING id INTO v_id;
    INSERT INTO audit_event (actor_id, house_id, action, entity, entity_id, detail)
    VALUES (app_current_user(), w.house_id, 'visita.entrada', 'visit', v_id,
            jsonb_build_object('excecao', false, 'espera', p_wait));
  END IF;
  UPDATE visit_wait
     SET outcome = CASE WHEN p_entrou THEN 'entrou' ELSE 'foi_embora' END,
         outcome_at = now(), outcome_by = app_current_user(),
         outcome_note = nullif(btrim(coalesce(p_nota, '')), ''), visit_id = v_id
   WHERE id = p_wait;
  INSERT INTO audit_event (actor_id, house_id, action, entity, entity_id, detail)
  VALUES (app_current_user(), w.house_id, 'visita.espera_desfecho', 'visit_wait', p_wait,
          jsonb_build_object('entrou', p_entrou));
  RETURN v_id;
END $$;

-- ------------------------------------------------------------
-- 4. As visitas do dia no portão, com a observação da casa só para a casa
-- ------------------------------------------------------------
-- A portaria das oito casas não lê o que a equipe escreveu sobre a visita
-- (decisão de 06/12): lê a observação que a portaria escreveu, e da outra
-- sabe só que existe. A autoria é o cargo de quem escreveu, na época.
DROP FUNCTION IF EXISTS app_visitas_do_dia_no_portao(uuid, date);
CREATE FUNCTION app_visitas_do_dia_no_portao(p_house uuid, p_dia date)
RETURNS TABLE (id uuid, visitante text, acolhido text, entrou_em timestamptz, saiu_em timestamptz,
               minutos integer, nota_entrada text, nota_saida text, excecao boolean, pela_espera boolean,
               nota_entrada_da_casa boolean, nota_saida_da_casa boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_portaria boolean := app_current_role()::text = 'portaria';
BEGIN
  IF NOT app_registra_visita(p_house) THEN
    RAISE EXCEPTION 'fora_de_escopo' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN QUERY
    SELECT x.id, x.visitante, x.acolhido, x.entrou_em, x.saiu_em, x.minutos,
           CASE WHEN v_portaria AND NOT x.entrada_portaria THEN NULL ELSE x.start_note END,
           CASE WHEN v_portaria AND NOT x.saida_portaria THEN NULL ELSE x.end_note END,
           x.excecao, x.pela_espera,
           v_portaria AND NOT x.entrada_portaria AND x.start_note IS NOT NULL,
           v_portaria AND NOT x.saida_portaria AND x.end_note IS NOT NULL
      FROM (
        SELECT v.id, coalesce(nullif(c.social_name, ''), c.name) AS visitante,
               coalesce(nullif(p.social_name, ''), p.full_name) AS acolhido,
               v.started_at AS entrou_em, v.ended_at AS saiu_em,
               (extract(epoch FROM coalesce(v.ended_at, now()) - v.started_at) / 60)::integer AS minutos,
               v.start_note, v.end_note, v.exception_reason IS NOT NULL AS excecao,
               EXISTS (SELECT 1 FROM visit_wait w WHERE w.visit_id = v.id) AS pela_espera,
               coalesce(app_user_cargo_em(v.started_by, v.started_at) = 'portaria', false) AS entrada_portaria,
               coalesce(app_user_cargo_em(v.ended_by, v.ended_at) = 'portaria', false) AS saida_portaria
          FROM visit v
          JOIN person_contact c ON c.id = v.contact_id
          JOIN person p ON p.id = v.person_id
         WHERE v.house_id = p_house
           AND (v.started_at AT TIME ZONE app_fuso())::date = coalesce(p_dia, app_hoje())
      ) x
     ORDER BY x.entrou_em DESC;
END $$;

REVOKE ALL ON FUNCTION app_espera_de_hoje(timestamptz), app_visitas_do_dia_no_portao(uuid, date)
  FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_espera_de_hoje(timestamptz), app_visitas_do_dia_no_portao(uuid, date)
  TO rede_app;
