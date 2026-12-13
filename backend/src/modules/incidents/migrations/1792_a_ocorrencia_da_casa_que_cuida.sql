-- A OCORRÊNCIA DA CASA QUE CUIDA (fase 373, a revisão do banco da fase 372). O porquê está na identity/1790.

-- ---------- 5) A ocorrência: a criança da casa que cuida, num conjunto ----------
CREATE OR REPLACE FUNCTION app_ocorrencias_de_criancas_que_a_casa_cuida() RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp AS $$
  SELECT DISTINCT ip.incident_id FROM incident_person ip
   WHERE ip.person_id IN (SELECT app_criancas_que_a_casa_cuida())
$$;
REVOKE ALL ON FUNCTION app_ocorrencias_de_criancas_que_a_casa_cuida() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_ocorrencias_de_criancas_que_a_casa_cuida() TO rede_app;

CREATE OR REPLACE FUNCTION app_ocorrencia_de_crianca_no_alcance(p_incident uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT coalesce((SELECT p_incident IN (SELECT app_ocorrencias_de_criancas_que_a_casa_cuida())), false)
$$;

ALTER POLICY incident_select ON incident USING (
  (house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
   OR id IN (SELECT app_ocorrencias_de_criancas_que_a_casa_cuida()))
  AND ((access_level = 'equipe')
       OR (opened_by = app_current_user())
       OR (app_current_role() = ANY (ARRAY['lider_diurno','lider_noturno_geral','equipe_tecnica','coordenador']::role_code[]))
       OR ((app_current_role() = 'enfermagem') AND (health_related OR medication_related))));
