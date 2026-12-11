-- O DIÁRIO AUTORIZADO COM A GUARDA DO CARGO (fase 372, conserto da 1778).
--
-- As duas funções da 1778 comparavam o cargo guardado numa variável, e a guarda da 1717 cobra
-- a comparação direta com `coalesce(app_current_role()::text, '')` (o
-- `o-cargo-que-nao-veio-e-recusado` reprovou). O comportamento é o mesmo; muda a forma.
CREATE OR REPLACE FUNCTION app_autorizar_leitura_do_diario(p_hosp uuid, p_user uuid)
RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_id uuid; v_inst uuid; v_alvo record;
BEGIN
  IF coalesce(app_current_role()::text, '') NOT IN ('equipe_tecnica','coordenador') THEN
    RAISE EXCEPTION 'sem_permissao';
  END IF;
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
  PERFORM 1 FROM hospitalization WHERE id = p_hosp FOR UPDATE;
  SELECT id INTO v_id FROM hospitalization_diary_reader
   WHERE hospitalization_id = p_hosp AND user_id = p_user AND revoked_at IS NULL;
  IF v_id IS NOT NULL THEN RETURN v_id; END IF;
  INSERT INTO hospitalization_diary_reader (hospitalization_id, user_id, granted_by)
  VALUES (p_hosp, p_user, app_current_user()) RETURNING id INTO v_id;
  RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION app_tirar_leitura_do_diario(p_id uuid, p_motivo text)
RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_hosp uuid;
BEGIN
  IF coalesce(app_current_role()::text, '') NOT IN ('equipe_tecnica','coordenador') THEN
    RAISE EXCEPTION 'sem_permissao';
  END IF;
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
