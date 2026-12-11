-- O DIÁRIO AUTORIZADO, E A INTERNAÇÃO QUE SEGUE A CRIANÇA (fase 372, decisões do dono em 11/12,
-- item 59 da pauta).
--
-- 1) O EDUCADOR LÊ O DIÁRIO QUANDO A TÉCNICA OU A COORDENAÇÃO AUTORIZAM, POR INTERNAÇÃO.
--    Desde a 1773 o educador lê a internação das crianças da casa (o hospital, o motivo, as
--    datas) e não o diário, que continua com a Enfermagem, a técnica, a coordenação, os
--    líderes e quem acompanha. Agora a técnica ou a coordenação podem autorizar um educador a
--    ler o diário DAQUELA internação; tirar a autorização pede o motivo, e nada se apaga.
--    Autorizar é para LER: escrever no diário continua com quem já escrevia (a
--    `app_pode_ver_internacao`, que as políticas de gravação usam, não muda por isso).
--
-- 2) NA TRANSFERÊNCIA, A CASA NOVA VÊ TUDO O QUE É DA CRIANÇA. A internação era lida pela casa
--    da linha: a técnica e a coordenação da casa nova não liam a internação que a criança teve
--    na casa de antes. Agora quem lê a internação da própria casa lê também a da criança que
--    está no alcance dele, qualquer que seja a casa da linha; o educador lê a da criança que
--    está hoje na casa dele (a 1775 pedia também a casa da linha).

-- ---------- 1) Quem o diário de cada internação autoriza ----------
CREATE TABLE hospitalization_diary_reader (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  hospitalization_id uuid NOT NULL REFERENCES hospitalization(id),
  user_id            uuid NOT NULL REFERENCES app_user(id),
  granted_by         uuid NOT NULL REFERENCES app_user(id),
  granted_at         timestamptz NOT NULL DEFAULT now(),
  revoked_by         uuid REFERENCES app_user(id),
  revoked_at         timestamptz,
  revoke_reason      text CHECK (revoke_reason IS NULL OR length(revoke_reason) <= 300),
  CHECK ((revoked_at IS NULL) = (revoked_by IS NULL)),
  CHECK (revoked_at IS NULL OR length(btrim(coalesce(revoke_reason, ''))) >= 5)
);
COMMENT ON TABLE hospitalization_diary_reader IS
  'O educador que a técnica ou a coordenação autorizaram a ler o diário de uma internação (fase 372). Tirar a autorização guarda quem tirou, quando e o motivo; nada se apaga.';
CREATE UNIQUE INDEX uq_diary_reader_aberto ON hospitalization_diary_reader (hospitalization_id, user_id)
  WHERE revoked_at IS NULL;
CREATE INDEX ix_diary_reader_user ON hospitalization_diary_reader (user_id);
CREATE INDEX ix_diary_reader_granted_by ON hospitalization_diary_reader (granted_by);
CREATE INDEX ix_diary_reader_revoked_by ON hospitalization_diary_reader (revoked_by);
ALTER TABLE hospitalization_diary_reader ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON hospitalization_diary_reader FROM rede_app;
GRANT SELECT ON hospitalization_diary_reader TO rede_app;

-- ---------- 2) A internação segue a criança ----------
CREATE OR REPLACE FUNCTION app_pode_ver_internacao(p_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT coalesce((
SELECT
    CASE
      WHEN coalesce(app_current_role()::text, '') IN ('equipe_tecnica','coordenador','gestor_geral',
                                  'lider_diurno','lider_noturno_geral','enfermagem')
        THEN EXISTS (SELECT 1 FROM hospitalization h
                      WHERE h.id = p_id
                        AND (h.house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
                             OR h.person_id IN (SELECT app_pessoas_no_alcance())))
      ELSE EXISTS (SELECT 1 FROM hospitalization_companion c
                     JOIN app_user u ON u.id = c.user_id AND u.active
                    WHERE c.hospitalization_id = p_id
                      AND c.user_id = app_current_user())
    END
  ), false)
$$;

-- Quem lê o diário: quem já lia, e o educador autorizado naquela internação, com a criança
-- ainda no alcance dele. Só as leituras usam esta; a gravação continua na de cima.
CREATE OR REPLACE FUNCTION app_le_o_diario(p_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT coalesce((
    SELECT app_pode_ver_internacao(p_id)
        OR (coalesce(app_current_role()::text, '') = 'educador'
            AND EXISTS (SELECT 1 FROM hospitalization_diary_reader r
                          JOIN app_user u ON u.id = r.user_id AND u.active
                          JOIN hospitalization h ON h.id = r.hospitalization_id
                         WHERE r.hospitalization_id = p_id AND r.user_id = app_current_user()
                           AND r.revoked_at IS NULL
                           AND h.person_id IN (SELECT app_pessoas_no_alcance())))
  ), false)
$$;
REVOKE ALL ON FUNCTION app_le_o_diario(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_le_o_diario(uuid) TO rede_app;

ALTER POLICY intnota_select ON hospitalization_note USING (app_le_o_diario(hospitalization_id));
ALTER POLICY intanx_select ON hospitalization_note_attachment USING (app_le_o_diario(hospitalization_id));
ALTER POLICY intmed_select ON hospitalization_medication USING (app_le_o_diario(hospitalization_id));
ALTER POLICY intacomp_select ON hospitalization_companion USING (app_le_o_diario(hospitalization_id));

CREATE POLICY diary_reader_select ON hospitalization_diary_reader FOR SELECT TO rede_app
  USING (user_id = app_current_user() OR app_pode_ver_internacao(hospitalization_id));

DROP POLICY int_select ON hospitalization;
CREATE POLICY int_select ON hospitalization FOR SELECT TO rede_app
  USING (
    CASE
      WHEN app_current_role() IN ('equipe_tecnica','coordenador','gestor_geral',
                                  'lider_diurno','lider_noturno_geral','enfermagem')
        THEN house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
          OR person_id IN (SELECT app_pessoas_no_alcance())
      WHEN app_current_role() = 'educador'
        THEN person_id IN (SELECT app_pessoas_no_alcance())
          OR EXISTS (SELECT 1 FROM hospitalization_companion c
                      WHERE c.hospitalization_id = hospitalization.id
                        AND c.user_id = app_current_user())
      ELSE EXISTS (SELECT 1 FROM hospitalization_companion c
                    WHERE c.hospitalization_id = hospitalization.id
                      AND c.user_id = app_current_user())
    END);

-- ---------- Autorizar e tirar ----------
CREATE OR REPLACE FUNCTION app_autorizar_leitura_do_diario(p_hosp uuid, p_user uuid)
RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_role text; v_id uuid; v_inst uuid; v_alvo record;
BEGIN
  v_role := coalesce(app_current_role()::text, '');
  IF v_role NOT IN ('equipe_tecnica','coordenador') THEN RAISE EXCEPTION 'sem_permissao'; END IF;
  IF NOT EXISTS (SELECT 1 FROM app_user u WHERE u.id = app_current_user() AND u.active) THEN
    RAISE EXCEPTION 'sem_permissao';
  END IF;
  IF NOT app_pode_ver_internacao(p_hosp) THEN RAISE EXCEPTION 'registro_inexistente'; END IF;
  SELECT u.institution_id INTO v_inst FROM app_user u WHERE u.id = app_current_user();
  SELECT u.id, u.role::text AS role, u.active, u.institution_id INTO v_alvo FROM app_user u WHERE u.id = p_user;
  IF v_alvo.id IS NULL OR NOT v_alvo.active OR v_alvo.role <> 'educador'
     OR v_alvo.institution_id IS DISTINCT FROM v_inst THEN
    RAISE EXCEPTION 'so_educador';
  END IF;
  -- Trava a internação: duas autorizações ao mesmo tempo para a mesma pessoa viram uma.
  PERFORM 1 FROM hospitalization WHERE id = p_hosp FOR UPDATE;
  SELECT id INTO v_id FROM hospitalization_diary_reader
   WHERE hospitalization_id = p_hosp AND user_id = p_user AND revoked_at IS NULL;
  IF v_id IS NOT NULL THEN RETURN v_id; END IF;
  INSERT INTO hospitalization_diary_reader (hospitalization_id, user_id, granted_by)
  VALUES (p_hosp, p_user, app_current_user()) RETURNING id INTO v_id;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION app_autorizar_leitura_do_diario(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_autorizar_leitura_do_diario(uuid, uuid) TO rede_app;

CREATE OR REPLACE FUNCTION app_tirar_leitura_do_diario(p_id uuid, p_motivo text)
RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_role text; v_hosp uuid;
BEGIN
  v_role := coalesce(app_current_role()::text, '');
  IF v_role NOT IN ('equipe_tecnica','coordenador') THEN RAISE EXCEPTION 'sem_permissao'; END IF;
  IF NOT EXISTS (SELECT 1 FROM app_user u WHERE u.id = app_current_user() AND u.active) THEN
    RAISE EXCEPTION 'sem_permissao';
  END IF;
  SELECT hospitalization_id INTO v_hosp FROM hospitalization_diary_reader
   WHERE id = p_id AND revoked_at IS NULL FOR UPDATE;
  IF v_hosp IS NULL OR NOT app_pode_ver_internacao(v_hosp) THEN RAISE EXCEPTION 'registro_inexistente'; END IF;
  IF length(btrim(coalesce(p_motivo, ''))) < 5 THEN RAISE EXCEPTION 'motivo_curto'; END IF;
  IF length(p_motivo) > 300 THEN RAISE EXCEPTION 'motivo_longo'; END IF;
  UPDATE hospitalization_diary_reader
     SET revoked_at = now(), revoked_by = app_current_user(), revoke_reason = btrim(p_motivo)
   WHERE id = p_id;
  RETURN v_hosp;
END $$;
REVOKE ALL ON FUNCTION app_tirar_leitura_do_diario(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_tirar_leitura_do_diario(uuid, text) TO rede_app;

-- ---------- 2) O resto da Enfermagem que era lido pela casa da linha ----------
ALTER POLICY edatt_select ON education_attendance
  USING (house_id = ANY (ARRAY(SELECT app_casas_no_alcance())) OR person_id IN (SELECT app_pessoas_no_alcance()));
ALTER POLICY edgrade_select ON education_grade
  USING (house_id = ANY (ARRAY(SELECT app_casas_no_alcance())) OR person_id IN (SELECT app_pessoas_no_alcance()));
ALTER POLICY edlink_select ON education_link
  USING (house_id = ANY (ARRAY(SELECT app_casas_no_alcance())) OR person_id IN (SELECT app_pessoas_no_alcance()));
ALTER POLICY hcc_select ON health_confidential_change
  USING ((house_id = ANY (ARRAY(SELECT app_casas_no_alcance())) OR person_id IN (SELECT app_pessoas_no_alcance()))
         AND app_le_sigilo_de_saude());
