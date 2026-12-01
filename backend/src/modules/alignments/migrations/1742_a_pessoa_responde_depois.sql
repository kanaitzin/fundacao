-- A PESSOA RESPONDE DEPOIS (fase 330, revisão de cuidado de 01/12, correção pedida pelo dono
-- em 01/12).
--
-- No encontro de alinhamento, a pessoa falava uma vez só, na ciência com comentário; depois,
-- só quem registrou escrevia adendo. O registro não se apaga e pode pesar numa decisão sobre
-- o trabalho dela: ela passa a escrever também, a qualquer tempo, como adendo com o nome
-- dela. O que estava escrito continua como estava.
--
-- O corpo vem do catálogo (o vigente é o da 1723), com a guarda trocada.
DO $$
DECLARE v_def text; v_novo text;
BEGIN
  SELECT pg_get_functiondef('app_adendo_do_alinhamento(uuid, text)'::regprocedure) INTO v_def;
  v_novo := replace(v_def,
'  SELECT a.written_by INTO v_autor FROM staff_alignment a WHERE a.id = p_id;
  IF v_autor IS NULL OR v_autor IS DISTINCT FROM app_current_user()',
'  SELECT a.written_by INTO v_autor FROM staff_alignment a
   WHERE a.id = p_id AND app_current_user() IN (a.written_by, a.subject_id);
  IF v_autor IS NULL');
  IF v_novo = v_def THEN RAISE EXCEPTION 'app_adendo_do_alinhamento: a guarda não foi achada'; END IF;
  EXECUTE v_novo;
END $$;

COMMENT ON FUNCTION app_adendo_do_alinhamento(uuid, text) IS
  'O adendo ao encontro de alinhamento (fases 322 e 330): quem registrou e a própria pessoa escrevem, a qualquer tempo; o que estava escrito não muda.';
