-- O ENCONTRO DA COORDENAÇÃO VAI À COORDENAÇÃO GERAL, NÃO À COLEGA (fase 331, revisão do banco
-- de 01/12 sobre a 1750 e a 1746).
--
-- A revisão achou, lendo as regras da 1734 contra a 1746 e a 1750:
--  * o encontro de uma COORDENAÇÃO, registrado pela Coordenação Geral que depois saiu, mandava a
--    resposta da pessoa e o aviso do próximo encontro à outra coordenação da mesma casa, que não
--    lê esse encontro (`app_le_o_alinhamento` nega à coordenação da casa o encontro de quem era
--    coordenação no dia). A colega ficava sabendo de um assunto de RH sem poder abri-lo, e a
--    Coordenação Geral, que é quem conduz, não recebia. Agora o encontro de coordenação vai
--    direto à Coordenação Geral;
--  * o vínculo com a casa era lido de dois jeitos: aqui, com `valid_from` e `valid_to` contra o
--    agora; na leitura (`app_user_house_ids`), só o vínculo aberto. Uma coordenação com fim
--    marcado recebia o aviso e não lia o encontro. Fica o vínculo aberto, como na leitura;
--  * a volta do aviso aceitava qualquer marca antiga: uma chamada fora de hora reabria o aviso
--    de um encontro que já passou. Só volta a marca posta na última hora.

DO $$
DECLARE v_def text; v_novo text;
BEGIN
  SELECT pg_get_functiondef('app_alinhamentos_que_chegam(uuid)'::regprocedure) INTO v_def;
  v_novo := replace(v_def,
'    SELECT a.id, a.written_by, a.subject_id, a.house_id, a.institution_id, a.next_on,',
'    SELECT a.id, a.written_by, a.subject_id, a.house_id, a.institution_id, a.next_on, a.subject_role,');
  IF v_novo = v_def THEN RAISE EXCEPTION 'app_alinhamentos_que_chegam: a lista do alvo não foi achada'; END IF;
  v_def := v_novo;
  v_novo := replace(v_def,
'     WHERE NOT t.autor_ativo AND t.house_id IS NOT NULL',
'     WHERE NOT t.autor_ativo AND t.house_id IS NOT NULL AND t.subject_role IS DISTINCT FROM ''coordenador''');
  IF v_novo = v_def THEN RAISE EXCEPTION 'app_alinhamentos_que_chegam: a coordenação da casa não foi achada'; END IF;
  v_def := v_novo;
  v_novo := replace(v_def,
'                      AND x.valid_from <= now() AND (x.valid_to IS NULL OR x.valid_to > now()))',
'                      AND x.valid_to IS NULL)');
  IF v_novo = v_def THEN RAISE EXCEPTION 'app_alinhamentos_que_chegam: o vínculo com a casa não foi achado'; END IF;
  EXECUTE v_novo;
END $$;

CREATE OR REPLACE FUNCTION app_quem_recebe_a_resposta(p_id uuid)
RETURNS SETOF uuid
LANGUAGE plpgsql SECURITY DEFINER STABLE
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE a record;
BEGIN
  SELECT s.id, s.subject_id, s.written_by, s.house_id, s.institution_id, s.subject_role INTO a
    FROM staff_alignment s WHERE s.id = p_id;
  IF a.id IS NULL OR a.subject_id IS DISTINCT FROM app_current_user() OR NOT app_quem_chama_esta_ativo() THEN
    RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM app_user w WHERE w.id = a.written_by AND w.active) THEN
    RETURN NEXT a.written_by;
    RETURN;
  END IF;
  -- O encontro de quem era coordenação no dia não vai à colega da casa: ela não o lê.
  RETURN QUERY
    SELECT c.id FROM app_user c
     WHERE a.house_id IS NOT NULL AND a.subject_role IS DISTINCT FROM 'coordenador'
       AND c.active AND c.role = 'coordenador' AND NOT c.todas_as_casas
       AND c.institution_id = a.institution_id AND c.id <> a.subject_id
       AND EXISTS (SELECT 1 FROM user_house_assignment x
                    WHERE x.user_id = c.id AND x.house_id = a.house_id AND x.valid_to IS NULL);
  IF FOUND THEN RETURN; END IF;
  RETURN QUERY
    SELECT g.id FROM app_user g
     WHERE g.active AND g.role = 'coordenador' AND g.todas_as_casas
       AND g.institution_id = a.institution_id AND g.id <> a.subject_id;
END $$;

CREATE OR REPLACE FUNCTION app_alinhamento_aviso_volta(p_id uuid)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_inst uuid;
BEGIN
  SELECT u.institution_id INTO v_inst FROM app_user u
   WHERE u.id = app_current_user() AND u.active
     AND (u.todas_as_casas OR u.role IN ('enfermagem', 'lider_noturno_geral', 'gestor_geral'));
  IF v_inst IS NULL THEN
    RAISE EXCEPTION 'fora_de_escopo' USING ERRCODE = 'insufficient_privilege';
  END IF;
  -- Só a marca posta agora há pouco: a que tem dias é de um aviso que já chegou a alguém.
  UPDATE staff_alignment SET next_noticed_at = NULL
   WHERE id = p_id AND institution_id = v_inst AND next_noticed_at IS NOT NULL
     AND next_noticed_at > now() - interval '1 hour';
END $$;
