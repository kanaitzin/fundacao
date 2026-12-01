-- O AVISO DO PRÓXIMO ENCONTRO, UMA VEZ SÓ E ATÉ A COORDENAÇÃO GERAL (fase 330, revisão do
-- banco de 01/12 sobre a 1743).
--
-- A revisão provou três coisas na 1743:
--  * duas chamadas ao mesmo tempo mandavam o mesmo aviso duas vezes: a condição
--    `next_noticed_at IS NULL` tinha saído do UPDATE, e o PostgreSQL, ao reler a linha que a
--    primeira transação acabou de marcar, só conferia o `id IN (...)`. Volta ao UPDATE;
--  * o encontro da coordenação de uma casa, registrado pela Coordenação Geral que saiu, não
--    chegava a ninguém quando a casa não tinha outra coordenação: o aviso sobe à Coordenação
--    Geral ativa da instituição;
--  * o vínculo com a casa (`timestamptz`) era comparado com a data de hoje: quem entrou hoje às
--    10h não recebia. Compara-se com o instante de agora.
-- E a casa é a do encontro (`staff_alignment.house_id`, a do dia em que foi registrado).
CREATE OR REPLACE FUNCTION app_alinhamentos_que_chegam(p_house uuid)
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
    SELECT a.id, a.written_by, a.subject_id, a.house_id, a.institution_id, a.next_on,
           EXISTS (SELECT 1 FROM app_user w WHERE w.id = a.written_by AND w.active) AS autor_ativo
      FROM staff_alignment a
     WHERE a.next_noticed_at IS NULL AND a.next_on <= app_hoje()
       AND (CASE WHEN p_house IS NULL THEN a.house_id IS NULL AND a.institution_id = v_inst
                 ELSE a.house_id = p_house END)
  ), da_casa AS (
    -- A coordenação da casa do encontro, quando quem registrou saiu.
    SELECT t.id, c.id AS para
      FROM alvo t
      JOIN app_user c ON c.active AND c.role = 'coordenador' AND c.institution_id = t.institution_id
                     AND c.id <> t.subject_id AND NOT c.todas_as_casas
     WHERE NOT t.autor_ativo AND t.house_id IS NOT NULL
       AND EXISTS (SELECT 1 FROM user_house_assignment x
                    WHERE x.user_id = c.id AND x.house_id = t.house_id
                      AND x.valid_from <= now() AND (x.valid_to IS NULL OR x.valid_to > now()))
  ), destino AS (
    SELECT t.id, t.written_by AS para, t.subject_id, t.house_id, t.next_on, true AS registrou
      FROM alvo t WHERE t.autor_ativo
    UNION ALL
    SELECT t.id, d.para, t.subject_id, t.house_id, t.next_on, false
      FROM alvo t JOIN da_casa d ON d.id = t.id
    UNION ALL
    -- Sem coordenação da casa (ou no encontro sem casa): a Coordenação Geral da instituição.
    SELECT t.id, g.id, t.subject_id, t.house_id, t.next_on, false
      FROM alvo t
      JOIN app_user g ON g.active AND g.role = 'coordenador' AND g.todas_as_casas
                     AND g.institution_id = t.institution_id AND g.id <> t.subject_id
     WHERE NOT t.autor_ativo AND NOT EXISTS (SELECT 1 FROM da_casa d WHERE d.id = t.id)
  ), marcado AS (
    UPDATE staff_alignment s SET next_noticed_at = now()
     WHERE s.id IN (SELECT d.id FROM destino d) AND s.next_noticed_at IS NULL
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
  'O próximo encontro de alinhamento que chegou (fases 322, 1723, 330): avisa quem registrou; se saiu, a coordenação da casa do encontro; sem ela, a Coordenação Geral. Marca uma vez só, mesmo com duas chamadas ao mesmo tempo.';
