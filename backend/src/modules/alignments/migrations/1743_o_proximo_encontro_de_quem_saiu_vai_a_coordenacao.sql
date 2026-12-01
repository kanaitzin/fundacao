-- O PRÓXIMO ENCONTRO DE QUEM SAIU VAI À COORDENAÇÃO (fase 330, pauta F52c, correção pedida
-- pelo dono em 01/12: *faça as correções*).
--
-- Desde a 1723, quando quem registrou o encontro saiu da Fundação, o aviso do próximo encontro
-- ficava pendente, sem ninguém receber. Agora ele vai à coordenação da casa da pessoa (ou à
-- Coordenação Geral, no encontro registrado sem casa), e só fica pendente se não houver ninguém.
-- A pessoa do encontro nunca recebe o aviso do próprio encontro como quem o conduz.
--
-- A saída ganha `out_registrou`: diz se quem recebe foi quem registrou, para a frase do aviso.
DROP FUNCTION IF EXISTS app_alinhamentos_que_chegam(uuid);

CREATE FUNCTION app_alinhamentos_que_chegam(p_house uuid)
RETURNS TABLE(out_id uuid, out_autor uuid, out_nome text, out_house uuid, out_proximo date, out_registrou boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_inst uuid;
BEGIN
  SELECT u.institution_id INTO v_inst FROM app_user u
   WHERE u.id = app_current_user() AND u.active
     AND (u.todas_as_casas OR u.role IN ('enfermagem', 'lider_noturno_geral', 'gestor_geral'));
  IF p_house IS NOT NULL THEN
    IF NOT coalesce(app_house_in_scope(p_house), false) THEN
      RAISE EXCEPTION 'fora_de_escopo' USING ERRCODE = 'insufficient_privilege';
    END IF;
  ELSIF v_inst IS NULL THEN
    RAISE EXCEPTION 'fora_de_escopo' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN QUERY
  WITH alvo AS (
    SELECT a.id, a.written_by, a.subject_id, a.house_id, a.institution_id, a.next_on
      FROM staff_alignment a
     WHERE a.next_noticed_at IS NULL AND a.next_on <= app_hoje()
       AND (CASE WHEN p_house IS NULL THEN a.house_id IS NULL AND a.institution_id = v_inst
                 ELSE a.house_id = p_house END)
  ), destino AS (
    -- Quem registrou, se ainda está ativo.
    SELECT t.id, t.written_by AS para, t.subject_id, t.house_id, t.next_on, true AS registrou
      FROM alvo t
     WHERE EXISTS (SELECT 1 FROM app_user w WHERE w.id = t.written_by AND w.active)
    UNION ALL
    -- Senão, a coordenação da casa da pessoa, ou a Coordenação Geral no encontro sem casa.
    SELECT t.id, c.id, t.subject_id, t.house_id, t.next_on, false
      FROM alvo t
      JOIN app_user c ON c.active AND c.role = 'coordenador' AND c.institution_id = t.institution_id
                     AND c.id <> t.subject_id
     WHERE NOT EXISTS (SELECT 1 FROM app_user w WHERE w.id = t.written_by AND w.active)
       AND ((t.house_id IS NULL AND c.todas_as_casas)
         OR (t.house_id IS NOT NULL AND NOT c.todas_as_casas
             AND EXISTS (SELECT 1 FROM user_house_assignment x
                          WHERE x.user_id = c.id AND x.house_id = t.house_id
                            AND x.valid_from <= app_hoje()
                            AND (x.valid_to IS NULL OR x.valid_to >= app_hoje()))))
  ), marcado AS (
    UPDATE staff_alignment s SET next_noticed_at = now()
     WHERE s.id IN (SELECT d.id FROM destino d)
    RETURNING s.id
  )
  SELECT d.id, d.para, u.full_name, d.house_id, d.next_on, d.registrou
    FROM destino d
    JOIN marcado m ON m.id = d.id
    JOIN app_user u ON u.id = d.subject_id
   ORDER BY d.next_on;
END $$;

REVOKE ALL ON FUNCTION app_alinhamentos_que_chegam(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_alinhamentos_que_chegam(uuid) TO rede_app;

COMMENT ON FUNCTION app_alinhamentos_que_chegam(uuid) IS
  'O próximo encontro de alinhamento que chegou (fases 322, 1723 e 330): avisa quem registrou; se saiu, a coordenação da casa da pessoa (ou a Coordenação Geral no encontro sem casa). Sem ninguém, fica pendente.';
