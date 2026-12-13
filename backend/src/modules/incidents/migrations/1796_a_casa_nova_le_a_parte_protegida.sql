-- A CASA NOVA LÊ A PARTE PROTEGIDA DA OCORRÊNCIA (fase 375; decisão do dono em 13/12).
--
-- Desde a 372, na transferência a casa nova lê a ocorrência inteira da criança, com os
-- nomes (`incident_select`, pela `app_ocorrencias_de_criancas_que_a_casa_cuida`). A fala
-- espontânea, os sinais observados (`incident_protected`) e a síntese técnica
-- (`incident_synthesis`) ficaram só para a casa da linha. Decidido: a casa nova lê também,
-- com as MESMAS regras de cargo de antes. Gravar continua só na casa da ocorrência.
DROP POLICY IF EXISTS iprot_select ON incident_protected;
CREATE POLICY iprot_select ON incident_protected FOR SELECT USING (
  (house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
   OR incident_id IN (SELECT app_ocorrencias_de_criancas_que_a_casa_cuida()))
  AND ((author_id = app_current_user())
       OR (app_current_role() = ANY (ARRAY['equipe_tecnica'::role_code, 'coordenador'::role_code, 'lider_diurno'::role_code]))
       OR ((app_current_role() = 'enfermagem'::role_code) AND health_related)));

DROP POLICY IF EXISTS isyn_select ON incident_synthesis;
CREATE POLICY isyn_select ON incident_synthesis FOR SELECT USING (
  (house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
   OR incident_id IN (SELECT app_ocorrencias_de_criancas_que_a_casa_cuida()))
  AND (app_current_role() = ANY (ARRAY['equipe_tecnica'::role_code, 'coordenador'::role_code, 'gestor_geral'::role_code])));
