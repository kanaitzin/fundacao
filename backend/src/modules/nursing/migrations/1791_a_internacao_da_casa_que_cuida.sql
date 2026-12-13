-- A INTERNAÇÃO DA CASA QUE CUIDA (fase 373, a revisão do banco da fase 372). O porquê está na identity/1790.

-- ---------- 4) A internação: quem vê, quem lê o diário, e a lista que o diário lê ----------
CREATE OR REPLACE FUNCTION app_pode_ver_internacao(p_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT coalesce((
    SELECT CASE
      WHEN coalesce(app_current_role()::text, '') IN ('equipe_tecnica','coordenador','gestor_geral',
                                  'lider_diurno','lider_noturno_geral','enfermagem')
        THEN EXISTS (SELECT 1 FROM hospitalization h
                      WHERE h.id = p_id
                        AND (h.house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
                             OR h.person_id IN (SELECT app_criancas_que_a_casa_cuida())))
      ELSE EXISTS (SELECT 1 FROM hospitalization_companion c
                     JOIN app_user u ON u.id = c.user_id AND u.active
                    WHERE c.hospitalization_id = p_id
                      AND c.user_id = app_current_user())
    END
  ), false)
$$;

-- As internações cujo diário quem pergunta lê, num conjunto só: as políticas do diário, da
-- medicação, dos anexos e dos acompanhantes perguntavam `app_le_o_diario` linha por linha.
CREATE OR REPLACE FUNCTION app_internacoes_cujo_diario_leio() RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp AS $$
  WITH papel AS MATERIALIZED (SELECT coalesce(app_current_role()::text, '') AS r),
       criancas AS MATERIALIZED (SELECT app_criancas_que_a_casa_cuida() AS id)
  SELECT h.id FROM hospitalization h CROSS JOIN papel
   WHERE papel.r IN ('equipe_tecnica','coordenador','gestor_geral',
                     'lider_diurno','lider_noturno_geral','enfermagem')
     AND (h.house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
          OR h.person_id IN (SELECT id FROM criancas))
  UNION
  SELECT c.hospitalization_id FROM hospitalization_companion c
    JOIN app_user u ON u.id = c.user_id AND u.active
   CROSS JOIN papel
   WHERE papel.r NOT IN ('equipe_tecnica','coordenador','gestor_geral',
                         'lider_diurno','lider_noturno_geral','enfermagem')
     AND c.user_id = app_current_user()
  UNION
  SELECT r.hospitalization_id FROM hospitalization_diary_reader r
    JOIN app_user u ON u.id = r.user_id AND u.active
    JOIN hospitalization h ON h.id = r.hospitalization_id
   CROSS JOIN papel
   WHERE papel.r = 'educador' AND r.user_id = app_current_user() AND r.revoked_at IS NULL
     AND h.person_id IN (SELECT id FROM criancas)
$$;
REVOKE ALL ON FUNCTION app_internacoes_cujo_diario_leio() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_internacoes_cujo_diario_leio() TO rede_app;

CREATE OR REPLACE FUNCTION app_le_o_diario(p_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT coalesce((SELECT p_id IN (SELECT app_internacoes_cujo_diario_leio())), false)
$$;

ALTER POLICY intnota_select ON hospitalization_note
  USING (hospitalization_id IN (SELECT app_internacoes_cujo_diario_leio()));
ALTER POLICY intanx_select ON hospitalization_note_attachment
  USING (hospitalization_id IN (SELECT app_internacoes_cujo_diario_leio()));
ALTER POLICY intmed_select ON hospitalization_medication
  USING (hospitalization_id IN (SELECT app_internacoes_cujo_diario_leio()));
-- Os acompanhantes ficam com a pergunta linha por linha: a política da internação lê esta
-- tabela, e uma subconsulta aqui faz o banco recusar a gravação com recursão infinita (42P17).
-- São poucas linhas por internação.
ALTER POLICY intacomp_select ON hospitalization_companion
  USING (app_le_o_diario(hospitalization_id));

-- A internação, com a guarda do cargo nulo que a da 372 não tinha.
ALTER POLICY int_select ON hospitalization
  USING (
    CASE
      WHEN coalesce(app_current_role()::text, '') IN ('equipe_tecnica','coordenador','gestor_geral',
                                  'lider_diurno','lider_noturno_geral','enfermagem')
        THEN house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
          OR person_id IN (SELECT app_criancas_que_a_casa_cuida())
      WHEN coalesce(app_current_role()::text, '') = 'educador'
        THEN person_id IN (SELECT app_criancas_que_a_casa_cuida())
          OR EXISTS (SELECT 1 FROM hospitalization_companion c
                      WHERE c.hospitalization_id = hospitalization.id
                        AND c.user_id = app_current_user())
      ELSE EXISTS (SELECT 1 FROM hospitalization_companion c
                    WHERE c.hospitalization_id = hospitalization.id
                      AND c.user_id = app_current_user())
    END);

-- Os índices que a leitura do diário e a da criança não tinham.
CREATE INDEX IF NOT EXISTS ix_diary_reader_hosp ON hospitalization_diary_reader (hospitalization_id);
CREATE INDEX IF NOT EXISTS ix_internacao_pessoa ON hospitalization (person_id, started_at DESC);
