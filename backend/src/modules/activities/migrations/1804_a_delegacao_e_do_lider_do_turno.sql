-- ============================================================
-- PASSAR A ATIVIDADE ADIANTE É DO LÍDER DO TURNO DELA (fase 393)
-- ============================================================
-- A recusa sempre disse "somente o líder do turno e a coordenação delegam", e a
-- função conferia só o cargo: o Líder Noturno Geral passava adiante a atividade das
-- 15h, e o Líder Diurno a das 22h. A fase 392 acertou a mesma conta na substituição
-- e deixou esta anotada. Quem delega passa a ser quem decide a substituição daquela
-- atividade: a técnica e a coordenação da casa, sempre; cada líder, a do turno dele.
--
-- O corpo é o que está no catálogo (a 1724 o escreveu); só a pergunta de quem pode mudou.
-- ============================================================
DO $$
DECLARE v_antes text; v_depois text;
BEGIN
  SELECT pg_get_functiondef('app_delegate_activity(uuid,uuid,text)'::regprocedure) INTO v_antes;
  v_depois := replace(v_antes, 'IF NOT app_can_record_for_others(v_a.house_id) THEN',
                               'IF NOT app_decide_substituicao(v_a.id) THEN');
  IF v_depois = v_antes THEN RAISE EXCEPTION 'app_delegate_activity: a conferência de quem delega não foi achada'; END IF;
  EXECUTE v_depois;
END $$;

COMMENT ON FUNCTION app_decide_substituicao(uuid) IS
  'Quem chama decide de quem é esta atividade (o pedido de substituição, fase 392, e passar adiante, fase 393)? Técnica e coordenação da casa, sempre; o Líder Diurno, a do turno diurno; o Líder Noturno Geral, a do noturno.';
