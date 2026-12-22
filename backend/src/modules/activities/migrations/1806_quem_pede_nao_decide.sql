-- ============================================================
-- QUEM PEDE A SUBSTITUIÇÃO NÃO DECIDE O PRÓPRIO PEDIDO (fase 397)
-- ============================================================
-- Decidido pelo dono em 22/12 (item 61(f) da pauta): sempre outra pessoa. O líder, a
-- técnica e a coordenação pediam para ser substituídos e aprovavam o próprio pedido pelo
-- Dia da Casa; a aba *Esperando por você* já não o mostrava a quem pediu, e a política
-- deixava. Quem decide continua sendo o `app_decide_substituicao`, menos quem pediu.
--
-- O `requested_by` não muda depois de gravado (a aplicação não tem UPDATE nele, 1805),
-- então basta a pergunta sobre a linha de antes.
-- ============================================================
ALTER POLICY sub_update ON substitution_request
  USING (status = 'solicitada' AND requested_by <> app_current_user()
    AND house_id = ANY (ARRAY(SELECT app_casas_no_alcance())) AND app_decide_substituicao(activity_id));
