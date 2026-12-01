-- O RANKING CREDITA QUEM FEZ, E CONTA A CHAMADA UMA VEZ (fase 330, revisão do banco de 01/12
-- sobre a 1741).
--
-- A revisão provou na 1741:
--  * a atividade registrada pelo líder em nome do educador contava para o líder: quem fez é
--    `activity_execution.performed_by` (quem registrou é `user_id`);
--  * cada criança marcada na chamada valia um registro: uma chamada de vinte crianças valia
--    vinte linhas da ATA, e o "registros por pessoa" crescia com o tamanho da casa. Conta-se
--    a chamada em que a pessoa marcou, uma vez.
-- As duas funções são reescritas pelo catálogo, trocando só os trechos da 1741.
DO $$
DECLARE v_def text; v_novo text;
BEGIN
  SELECT pg_get_functiondef('app_ranking_das_casas(date, date)'::regprocedure) INTO v_def;
  v_novo := replace(replace(v_def,
'    SELECT k2.house_id, r2.recorded_by FROM check_result r2
      JOIN collective_check k2 ON k2.id = r2.check_id
     WHERE (r2.recorded_at AT TIME ZONE app_fuso())::date BETWEEN p_de AND v_ate',
'    SELECT DISTINCT ON (r2.check_id, r2.recorded_by) k2.house_id, r2.recorded_by FROM check_result r2
      JOIN collective_check k2 ON k2.id = r2.check_id
     WHERE (r2.recorded_at AT TIME ZONE app_fuso())::date BETWEEN p_de AND v_ate'),
'    SELECT a2.house_id, e2.user_id FROM activity_execution e2',
'    SELECT a2.house_id, coalesce(e2.performed_by, e2.user_id) FROM activity_execution e2');
  IF v_novo = v_def OR position('DISTINCT ON (r2.check_id' IN v_novo) = 0 OR position('performed_by' IN v_novo) = 0 THEN
    RAISE EXCEPTION 'app_ranking_das_casas: os trechos da 1741 não foram achados';
  END IF;
  EXECUTE v_novo;

  SELECT pg_get_functiondef('app_ranking_das_pessoas(uuid, date, date)'::regprocedure) INTO v_def;
  v_novo := replace(replace(v_def,
'    SELECT r2.recorded_by, ''marcacao'' FROM check_result r2
      JOIN collective_check k2 ON k2.id = r2.check_id',
'    SELECT DISTINCT ON (r2.check_id, r2.recorded_by) r2.recorded_by, ''marcacao'' FROM check_result r2
      JOIN collective_check k2 ON k2.id = r2.check_id'),
'    SELECT e2.user_id, ''atividade'' FROM activity_execution e2',
'    SELECT coalesce(e2.performed_by, e2.user_id), ''atividade'' FROM activity_execution e2');
  IF v_novo = v_def OR position('DISTINCT ON (r2.check_id' IN v_novo) = 0 OR position('performed_by' IN v_novo) = 0 THEN
    RAISE EXCEPTION 'app_ranking_das_pessoas: os trechos da 1741 não foram achados';
  END IF;
  EXECUTE v_novo;
END $$;
