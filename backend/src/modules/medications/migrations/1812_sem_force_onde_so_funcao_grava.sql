-- ============================================================
-- SEM FORCE ONDE SÓ FUNÇÃO GRAVA (fase 404)
-- ============================================================
-- Da revisão do banco de 23/12: sete tabelas, de 178, tinham FORCE ROW LEVEL SECURITY. Quem
-- grava nelas é função do dono do banco, e com um dono que não seja superusuário a própria
-- função é recusada (a nota corrigida, o papel da nota, o fechamento do mês). As políticas da
-- aplicação não mudam: ela nunca é a dona.
-- ============================================================
ALTER TABLE medication_purchase_change   NO FORCE ROW LEVEL SECURITY;
ALTER TABLE medication_purchase_document NO FORCE ROW LEVEL SECURITY;
ALTER TABLE house_expense_kind           NO FORCE ROW LEVEL SECURITY;
ALTER TABLE house_closing_day            NO FORCE ROW LEVEL SECURITY;
ALTER TABLE house_closing                NO FORCE ROW LEVEL SECURITY;
