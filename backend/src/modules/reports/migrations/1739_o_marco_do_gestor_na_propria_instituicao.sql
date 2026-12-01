-- O MARCO DE VIDA, PARA O GESTOR GERAL E A TI, SÓ DA PRÓPRIA INSTITUIÇÃO (revisão do banco de 01/12).
-- Com a casa, pela casa; sem a casa, pela instituição da criança.
CREATE OR REPLACE FUNCTION app_pessoa_da_minha_instituicao(p_person uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp AS $$
  SELECT coalesce((SELECT p.institution_id = app_minha_instituicao() FROM person p WHERE p.id = p_person), false)
$$;
REVOKE ALL ON FUNCTION app_pessoa_da_minha_instituicao(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_pessoa_da_minha_instituicao(uuid) TO rede_app;

DROP POLICY marco_select ON life_milestone;
CREATE POLICY marco_select ON life_milestone FOR SELECT TO rede_app
  USING (CASE
    WHEN app_current_role() = ANY (ARRAY['gestor_geral'::role_code, 'admin_tecnico'::role_code])
      THEN (house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
            OR (house_id IS NULL AND app_pessoa_da_minha_instituicao(person_id)))
    ELSE person_id IN (SELECT app_pessoas_no_alcance())
  END);
