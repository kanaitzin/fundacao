-- A INTERNAÇÃO ABERTA SEGUE A CRIANÇA TAMBÉM NA GRAVAÇÃO (fase 372, decisão do dono em 11/12).
--
-- A 1778 deu à casa nova a leitura da internação da casa de antes. A criança transferida
-- internada continua no hospital, e quem cuida dela agora é a casa nova: dar a alta e
-- designar quem acompanha eram conferidos pela casa da linha, e a casa nova recebia 404. Agora a
-- técnica e a coordenação da casa da linha OU da casa onde a criança está gravam. A abertura
-- continua na casa de quem abre.
ALTER POLICY int_update ON hospitalization USING (
  (house_id = ANY (ARRAY(SELECT app_casas_no_alcance())) OR person_id IN (SELECT app_pessoas_no_alcance()))
  AND app_current_role() = ANY (ARRAY['equipe_tecnica','coordenador','gestor_geral']::role_code[]));

ALTER POLICY intacomp_insert ON hospitalization_companion WITH CHECK (
  app_current_role() = ANY (ARRAY['equipe_tecnica','coordenador','gestor_geral']::role_code[])
  AND EXISTS (SELECT 1 FROM hospitalization h
               WHERE h.id = hospitalization_companion.hospitalization_id
                 AND (h.house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
                      OR h.person_id IN (SELECT app_pessoas_no_alcance()))));

ALTER POLICY intacomp_update ON hospitalization_companion USING (
  app_current_role() = ANY (ARRAY['equipe_tecnica','coordenador','gestor_geral']::role_code[])
  AND EXISTS (SELECT 1 FROM hospitalization h
               WHERE h.id = hospitalization_companion.hospitalization_id
                 AND (h.house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
                      OR h.person_id IN (SELECT app_pessoas_no_alcance()))));
