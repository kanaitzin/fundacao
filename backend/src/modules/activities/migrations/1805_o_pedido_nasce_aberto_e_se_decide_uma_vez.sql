-- ============================================================
-- O PEDIDO NASCE ABERTO E SE DECIDE UMA VEZ (fase 396)
-- ============================================================
-- A revisão do banco das 1803 e 1804 provou, como o papel da aplicação e por fora das
-- telas, três gravações que o servidor nunca faz e o banco aceitava desde a 0110:
--
--  1. qualquer pessoa da casa designava alguém para uma atividade, e em nome de outra;
--  2. o pedido de substituição nascia já decidido, com a coordenação como autora;
--  3. o pedido decidido se decidia de novo, e trocava de motivo, de autor e de quem decidiu.
--
-- As funções que designam (`app_delegate_activity` e as do compromisso) são SECURITY
-- DEFINER e não passam por aqui: a política vale só para o INSERT direto do serviço, que
-- é o do substituto.
-- ============================================================

DROP POLICY aa_all ON activity_assignment;
CREATE POLICY aa_select ON activity_assignment FOR SELECT TO rede_app
  USING (EXISTS (SELECT 1 FROM activity a WHERE a.id = activity_id));
CREATE POLICY aa_insert ON activity_assignment FOR INSERT TO rede_app
  WITH CHECK (assigned_by = app_current_user()
    AND EXISTS (SELECT 1 FROM activity a
                 WHERE a.id = activity_id AND a.house_id = ANY (ARRAY(SELECT app_casas_no_alcance())))
    AND app_decide_substituicao(activity_id));

-- O pedido: quem pede escreve o que é do pedido, e a decisão fica em branco.
REVOKE INSERT, UPDATE ON substitution_request FROM rede_app;
GRANT INSERT (activity_id, house_id, requested_by, reason) ON substitution_request TO rede_app;
GRANT UPDATE (status, authorized_by, substitute_id, decided_at, decision_note)
  ON substitution_request TO rede_app;

ALTER POLICY sub_insert ON substitution_request
  WITH CHECK (house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
    AND requested_by = app_current_user()
    AND status = 'solicitada' AND authorized_by IS NULL AND substitute_id IS NULL AND decided_at IS NULL
    AND EXISTS (SELECT 1 FROM activity a
                 WHERE a.id = activity_id AND a.house_id = substitution_request.house_id));

-- A decisão: só a do pedido aberto, e no nome de quem decide.
ALTER POLICY sub_update ON substitution_request
  USING (status = 'solicitada'
    AND house_id = ANY (ARRAY(SELECT app_casas_no_alcance())) AND app_decide_substituicao(activity_id))
  WITH CHECK (status IN ('atribuida', 'recusada') AND authorized_by = app_current_user()
    AND house_id = ANY (ARRAY(SELECT app_casas_no_alcance())) AND app_decide_substituicao(activity_id));
