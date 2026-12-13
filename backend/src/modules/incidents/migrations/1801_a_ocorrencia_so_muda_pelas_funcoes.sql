-- A OCORRÊNCIA SÓ MUDA PELAS FUNÇÕES (fase 376; achado da revisão do banco da 1799).
--
-- O papel da aplicação tinha UPDATE em todas as colunas de `incident`, e a política de
-- UPDATE conferia só a casa no alcance, sem o cargo. A revisão provou, como o `rede_app`:
-- a cozinha da Casa 03 fechava uma ocorrência que exigia revisão técnica, trocava a
-- categoria e punha a coordenação como revisora; e quem alcança duas casas levava a
-- ocorrência para a outra casa, gravava a parte protegida com a casa de lá e a trazia de
-- volta, contornando a 1799. Nenhum código do servidor escreve direto na `incident`: a
-- revisão e o fechamento são o `app_review_incident` e o `app_close_incident_operational`,
-- funções que rodam como dono. A aplicação perde o UPDATE, e a casa da ocorrência não muda
-- nem por elas.
REVOKE UPDATE ON incident FROM rede_app;
DROP POLICY IF EXISTS incident_update ON incident;

CREATE OR REPLACE FUNCTION incident_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN RAISE EXCEPTION 'ocorrencia_nao_e_apagada'; END IF;
  IF NEW.objective_fact IS DISTINCT FROM OLD.objective_fact
     OR NEW.happened_at IS DISTINCT FROM OLD.happened_at
     OR NEW.opened_by IS DISTINCT FROM OLD.opened_by
     OR NEW.house_id IS DISTINCT FROM OLD.house_id THEN
    RAISE EXCEPTION 'fato_original_nao_se_reescreve';
  END IF;
  RETURN NEW;
END $$;
