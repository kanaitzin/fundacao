-- ============================================================
-- A ESPERA QUE VENCE, E A NOTA DA CASA (fase 355, as revisões da 1760)
-- ============================================================
-- O que as revisões de segurança e do banco acharam na portaria das oito casas,
-- e o que o dono decidiu em 06/12 (não pergunte de novo):
--   * a portaria lê, nas visitas de hoje, só as observações que a portaria
--     escreveu; a da equipe da casa aparece como *a casa deixou observação*;
--   * a saída e a volta das crianças pelo portão valem nas oito casas, como as
--     visitas (é a mesma `app_registra_visita`; nada muda aqui);
--   * o Líder Noturno Geral continua liberando a espera nas oito, e passa a ser
--     avisado (no servidor, o nível `lider_noturno`);
--   * só a portaria registra se a pessoa que aguardava entrou ou foi embora;
--   * a casa decide: a entrada por exceção, que a coordenação, a técnica ou o
--     líder abrem, não é barrada pela hora cheia (e continua contando na hora);
--   * o limite por hora também é da coordenação (a sua casa) e do líder da
--     portaria (as oito), além do Gestor Geral e da Subgerência, para aumentar
--     conforme a necessidade (as salas de visita e o pátio);
--   * as visitas do dia continuam legíveis em qualquer dia.
--
-- 1. A espera vale no dia em que a pessoa chegou. 2. *Entrou* confere de novo a
-- autorização, o combinado e a criança na casa, e trava o contato antes da
-- espera, na mesma ordem da entrada e da espera (corrida provada pela revisão
-- do banco: o 23505 virava 500). 3. Os textos têm tamanho. 4. A observação da
-- casa só para a casa. 5. Quem aguarda não entra por fora da espera. 6. As
-- leituras do portão e das métricas por intervalo de instantes e pelo conjunto
-- das casas (de 3,3 s para 56 ms num ano). 7. O limite: quem define, e a linha
-- mais nova pela hora do relógio, em fila com as entradas.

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
  -- A ordem das travas é a da entrada e da espera: o contato, depois a espera.
  SELECT * INTO w FROM visit_wait WHERE id = p_wait;
  IF w.id IS NULL OR NOT app_registra_visita(w.house_id) THEN
    RAISE EXCEPTION 'espera_inexistente' USING ERRCODE = 'no_data_found';
  END IF;
  -- Só a portaria registra se a pessoa entrou ou foi embora (decisão de 06/12).
  IF coalesce(app_current_role()::text, '') <> 'portaria' THEN
    RAISE EXCEPTION 'desfecho_da_portaria' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT * INTO c FROM person_contact WHERE id = w.contact_id FOR UPDATE;
  SELECT * INTO w FROM visit_wait WHERE id = p_wait FOR UPDATE;
  IF w.outcome IS NOT NULL THEN RAISE EXCEPTION 'espera_encerrada'; END IF;
  IF p_entrou IS NULL THEN RAISE EXCEPTION 'desfecho_obrigatorio'; END IF;
  IF length(btrim(coalesce(p_nota, ''))) > 500 THEN RAISE EXCEPTION 'texto_longo'; END IF;
  IF p_entrou THEN
    IF w.decision IS DISTINCT FROM 'liberada' THEN RAISE EXCEPTION 'espera_nao_liberada'; END IF;
    IF NOT app_espera_de_hoje(w.arrived_at) THEN RAISE EXCEPTION 'espera_vencida'; END IF;
    -- O que valia quando a pessoa chegou, conferido de novo na hora de entrar.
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
DECLARE v_portaria boolean := coalesce(app_current_role()::text, '') = 'portaria';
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

-- ------------------------------------------------------------
-- 5. Quem aguarda não entra por fora da espera; a exceção não é barrada pela hora
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION app_iniciar_visita(p_contact uuid, p_documento text, p_nota text, p_excecao text)
RETURNS TABLE (visita uuid, excecao boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE c person_contact%ROWTYPE; v_casa uuid; v_fora text; v_id uuid; v_lim smallint;
BEGIN
  SELECT * INTO c FROM person_contact WHERE id = p_contact FOR UPDATE;
  SELECT s.house_id INTO v_casa FROM house_stay s
   WHERE s.person_id = c.person_id AND s.status = 'ativa';
  IF c.id IS NULL OR v_casa IS NULL OR NOT app_registra_visita(v_casa) THEN
    RAISE EXCEPTION 'visitante_inexistente' USING ERRCODE = 'no_data_found';
  END IF;
  IF coalesce(length(btrim(p_documento)), 0) < 2 THEN
    RAISE EXCEPTION 'documento_obrigatorio';
  END IF;
  IF EXISTS (SELECT 1 FROM visit WHERE contact_id = p_contact AND ended_at IS NULL) THEN
    RAISE EXCEPTION 'visita_ja_aberta';
  END IF;
  -- Quem aguarda a casa entra pela espera, não por fora dela (revisão do banco:
  -- a entrada direta mais a espera liberada davam duas entradas na hora cheia).
  IF EXISTS (SELECT 1 FROM visit_wait WHERE contact_id = p_contact AND outcome IS NULL) THEN
    RAISE EXCEPTION 'espera_ja_aberta';
  END IF;

  v_fora := app_fora_do_combinado(p_contact, now());
  IF v_fora IS NOT NULL THEN
    IF NOT c.visit_authorized OR NOT c.active THEN
      RAISE EXCEPTION 'fora_do_combinado: %', v_fora;
    END IF;
    IF NOT app_abre_excecao_de_visita() THEN
      RAISE EXCEPTION 'fora_do_combinado: %', v_fora;
    END IF;
    IF coalesce(length(btrim(p_excecao)), 0) < 10 THEN
      RAISE EXCEPTION 'excecao_sem_motivo: %', v_fora;
    END IF;
  END IF;

  -- A casa toda na mesma hora: a trava é por casa, para duas entradas ao mesmo
  -- tempo não passarem juntas do limite. A exceção é a casa decidindo (06/12):
  -- não é barrada pela hora cheia, e conta na hora.
  PERFORM pg_advisory_xact_lock(hashtext('visita_na_hora:' || v_casa::text));
  v_lim := app_limite_de_visitas(v_casa);
  IF v_fora IS NULL AND v_lim IS NOT NULL AND app_visitas_na_hora(v_casa) >= v_lim THEN
    RAISE EXCEPTION 'hora_cheia: %', v_lim;
  END IF;

  INSERT INTO visit (house_id, person_id, contact_id, document_checked, started_by,
                     start_note, exception_reason)
  VALUES (v_casa, c.person_id, p_contact, btrim(p_documento), app_current_user(),
          nullif(btrim(coalesce(p_nota, '')), ''),
          CASE WHEN v_fora IS NOT NULL THEN btrim(p_excecao) END)
  RETURNING id INTO v_id;

  INSERT INTO audit_event (actor_id, house_id, action, entity, entity_id, detail)
  VALUES (app_current_user(), v_casa, 'visita.entrada', 'visit', v_id,
          jsonb_build_object('excecao', v_fora IS NOT NULL));
  RETURN QUERY SELECT v_id, v_fora IS NOT NULL;
END $$;

-- ------------------------------------------------------------
-- 6. As casas do portão como conjunto, e as leituras por intervalo de instantes
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION app_casas_do_portao() RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$ SELECT h.id FROM house h WHERE app_registra_visita(h.id) $$;

DROP POLICY IF EXISTS house_visit_limit_select ON house_visit_limit;
CREATE POLICY house_visit_limit_select ON house_visit_limit FOR SELECT TO rede_app
  USING (house_id = ANY (ARRAY(SELECT app_casas_do_portao())));

-- A hora do relógio como intervalo: usa o índice (house_id, started_at) e tem fim.
CREATE OR REPLACE FUNCTION app_visitas_na_hora(p_house uuid) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT count(*)::int FROM visit v
   WHERE v.house_id = p_house
     AND v.started_at >= (date_trunc('hour', now() AT TIME ZONE app_fuso()) AT TIME ZONE app_fuso())
     AND v.started_at <  ((date_trunc('hour', now() AT TIME ZONE app_fuso()) + interval '1 hour') AT TIME ZONE app_fuso())
$$;

CREATE INDEX IF NOT EXISTS ix_visit_wait_aberta_casa ON visit_wait (house_id, arrived_at) WHERE outcome IS NULL;

CREATE OR REPLACE FUNCTION app_portao_das_casas()
RETURNS TABLE (house_id uuid, codigo text, nome text, limite smallint, na_hora integer,
               na_casa integer, aguardando integer, visitas_hoje integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_de timestamptz := app_hoje()::timestamp AT TIME ZONE app_fuso();
        v_ate timestamptz := (app_hoje() + 1)::timestamp AT TIME ZONE app_fuso();
BEGIN
  RETURN QUERY
    SELECT h.id, h.code, h.name, app_limite_de_visitas(h.id), app_visitas_na_hora(h.id),
           (SELECT count(*)::int FROM visit v WHERE v.house_id = h.id AND v.ended_at IS NULL),
           (SELECT count(*)::int FROM visit_wait w WHERE w.house_id = h.id AND w.outcome IS NULL),
           (SELECT count(*)::int FROM visit v WHERE v.house_id = h.id
              AND v.started_at >= v_de AND v.started_at < v_ate)
      FROM house h
     WHERE h.id = ANY (ARRAY(SELECT app_casas_do_portao()))
     ORDER BY h.code;
END $$;

CREATE OR REPLACE FUNCTION app_esperas_do_portao()
RETURNS TABLE (id uuid, house_id uuid, visitante text, acolhido text, chegou_em timestamptz,
               nota text, decisao text, decidido_em timestamptz, decidido_por text, nota_da_casa text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  RETURN QUERY
    SELECT w.id, w.house_id, coalesce(nullif(c.social_name, ''), c.name),
           coalesce(nullif(p.social_name, ''), p.full_name),
           w.arrived_at, w.note, w.decision, w.decided_at, app_user_display_name(w.decided_by),
           w.decision_note
      FROM visit_wait w
      JOIN person_contact c ON c.id = w.contact_id
      JOIN person p ON p.id = w.person_id
     WHERE w.outcome IS NULL AND w.house_id = ANY (ARRAY(SELECT app_casas_do_portao()))
     ORDER BY w.arrived_at;
END $$;

CREATE OR REPLACE FUNCTION app_metricas_das_visitas(p_de date, p_ate date)
RETURNS TABLE (house_id uuid, visitas integer, minutos_medio integer, minutos_mais_longa integer,
               com_observacao integer, excecoes integer, esperas integer, liberadas integer,
               nao_liberadas integer, foram_embora integer, hora_de_pico smallint, visitas_no_pico integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_casas uuid[]; v_de timestamptz; v_ate timestamptz;
BEGIN
  IF NOT app_le_metricas_de_visita() THEN
    RAISE EXCEPTION 'metricas_da_portaria' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_de IS NULL OR p_ate IS NULL OR p_de > p_ate OR p_ate - p_de > 400 THEN
    RAISE EXCEPTION 'periodo_invalido';
  END IF;
  v_casas := ARRAY(SELECT app_casas_do_portao());
  v_de  := p_de::timestamp AT TIME ZONE app_fuso();
  v_ate := (p_ate + 1)::timestamp AT TIME ZONE app_fuso();
  RETURN QUERY
    WITH vs AS (
      SELECT v.house_id, v.ended_at - v.started_at AS dur,
             (nullif(btrim(coalesce(v.start_note, '')), '') IS NOT NULL
              OR nullif(btrim(coalesce(v.end_note, '')), '') IS NOT NULL) AS obs,
             v.exception_reason IS NOT NULL AS exc,
             extract(hour FROM v.started_at AT TIME ZONE app_fuso())::smallint AS hora
        FROM visit v
       WHERE v.house_id = ANY (v_casas) AND v.started_at >= v_de AND v.started_at < v_ate),
    agg AS (
      SELECT vs.house_id, count(*)::int AS n,
             round(avg(extract(epoch FROM vs.dur) / 60))::int AS med,
             round(max(extract(epoch FROM vs.dur) / 60))::int AS mx,
             count(*) FILTER (WHERE vs.obs)::int AS obs, count(*) FILTER (WHERE vs.exc)::int AS exc
        FROM vs GROUP BY 1),
    pico AS (
      SELECT DISTINCT ON (x.house_id) x.house_id, x.hora, x.n
        FROM (SELECT vs.house_id, vs.hora, count(*)::int AS n FROM vs GROUP BY 1, 2) x
       ORDER BY x.house_id, x.n DESC, x.hora),
    ws AS (
      SELECT w.house_id, count(*)::int AS n,
             count(*) FILTER (WHERE w.decision = 'liberada')::int AS lib,
             count(*) FILTER (WHERE w.decision = 'nao_liberada')::int AS nlib,
             count(*) FILTER (WHERE w.outcome = 'foi_embora')::int AS emb
        FROM visit_wait w
       WHERE w.house_id = ANY (v_casas) AND w.arrived_at >= v_de AND w.arrived_at < v_ate
       GROUP BY 1)
    SELECT k.id, coalesce(a.n, 0), a.med, a.mx, coalesce(a.obs, 0), coalesce(a.exc, 0),
           coalesce(ws.n, 0), coalesce(ws.lib, 0), coalesce(ws.nlib, 0), coalesce(ws.emb, 0),
           pico.hora, coalesce(pico.n, 0)
      FROM unnest(v_casas) AS k(id)
      LEFT JOIN agg a ON a.house_id = k.id
      LEFT JOIN ws ON ws.house_id = k.id
      LEFT JOIN pico ON pico.house_id = k.id;
END $$;

CREATE OR REPLACE FUNCTION app_visitas_por_horario(p_de date, p_ate date)
RETURNS TABLE (house_id uuid, tipo text, chave smallint, n integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_casas uuid[]; v_de timestamptz; v_ate timestamptz;
BEGIN
  IF NOT app_le_metricas_de_visita() THEN
    RAISE EXCEPTION 'metricas_da_portaria' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_de IS NULL OR p_ate IS NULL OR p_de > p_ate OR p_ate - p_de > 400 THEN
    RAISE EXCEPTION 'periodo_invalido';
  END IF;
  v_casas := ARRAY(SELECT app_casas_do_portao());
  v_de  := p_de::timestamp AT TIME ZONE app_fuso();
  v_ate := (p_ate + 1)::timestamp AT TIME ZONE app_fuso();
  RETURN QUERY
    WITH vs AS (
      SELECT v.house_id, v.started_at AT TIME ZONE app_fuso() AS local
        FROM visit v
       WHERE v.house_id = ANY (v_casas) AND v.started_at >= v_de AND v.started_at < v_ate)
    SELECT vs.house_id, 'hora'::text, extract(hour FROM vs.local)::smallint, count(*)::int
      FROM vs GROUP BY 1, 3
    UNION ALL
    SELECT vs.house_id, 'dia_da_semana'::text, extract(dow FROM vs.local)::smallint, count(*)::int
      FROM vs GROUP BY 1, 3;
END $$;

-- ------------------------------------------------------------
-- 7. O limite: quem define, e a linha mais nova pela hora do relógio
-- ------------------------------------------------------------
-- Decidido em 06/12: o Gestor Geral e a Subgerência (as oito), a coordenação
-- (a sua casa) e o líder da portaria (as oito), para aumentar conforme a
-- necessidade. Em fila com as entradas da casa, pela mesma chave.
CREATE OR REPLACE FUNCTION app_define_limite_de_visitas(p_house uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT coalesce(app_quem_chama_esta_ativo()
     AND EXISTS (SELECT 1 FROM house h WHERE h.id = p_house
                   AND h.institution_id = (SELECT u.institution_id FROM app_user u WHERE u.id = app_current_user()))
     AND (coalesce(app_eu_alcanco_toda_a_instituicao(), false)
          OR coalesce(app_eu_sou_lider_da_portaria(), false)
          OR (coalesce(app_current_role()::text, '') = 'coordenador' AND coalesce(app_house_in_scope(p_house), false))), false)
$$;

ALTER TABLE house_visit_limit ALTER COLUMN set_at SET DEFAULT clock_timestamp();

CREATE OR REPLACE FUNCTION app_definir_limite_de_visitas(p_house uuid, p_por_hora integer, p_motivo text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF NOT coalesce(app_define_limite_de_visitas(p_house), false) THEN
    RAISE EXCEPTION 'limite_e_da_gestao' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_por_hora IS NOT NULL AND (p_por_hora < 1 OR p_por_hora > 60) THEN
    RAISE EXCEPTION 'limite_invalido';
  END IF;
  IF length(btrim(coalesce(p_motivo, ''))) > 300 THEN RAISE EXCEPTION 'texto_longo'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext('visita_na_hora:' || p_house::text));
  INSERT INTO house_visit_limit (house_id, per_hour, reason, set_by, set_at)
  VALUES (p_house, p_por_hora, nullif(btrim(coalesce(p_motivo, '')), ''), app_current_user(), clock_timestamp());
  INSERT INTO audit_event (actor_id, house_id, action, entity, entity_id, detail)
  VALUES (app_current_user(), p_house, 'visita.limite', 'house', p_house,
          jsonb_build_object('porHora', p_por_hora));
END $$;

-- Os dois ajudantes não conferem alcance; só as funções os chamam.
REVOKE EXECUTE ON FUNCTION app_limite_de_visitas(uuid), app_visitas_na_hora(uuid) FROM rede_app;

REVOKE ALL ON FUNCTION app_espera_de_hoje(timestamptz), app_visitas_do_dia_no_portao(uuid, date),
  app_casas_do_portao(), app_define_limite_de_visitas(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_espera_de_hoje(timestamptz), app_visitas_do_dia_no_portao(uuid, date),
  app_casas_do_portao(), app_define_limite_de_visitas(uuid) TO rede_app;
