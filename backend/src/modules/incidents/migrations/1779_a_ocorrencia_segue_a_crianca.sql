-- NA TRANSFERÊNCIA, A CASA NOVA VÊ TUDO O QUE É DA CRIANÇA (fase 372, decidido pelo dono em 11/12,
-- item 59 da pauta: *se a criança mudar de casa na transferência, tudo sobre a criança é
-- liberado para a nova casa*). O registro era lido pela casa da linha, e a casa nova não via o
-- que a casa de antes registrou. Agora quem lê o registro da própria casa lê também o da
-- criança que está no alcance dele, com as mesmas regras de cargo de antes. A casa de antes
-- continua lendo o que registrou.
--
-- A ocorrência vai inteira, com quem estava e quem foi avisado, também quando cita outras
-- crianças da casa de antes (escolha do dono em 11/12). O nível de acesso (restrito, saúde)
-- continua valendo como antes.
ALTER POLICY incident_select ON incident USING (
  (house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
   OR EXISTS (SELECT 1 FROM incident_person ip
               WHERE ip.incident_id = incident.id
                 AND ip.person_id IN (SELECT app_pessoas_no_alcance())))
  AND ((access_level = 'equipe')
       OR (opened_by = app_current_user())
       OR (app_current_role() = ANY (ARRAY['lider_diurno','lider_noturno_geral','equipe_tecnica','coordenador']::role_code[]))
       OR ((app_current_role() = 'enfermagem') AND (health_related OR medication_related))));

-- O anexo segue a ocorrência que se lê.
ALTER POLICY att_select ON incident_attachment USING (
  house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
  OR EXISTS (SELECT 1 FROM incident i WHERE i.id = incident_attachment.incident_id));

ALTER POLICY ec_select ON external_communication USING (
  (house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
   OR (person_id IS NOT NULL AND person_id IN (SELECT app_pessoas_no_alcance())))
  AND app_current_role() = ANY (ARRAY['equipe_tecnica','coordenador','gestor_geral']::role_code[]));
