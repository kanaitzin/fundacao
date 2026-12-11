-- NA TRANSFERÊNCIA, A CASA NOVA VÊ TUDO O QUE É DA CRIANÇA (fase 372, decidido pelo dono em 11/12,
-- item 59 da pauta: *se a criança mudar de casa na transferência, tudo sobre a criança é
-- liberado para a nova casa*). O registro era lido pela casa da linha, e a casa nova não via o
-- que a casa de antes registrou. Agora quem lê o registro da própria casa lê também o da
-- criança que está no alcance dele, com as mesmas regras de cargo de antes. A casa de antes
-- continua lendo o que registrou.
-- A atividade e o compromisso da casa toda (sem criança) continuam só da casa.
ALTER POLICY act_select ON activity
  USING (house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
         OR (person_id IS NOT NULL AND person_id IN (SELECT app_pessoas_no_alcance())));
ALTER POLICY comm_select ON commitment
  USING (house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
         OR (person_id IS NOT NULL AND person_id IN (SELECT app_pessoas_no_alcance())));
