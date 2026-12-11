-- NA TRANSFERÊNCIA, A CASA NOVA VÊ TUDO O QUE É DA CRIANÇA (fase 372, decidido pelo dono em 11/12,
-- item 59 da pauta: *se a criança mudar de casa na transferência, tudo sobre a criança é
-- liberado para a nova casa*). O registro era lido pela casa da linha, e a casa nova não via o
-- que a casa de antes registrou. Agora quem lê o registro da própria casa lê também o da
-- criança que está no alcance dele, com as mesmas regras de cargo de antes. A casa de antes
-- continua lendo o que registrou.
ALTER POLICY child_outing_select ON child_outing
  USING (house_id = ANY (ARRAY(SELECT app_casas_no_alcance())) OR person_id IN (SELECT app_pessoas_no_alcance()));
ALTER POLICY op_select ON outing_permission
  USING (house_id = ANY (ARRAY(SELECT app_casas_no_alcance())) OR person_id IN (SELECT app_pessoas_no_alcance()));
ALTER POLICY visit_select ON visit
  USING (house_id = ANY (ARRAY(SELECT app_casas_no_alcance())) OR person_id IN (SELECT app_pessoas_no_alcance()));
ALTER POLICY fs_select ON family_stay
  USING (house_id = ANY (ARRAY(SELECT app_casas_no_alcance())) OR person_id IN (SELECT app_pessoas_no_alcance()));
ALTER POLICY fsn_select ON family_stay_note
  USING (house_id = ANY (ARRAY(SELECT app_casas_no_alcance())) OR person_id IN (SELECT app_pessoas_no_alcance()));
ALTER POLICY mpp_select ON memory_photo_person
  USING (house_id = ANY (ARRAY(SELECT app_casas_no_alcance())) OR person_id IN (SELECT app_pessoas_no_alcance()));
ALTER POLICY kr_select ON kitchen_request
  USING (house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
         OR (person_id IS NOT NULL AND person_id IN (SELECT app_pessoas_no_alcance())));
