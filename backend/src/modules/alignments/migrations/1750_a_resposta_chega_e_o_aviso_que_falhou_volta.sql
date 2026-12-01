-- A RESPOSTA DO ENCONTRO CHEGA A ALGUÉM, O AVISO QUE NÃO SAIU VOLTA, E SÓ QUEM RODA O RELÓGIO
-- PERGUNTA (fase 331, revisão de segurança de 01/12 sobre as 1742 e 1746).
--
-- A revisão achou três coisas:
--  * a resposta que a pessoa escreve ao encontro (1742) ia a quem registrou, mesmo quando essa
--    conta já estava desativada: a resposta ficava sem ninguém. Ela segue o caminho do aviso do
--    próximo encontro (1746): quem registrou; se saiu, a coordenação da casa do encontro; sem
--    ela, a Coordenação Geral ativa da instituição;
--  * o aviso do próximo encontro era marcado como dado antes de ser entregue, e a falha da
--    entrega não fazia nada: o aviso sumia. Agora o serviço devolve a marca quando a entrega
--    falha, e o relógio tenta de novo no dia seguinte;
--  * com a casa, `app_alinhamentos_que_chegam` conferia só o alcance da casa: qualquer conta da
--    casa marcaria os avisos e receberia os nomes. Só o relógio a chama (a conta dele é de toda a
--    instituição), e a guarda passa a valer com a casa também.

DO $$
DECLARE v_def text; v_novo text;
BEGIN
  SELECT pg_get_functiondef('app_alinhamentos_que_chegam(uuid)'::regprocedure) INTO v_def;
  v_novo := replace(v_def,
'  IF p_house IS NOT NULL THEN
    IF NOT coalesce(app_house_in_scope(p_house), false) THEN',
'  IF v_inst IS NULL THEN
    RAISE EXCEPTION ''fora_de_escopo'' USING ERRCODE = ''insufficient_privilege'';
  END IF;
  IF p_house IS NOT NULL THEN
    IF NOT coalesce(app_house_in_scope(p_house), false) THEN');
  IF v_novo = v_def THEN RAISE EXCEPTION 'app_alinhamentos_que_chegam: a guarda da casa não foi achada'; END IF;
  EXECUTE v_novo;
END $$;

-- O aviso que não pôde ser entregue volta a esperar. Quem pede é quem pode perguntar.
CREATE FUNCTION app_alinhamento_aviso_volta(p_id uuid)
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
  UPDATE staff_alignment SET next_noticed_at = NULL
   WHERE id = p_id AND institution_id = v_inst AND next_noticed_at IS NOT NULL;
END $$;
REVOKE ALL ON FUNCTION app_alinhamento_aviso_volta(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_alinhamento_aviso_volta(uuid) TO rede_app;

-- Quem recebe a resposta da pessoa. Só a própria pessoa do encontro pergunta.
CREATE FUNCTION app_quem_recebe_a_resposta(p_id uuid)
RETURNS SETOF uuid
LANGUAGE plpgsql SECURITY DEFINER STABLE
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE a record;
BEGIN
  SELECT s.id, s.subject_id, s.written_by, s.house_id, s.institution_id INTO a
    FROM staff_alignment s WHERE s.id = p_id;
  IF a.id IS NULL OR a.subject_id IS DISTINCT FROM app_current_user() OR NOT app_quem_chama_esta_ativo() THEN
    RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM app_user w WHERE w.id = a.written_by AND w.active) THEN
    RETURN NEXT a.written_by;
    RETURN;
  END IF;
  RETURN QUERY
    SELECT c.id FROM app_user c
     WHERE a.house_id IS NOT NULL AND c.active AND c.role = 'coordenador' AND NOT c.todas_as_casas
       AND c.institution_id = a.institution_id AND c.id <> a.subject_id
       AND EXISTS (SELECT 1 FROM user_house_assignment x
                    WHERE x.user_id = c.id AND x.house_id = a.house_id
                      AND x.valid_from <= now() AND (x.valid_to IS NULL OR x.valid_to > now()));
  IF FOUND THEN RETURN; END IF;
  RETURN QUERY
    SELECT g.id FROM app_user g
     WHERE g.active AND g.role = 'coordenador' AND g.todas_as_casas
       AND g.institution_id = a.institution_id AND g.id <> a.subject_id;
END $$;
REVOKE ALL ON FUNCTION app_quem_recebe_a_resposta(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_quem_recebe_a_resposta(uuid) TO rede_app;

COMMENT ON FUNCTION app_quem_recebe_a_resposta(uuid) IS
  'Quem recebe a resposta da pessoa ao próprio encontro de alinhamento (fase 331): quem registrou; se saiu, a coordenação da casa do encontro; sem ela, a Coordenação Geral.';
