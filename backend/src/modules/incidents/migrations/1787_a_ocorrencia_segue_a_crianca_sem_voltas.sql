-- A OCORRÊNCIA SEGUE A CRIANÇA, SEM VOLTAS (fase 372, conserto da 1779).
--
-- A 1779 perguntava pela criança da ocorrência lendo `incident_person` dentro da política da
-- `incident`; a política da `incident_person` lê a `incident`, e o banco recusava toda leitura
-- de ocorrência com recursão infinita. A pergunta passa por uma função que lê a lista das
-- crianças da ocorrência por fora da política, e devolve só sim ou não.
CREATE OR REPLACE FUNCTION app_ocorrencia_de_crianca_no_alcance(p_incident uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT coalesce((
    SELECT EXISTS (SELECT 1 FROM incident_person ip
                    WHERE ip.incident_id = p_incident
                      AND ip.person_id IN (SELECT app_pessoas_no_alcance()))
  ), false)
$$;
REVOKE ALL ON FUNCTION app_ocorrencia_de_crianca_no_alcance(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_ocorrencia_de_crianca_no_alcance(uuid) TO rede_app;

ALTER POLICY incident_select ON incident USING (
  (house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
   OR app_ocorrencia_de_crianca_no_alcance(id))
  AND ((access_level = 'equipe')
       OR (opened_by = app_current_user())
       OR (app_current_role() = ANY (ARRAY['lider_diurno','lider_noturno_geral','equipe_tecnica','coordenador']::role_code[]))
       OR ((app_current_role() = 'enfermagem') AND (health_related OR medication_related))));
