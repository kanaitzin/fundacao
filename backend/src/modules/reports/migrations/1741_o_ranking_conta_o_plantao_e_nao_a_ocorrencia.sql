-- O RANKING CONTA O PLANTÃO, E NÃO A OCORRÊNCIA (fase 330, revisão de cuidado de 01/12,
-- correção pedida pelo dono em 01/12: *faça as correções*).
--
-- A conta do *uso do sistema* (1727) somava a ocorrência aberta como registro: abrir
-- ocorrência sobre criança fazia a pessoa e a casa subirem. E deixava de fora o trabalho
-- do plantão: no protótipo, nove educadores apareciam com zero no mês em que a casa
-- assinou 147 passagens. Aqui a ocorrência sai, e entram a passagem assinada, a criança
-- marcada na chamada e a atividade concluída.
--
-- As duas funções são reescritas pelo catálogo (o corpo vigente, e não a 1727), trocando
-- só o trecho da ocorrência; o DO confere que a troca aconteceu nas duas, ou para.

DO $$
DECLARE
  v_def text; v_novo text;
  v_casas_antes constant text :=
'    UNION ALL
    SELECT o.house_id, o.opened_by FROM incident o
     WHERE (o.opened_at AT TIME ZONE app_fuso())::date BETWEEN p_de AND v_ate';
  v_casas_depois constant text :=
'    UNION ALL
    SELECT h2.house_id, h2.user_id FROM handover h2
     WHERE (h2.signed_at AT TIME ZONE app_fuso())::date BETWEEN p_de AND v_ate
    UNION ALL
    SELECT k2.house_id, r2.recorded_by FROM check_result r2
      JOIN collective_check k2 ON k2.id = r2.check_id
     WHERE (r2.recorded_at AT TIME ZONE app_fuso())::date BETWEEN p_de AND v_ate
    UNION ALL
    SELECT a2.house_id, e2.user_id FROM activity_execution e2
      JOIN activity a2 ON a2.id = e2.activity_id
     WHERE e2.resulting_state IN (''concluida_no_horario'', ''concluida_com_atraso'')
       AND (e2.recorded_at AT TIME ZONE app_fuso())::date BETWEEN p_de AND v_ate';
  v_pessoas_antes constant text :=
'    UNION ALL
    SELECT o.opened_by, ''ocorrencia'' FROM incident o
     WHERE o.house_id = p_house AND (o.opened_at AT TIME ZONE app_fuso())::date BETWEEN p_de AND v_ate';
  v_pessoas_depois constant text :=
'    UNION ALL
    SELECT h2.user_id, ''passagem'' FROM handover h2
     WHERE h2.house_id = p_house AND (h2.signed_at AT TIME ZONE app_fuso())::date BETWEEN p_de AND v_ate
    UNION ALL
    SELECT r2.recorded_by, ''marcacao'' FROM check_result r2
      JOIN collective_check k2 ON k2.id = r2.check_id
     WHERE k2.house_id = p_house AND (r2.recorded_at AT TIME ZONE app_fuso())::date BETWEEN p_de AND v_ate
    UNION ALL
    SELECT e2.user_id, ''atividade'' FROM activity_execution e2
      JOIN activity a2 ON a2.id = e2.activity_id
     WHERE a2.house_id = p_house
       AND e2.resulting_state IN (''concluida_no_horario'', ''concluida_com_atraso'')
       AND (e2.recorded_at AT TIME ZONE app_fuso())::date BETWEEN p_de AND v_ate';
BEGIN
  SELECT pg_get_functiondef('app_ranking_das_casas(date, date)'::regprocedure) INTO v_def;
  v_novo := replace(v_def, v_casas_antes, v_casas_depois);
  IF v_novo = v_def THEN RAISE EXCEPTION 'app_ranking_das_casas: o trecho da ocorrência não foi achado'; END IF;
  EXECUTE v_novo;

  SELECT pg_get_functiondef('app_ranking_das_pessoas(uuid, date, date)'::regprocedure) INTO v_def;
  v_novo := replace(v_def, v_pessoas_antes, v_pessoas_depois);
  IF v_novo = v_def THEN RAISE EXCEPTION 'app_ranking_das_pessoas: o trecho da ocorrência não foi achado'; END IF;
  EXECUTE v_novo;
END $$;

COMMENT ON FUNCTION app_ranking_das_pessoas(uuid, date, date) IS
  'O que cada pessoa da equipe registrou numa casa, por tipo (fases 323 e 330): linhas da ATA, doses, chamadas confirmadas, crianças marcadas na chamada, passagens assinadas, atividades concluídas, frequência, atendimentos e visitas. A ocorrência não conta, para não premiar quem abre ocorrência sobre criança. Quem não registrou aparece com zero.';
