-- NA TRANSFERÊNCIA, A CASA NOVA VÊ TUDO O QUE É DA CRIANÇA (fase 372, decidido pelo dono em 11/12,
-- item 59 da pauta: *se a criança mudar de casa na transferência, tudo sobre a criança é
-- liberado para a nova casa*). O registro era lido pela casa da linha, e a casa nova não via o
-- que a casa de antes registrou. Agora quem lê o registro da própria casa lê também o da
-- criança que está no alcance dele, com as mesmas regras de cargo de antes. A casa de antes
-- continua lendo o que registrou.
--
-- O relato restrito continua com quem já o lia (quem escreveu, a técnica, a coordenação e os
-- líderes); o aberto, com a equipe da casa. A casa nova entra pelas mesmas regras.
ALTER POLICY st_select ON statement USING (
  app_pode_ler_relato(author_id, restricted, house_id)
  OR (person_id IS NOT NULL AND person_id IN (SELECT app_pessoas_no_alcance())
      AND (NOT restricted
           OR app_current_role() = ANY (ARRAY['equipe_tecnica','coordenador','lider_diurno','lider_noturno_geral']::role_code[]))));
