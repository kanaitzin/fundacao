-- ============================================================
-- A PORTARIA DAS OITO CASAS (fase 354, pedido de 05/12)
-- ============================================================
-- O dono: *a portaria é uma só para todas as casas, então pinta e coloca o nome
-- de cada casa para eles saberem de qual é qual; métricas de qual casa tem mais
-- visita, observações das visitas, tempo de visita e controle da quantidade de
-- visitas que pode por hora*. Decidido no mesmo dia:
--   * com a hora cheia, a portaria aciona a casa e a pessoa aguarda; a casa
--     libera ou não, e a portaria registra se ela entrou ou foi embora;
--   * o limite por hora de cada casa é do Gestor Geral e da Subgerência;
--   * as métricas são da portaria (as oito), da coordenação (a sua casa) e da
--     gestão (as oito). Só números por casa, nunca por criança nem por visitante.
--
-- 1. A portaria passa a alcançar o portão de todas as casas da instituição dela.
--    Continua sem alcançar a casa pela regra geral (1591): o que ela vê vem das
--    funções do portão, todas por `app_registra_visita`.
-- 2. `house_visit_limit`: o limite de entradas por hora de cada casa, só cresce
--    (a linha mais nova vale; sem linha, ou com NULL, não há limite).
-- 3. `visit_wait`: quem aguarda a casa porque a hora estava cheia, com a decisão
--    da casa e o desfecho que a portaria registra. Nada se apaga.
-- 4. As leituras do portão (as casas com o resumo, as visitas do dia com a
--    duração e as observações) e as métricas.

-- ------------------------------------------------------------
-- 1. O portão das oito casas
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION app_registra_visita(p_house uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT coalesce((
    SELECT CASE
      WHEN app_current_role() = 'portaria' THEN
        app_quem_chama_esta_ativo() AND EXISTS (
          SELECT 1 FROM house h
           WHERE h.id = p_house
             AND h.institution_id = (SELECT u.institution_id FROM app_user u WHERE u.id = app_current_user()))
      WHEN app_current_role() IN ('educador','lider_diurno','lider_noturno_geral',
                                  'equipe_tecnica','coordenador','gestor_geral')
        THEN app_house_in_scope(p_house)
      ELSE false
    END
  ), false)
$$;

-- Quem decide pela casa se a pessoa que aguarda entra: a equipe da casa, e não a
-- portaria nem o Gestor Geral (que lê a casa, fase 246).
CREATE OR REPLACE FUNCTION app_decide_espera_de_visita(p_house uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT coalesce((
    SELECT coalesce(app_current_role()::text, '') IN ('educador','lider_diurno','lider_noturno_geral',
                                                     'equipe_tecnica','coordenador')
       AND app_house_in_scope(p_house)
  ), false)
$$;

-- ------------------------------------------------------------
-- 2. O limite por hora
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS house_visit_limit (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  house_id  uuid NOT NULL REFERENCES house(id),
  -- Entradas por hora do relógio (das 14h às 15h). NULL tira o limite.
  per_hour  smallint CHECK (per_hour IS NULL OR per_hour BETWEEN 1 AND 60),
  reason    text,
  set_by    uuid NOT NULL REFERENCES app_user(id),
  set_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_house_visit_limit_casa ON house_visit_limit (house_id, set_at DESC);
CREATE INDEX IF NOT EXISTS ix_house_visit_limit_set_by ON house_visit_limit (set_by);
COMMENT ON TABLE house_visit_limit IS
  'Quantas visitas podem entrar por hora em cada casa (fase 354). Definido pelo Gestor Geral e pela Subgerência; a linha mais nova vale e nada se apaga.';
ALTER TABLE house_visit_limit ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON house_visit_limit TO rede_app;
DROP POLICY IF EXISTS house_visit_limit_select ON house_visit_limit;
CREATE POLICY house_visit_limit_select ON house_visit_limit FOR SELECT TO rede_app
  USING (app_registra_visita(house_id));

CREATE OR REPLACE FUNCTION app_limite_de_visitas(p_house uuid) RETURNS smallint
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT l.per_hour FROM house_visit_limit l
   WHERE l.house_id = p_house ORDER BY l.set_at DESC, l.id DESC LIMIT 1
$$;

-- Entradas desta hora do relógio da instituição, na casa.
CREATE OR REPLACE FUNCTION app_visitas_na_hora(p_house uuid) RETURNS integer
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT count(*)::int FROM visit v
   WHERE v.house_id = p_house
     AND (v.started_at AT TIME ZONE app_fuso()) >= date_trunc('hour', now() AT TIME ZONE app_fuso())
$$;

CREATE OR REPLACE FUNCTION app_definir_limite_de_visitas(p_house uuid, p_por_hora integer, p_motivo text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF NOT app_quem_chama_esta_ativo() OR NOT app_eu_alcanco_toda_a_instituicao() THEN
    RAISE EXCEPTION 'limite_e_da_gestao' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM house h WHERE h.id = p_house
                   AND h.institution_id = (SELECT u.institution_id FROM app_user u WHERE u.id = app_current_user())) THEN
    RAISE EXCEPTION 'fora_de_escopo' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_por_hora IS NOT NULL AND (p_por_hora < 1 OR p_por_hora > 60) THEN
    RAISE EXCEPTION 'limite_invalido';
  END IF;
  INSERT INTO house_visit_limit (house_id, per_hour, reason, set_by)
  VALUES (p_house, p_por_hora, nullif(btrim(coalesce(p_motivo, '')), ''), app_current_user());
  INSERT INTO audit_event (actor_id, house_id, action, entity, entity_id, detail)
  VALUES (app_current_user(), p_house, 'visita.limite', 'house', p_house,
          jsonb_build_object('porHora', p_por_hora));
END $$;

-- A entrada respeita o limite. Com a hora cheia, a pessoa aguarda a casa
-- (`app_visita_aguardar`), e a entrada liberada vem pela espera.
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
  -- tempo não passarem juntas do limite.
  PERFORM pg_advisory_xact_lock(hashtext('visita_na_hora:' || v_casa::text));
  v_lim := app_limite_de_visitas(v_casa);
  IF v_lim IS NOT NULL AND app_visitas_na_hora(v_casa) >= v_lim THEN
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
-- 3. Quem aguarda a casa
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS visit_wait (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  house_id         uuid NOT NULL REFERENCES house(id),
  person_id        uuid NOT NULL REFERENCES person(id),
  contact_id       uuid NOT NULL REFERENCES person_contact(id),
  document_checked text NOT NULL CHECK (length(btrim(document_checked)) >= 2),
  note             text,
  arrived_at       timestamptz NOT NULL DEFAULT now(),
  arrived_by       uuid NOT NULL REFERENCES app_user(id),
  -- A casa: liberada ou não, por quem e com a palavra dela.
  decision         text CHECK (decision IN ('liberada', 'nao_liberada')),
  decided_at       timestamptz,
  decided_by       uuid REFERENCES app_user(id),
  decision_note    text,
  -- A portaria: a pessoa entrou (a visita nasce) ou foi embora.
  outcome          text CHECK (outcome IN ('entrou', 'foi_embora')),
  outcome_at       timestamptz,
  outcome_by       uuid REFERENCES app_user(id),
  outcome_note     text,
  visit_id         uuid REFERENCES visit(id),
  CHECK ((decision IS NULL) = (decided_at IS NULL) AND (decision IS NULL) = (decided_by IS NULL)),
  CHECK ((outcome IS NULL) = (outcome_at IS NULL) AND (outcome IS NULL) = (outcome_by IS NULL)),
  CHECK (decision <> 'nao_liberada' OR length(btrim(coalesce(decision_note, ''))) >= 5),
  CHECK ((outcome = 'entrou') = (visit_id IS NOT NULL)),
  CHECK (outcome <> 'entrou' OR decision = 'liberada')
);
CREATE INDEX IF NOT EXISTS ix_visit_wait_casa ON visit_wait (house_id, arrived_at DESC);
CREATE INDEX IF NOT EXISTS ix_visit_wait_person ON visit_wait (person_id);
CREATE INDEX IF NOT EXISTS ix_visit_wait_contact ON visit_wait (contact_id);
CREATE INDEX IF NOT EXISTS ix_visit_wait_arrived_by ON visit_wait (arrived_by);
CREATE INDEX IF NOT EXISTS ix_visit_wait_decided_by ON visit_wait (decided_by);
CREATE INDEX IF NOT EXISTS ix_visit_wait_outcome_by ON visit_wait (outcome_by);
CREATE INDEX IF NOT EXISTS ix_visit_wait_visit ON visit_wait (visit_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_visit_wait_aberta ON visit_wait (contact_id) WHERE outcome IS NULL;
COMMENT ON TABLE visit_wait IS
  'Quem aguarda no portão porque a hora da casa estava cheia (fase 354): a casa libera ou não, e a portaria registra se a pessoa entrou ou foi embora. Escrita só pelas funções; nada se apaga.';
ALTER TABLE visit_wait ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON visit_wait TO rede_app;
DROP POLICY IF EXISTS visit_wait_select ON visit_wait;
CREATE POLICY visit_wait_select ON visit_wait FOR SELECT TO rede_app
  USING (house_id = ANY (ARRAY(SELECT app_casas_no_alcance())));

CREATE OR REPLACE FUNCTION app_visita_aguardar(p_contact uuid, p_documento text, p_nota text)
RETURNS TABLE (espera uuid, casa uuid)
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
  IF EXISTS (SELECT 1 FROM visit_wait WHERE contact_id = p_contact AND outcome IS NULL) THEN
    RAISE EXCEPTION 'espera_ja_aberta';
  END IF;
  -- Aguardar a casa é para a hora cheia. Fora do combinado é outra conversa:
  -- a exceção da coordenação, da técnica ou do líder (fase 160).
  v_fora := app_fora_do_combinado(p_contact, now());
  IF v_fora IS NOT NULL THEN
    RAISE EXCEPTION 'fora_do_combinado: %', v_fora;
  END IF;
  v_lim := app_limite_de_visitas(v_casa);
  IF v_lim IS NULL OR app_visitas_na_hora(v_casa) < v_lim THEN
    RAISE EXCEPTION 'hora_nao_esta_cheia';
  END IF;

  INSERT INTO visit_wait (house_id, person_id, contact_id, document_checked, note, arrived_by)
  VALUES (v_casa, c.person_id, p_contact, btrim(p_documento),
          nullif(btrim(coalesce(p_nota, '')), ''), app_current_user())
  RETURNING id INTO v_id;
  INSERT INTO audit_event (actor_id, house_id, action, entity, entity_id)
  VALUES (app_current_user(), v_casa, 'visita.espera', 'visit_wait', v_id);
  RETURN QUERY SELECT v_id, v_casa;
END $$;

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
  IF p_liberar IS NULL THEN RAISE EXCEPTION 'decisao_obrigatoria'; END IF;
  IF NOT p_liberar AND coalesce(length(btrim(p_nota)), 0) < 5 THEN
    RAISE EXCEPTION 'motivo_obrigatorio';
  END IF;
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
DECLARE w visit_wait%ROWTYPE; v_id uuid;
BEGIN
  SELECT * INTO w FROM visit_wait WHERE id = p_wait FOR UPDATE;
  IF w.id IS NULL OR NOT app_registra_visita(w.house_id) THEN
    RAISE EXCEPTION 'espera_inexistente' USING ERRCODE = 'no_data_found';
  END IF;
  IF w.outcome IS NOT NULL THEN RAISE EXCEPTION 'espera_encerrada'; END IF;
  IF p_entrou IS NULL THEN RAISE EXCEPTION 'desfecho_obrigatorio'; END IF;
  IF p_entrou THEN
    IF w.decision IS DISTINCT FROM 'liberada' THEN RAISE EXCEPTION 'espera_nao_liberada'; END IF;
    IF EXISTS (SELECT 1 FROM visit WHERE contact_id = w.contact_id AND ended_at IS NULL) THEN
      RAISE EXCEPTION 'visita_ja_aberta';
    END IF;
    -- A casa liberou: a entrada não passa de novo pelo limite da hora.
    INSERT INTO visit (house_id, person_id, contact_id, document_checked, started_by, start_note)
    VALUES (w.house_id, w.person_id, w.contact_id, w.document_checked, app_current_user(),
            nullif(btrim(concat_ws(' ', w.note, p_nota)), ''))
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
-- 4. O que o portão lê
-- ------------------------------------------------------------
-- As casas do portão de quem pergunta, com o resumo de agora. A portaria vê as
-- da instituição; a equipe da casa, as do seu alcance.
CREATE OR REPLACE FUNCTION app_portao_das_casas()
RETURNS TABLE (house_id uuid, codigo text, nome text, limite smallint, na_hora integer,
               na_casa integer, aguardando integer, visitas_hoje integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  RETURN QUERY
    SELECT h.id, h.code, h.name, app_limite_de_visitas(h.id), app_visitas_na_hora(h.id),
           (SELECT count(*)::int FROM visit v WHERE v.house_id = h.id AND v.ended_at IS NULL),
           (SELECT count(*)::int FROM visit_wait w WHERE w.house_id = h.id AND w.outcome IS NULL),
           (SELECT count(*)::int FROM visit v WHERE v.house_id = h.id
              AND (v.started_at AT TIME ZONE app_fuso())::date = app_hoje())
      FROM house h
     WHERE app_registra_visita(h.id)
     ORDER BY h.code;
END $$;

-- Quem aguarda, nas casas do portão de quem pergunta.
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
     WHERE w.outcome IS NULL AND app_registra_visita(w.house_id)
     ORDER BY w.arrived_at;
END $$;

-- As visitas do dia numa casa: quem, de quem, a entrada, a saída, a duração e as
-- observações. A portaria não lê `visit` (1591); lê por aqui.
CREATE OR REPLACE FUNCTION app_visitas_do_dia_no_portao(p_house uuid, p_dia date)
RETURNS TABLE (id uuid, visitante text, acolhido text, entrou_em timestamptz, saiu_em timestamptz,
               minutos integer, nota_entrada text, nota_saida text, excecao boolean, pela_espera boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF NOT app_registra_visita(p_house) THEN
    RAISE EXCEPTION 'fora_de_escopo' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN QUERY
    SELECT v.id, coalesce(nullif(c.social_name, ''), c.name),
           coalesce(nullif(p.social_name, ''), p.full_name),
           v.started_at, v.ended_at,
           (extract(epoch FROM coalesce(v.ended_at, now()) - v.started_at) / 60)::integer,
           v.start_note, v.end_note, v.exception_reason IS NOT NULL,
           EXISTS (SELECT 1 FROM visit_wait w WHERE w.visit_id = v.id)
      FROM visit v
      JOIN person_contact c ON c.id = v.contact_id
      JOIN person p ON p.id = v.person_id
     WHERE v.house_id = p_house
       AND (v.started_at AT TIME ZONE app_fuso())::date = coalesce(p_dia, app_hoje())
     ORDER BY v.started_at DESC;
END $$;

-- ------------------------------------------------------------
-- 5. As métricas das visitas, por casa
-- ------------------------------------------------------------
-- Só a portaria, a coordenação e a gestão. Nada por criança nem por visitante.
CREATE OR REPLACE FUNCTION app_le_metricas_de_visita() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT coalesce(app_quem_chama_esta_ativo()
     AND coalesce(app_current_role()::text, '') IN ('portaria', 'coordenador', 'gestor_geral'), false)
$$;

CREATE OR REPLACE FUNCTION app_metricas_das_visitas(p_de date, p_ate date)
RETURNS TABLE (house_id uuid, visitas integer, minutos_medio integer, minutos_mais_longa integer,
               com_observacao integer, excecoes integer, esperas integer, liberadas integer,
               nao_liberadas integer, foram_embora integer, hora_de_pico smallint, visitas_no_pico integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF NOT app_le_metricas_de_visita() THEN
    RAISE EXCEPTION 'metricas_da_portaria' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_de IS NULL OR p_ate IS NULL OR p_de > p_ate OR p_ate - p_de > 400 THEN
    RAISE EXCEPTION 'periodo_invalido';
  END IF;
  RETURN QUERY
    WITH casas AS (SELECT h.id FROM house h WHERE app_registra_visita(h.id)),
    vs AS (
      SELECT v.house_id, v.started_at, v.ended_at, v.start_note, v.end_note, v.exception_reason,
             extract(hour FROM v.started_at AT TIME ZONE app_fuso())::smallint AS hora
        FROM visit v JOIN casas k ON k.id = v.house_id
       WHERE (v.started_at AT TIME ZONE app_fuso())::date BETWEEN p_de AND p_ate),
    ws AS (
      SELECT w.house_id, w.decision, w.outcome
        FROM visit_wait w JOIN casas k ON k.id = w.house_id
       WHERE (w.arrived_at AT TIME ZONE app_fuso())::date BETWEEN p_de AND p_ate),
    pico AS (
      SELECT DISTINCT ON (x.house_id) x.house_id, x.hora, x.n
        FROM (SELECT vs.house_id, vs.hora, count(*)::int AS n FROM vs GROUP BY 1, 2) x
       ORDER BY x.house_id, x.n DESC, x.hora)
    SELECT k.id,
           (SELECT count(*)::int FROM vs WHERE vs.house_id = k.id),
           (SELECT round(avg(extract(epoch FROM vs.ended_at - vs.started_at) / 60))::int
              FROM vs WHERE vs.house_id = k.id AND vs.ended_at IS NOT NULL),
           (SELECT round(max(extract(epoch FROM vs.ended_at - vs.started_at) / 60))::int
              FROM vs WHERE vs.house_id = k.id AND vs.ended_at IS NOT NULL),
           (SELECT count(*)::int FROM vs WHERE vs.house_id = k.id
              AND (nullif(btrim(coalesce(vs.start_note, '')), '') IS NOT NULL
                   OR nullif(btrim(coalesce(vs.end_note, '')), '') IS NOT NULL)),
           (SELECT count(*)::int FROM vs WHERE vs.house_id = k.id AND vs.exception_reason IS NOT NULL),
           (SELECT count(*)::int FROM ws WHERE ws.house_id = k.id),
           (SELECT count(*)::int FROM ws WHERE ws.house_id = k.id AND ws.decision = 'liberada'),
           (SELECT count(*)::int FROM ws WHERE ws.house_id = k.id AND ws.decision = 'nao_liberada'),
           (SELECT count(*)::int FROM ws WHERE ws.house_id = k.id AND ws.outcome = 'foi_embora'),
           pico.hora, coalesce(pico.n, 0)
      FROM casas k LEFT JOIN pico ON pico.house_id = k.id;
END $$;

-- As entradas por hora do dia e por dia da semana, por casa, para os gráficos.
CREATE OR REPLACE FUNCTION app_visitas_por_horario(p_de date, p_ate date)
RETURNS TABLE (house_id uuid, tipo text, chave smallint, n integer)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF NOT app_le_metricas_de_visita() THEN
    RAISE EXCEPTION 'metricas_da_portaria' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_de IS NULL OR p_ate IS NULL OR p_de > p_ate OR p_ate - p_de > 400 THEN
    RAISE EXCEPTION 'periodo_invalido';
  END IF;
  RETURN QUERY
    WITH vs AS (
      SELECT v.house_id, v.started_at AT TIME ZONE app_fuso() AS local
        FROM visit v
       WHERE app_registra_visita(v.house_id)
         AND (v.started_at AT TIME ZONE app_fuso())::date BETWEEN p_de AND p_ate)
    SELECT vs.house_id, 'hora'::text, extract(hour FROM vs.local)::smallint, count(*)::int
      FROM vs GROUP BY 1, 3
    UNION ALL
    SELECT vs.house_id, 'dia_da_semana'::text, extract(dow FROM vs.local)::smallint, count(*)::int
      FROM vs GROUP BY 1, 3;
END $$;

REVOKE ALL ON FUNCTION app_decide_espera_de_visita(uuid), app_limite_de_visitas(uuid),
  app_visitas_na_hora(uuid), app_definir_limite_de_visitas(uuid, integer, text),
  app_visita_aguardar(uuid, text, text), app_visita_decidir(uuid, boolean, text),
  app_visita_desfecho(uuid, boolean, text), app_portao_das_casas(), app_esperas_do_portao(),
  app_visitas_do_dia_no_portao(uuid, date), app_le_metricas_de_visita(),
  app_metricas_das_visitas(date, date), app_visitas_por_horario(date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_decide_espera_de_visita(uuid), app_limite_de_visitas(uuid),
  app_visitas_na_hora(uuid), app_definir_limite_de_visitas(uuid, integer, text),
  app_visita_aguardar(uuid, text, text), app_visita_decidir(uuid, boolean, text),
  app_visita_desfecho(uuid, boolean, text), app_portao_das_casas(), app_esperas_do_portao(),
  app_visitas_do_dia_no_portao(uuid, date), app_le_metricas_de_visita(),
  app_metricas_das_visitas(date, date), app_visitas_por_horario(date, date) TO rede_app;
