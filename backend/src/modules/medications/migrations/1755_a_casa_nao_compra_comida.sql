-- 1755 · A CASA NÃO COMPRA COMIDA (fase 346; decisão do dono em 03/12).
--
-- *A comida é paga pelo Pão; não tem compra de comida das casas, isso tudo fica com as cozinhas, que
-- não entram no nosso sistema.* O tipo Alimentação e despensa, um dos oito da Fundação desde a
-- 1754, sai da lista: não recebe nota nova, por nenhum caminho (`app_tipo_de_gasto_vale` já
-- recusa o tipo arquivado). Nada se apaga: a nota que tenha sido lançada nele continua nele, na
-- lista, na soma do período e na prestação, como a de todo tipo arquivado.
--
-- O tipo da Fundação não se arquivava (só a casa arquiva o tipo dela, com quem arquivou). Agora a
-- Fundação aposenta o dela por migração, com o motivo escrito no próprio tipo; a casa continua
-- sem arquivar tipo da Fundação (`app_arquivar_tipo_de_gasto` só acha tipo com casa).

ALTER TABLE house_expense_kind ADD COLUMN IF NOT EXISTS retired_reason text;
COMMENT ON COLUMN house_expense_kind.retired_reason IS
  'Por que a Fundação aposentou um dos tipos dela (fase 346). Só no tipo da Fundação arquivado; o da casa guarda quem arquivou.';

ALTER TABLE house_expense_kind DROP CONSTRAINT IF EXISTS tipo_da_fundacao_nao_se_arquiva;
ALTER TABLE house_expense_kind DROP CONSTRAINT IF EXISTS tipo_arquivado_inteiro;
ALTER TABLE house_expense_kind ADD CONSTRAINT tipo_arquivado_inteiro CHECK (
  CASE WHEN house_id IS NULL
       THEN (archived_at IS NULL AND archived_by IS NULL AND retired_reason IS NULL)
         OR (archived_at IS NOT NULL AND archived_by IS NULL AND length(btrim(retired_reason)) >= 10)
       ELSE (archived_at IS NULL) = (archived_by IS NULL) AND retired_reason IS NULL
  END);

UPDATE house_expense_kind
   SET archived_at = now(),
       retired_reason = 'A comida das casas é comprada pelo Pão e fica com as cozinhas (decisão de 03/12/2026).'
 WHERE code = 'alimentacao' AND archived_at IS NULL;

-- O NOME DO TIPO APOSENTADO não volta como tipo da casa: o índice de nome único vale só entre os
-- ativos, e sem esta conferência a casa recriaria o Alimentação e despensa no dia seguinte.
CREATE OR REPLACE FUNCTION app_criar_tipo_de_gasto(p_house uuid, p_nome text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_id uuid; v_nome text := regexp_replace(btrim(coalesce(p_nome, '')), '\s+', ' ', 'g');
BEGIN
  IF NOT app_house_in_scope(p_house) OR coalesce(app_current_role()::text, '') NOT IN ('equipe_tecnica','coordenador') THEN
    RAISE EXCEPTION 'sem_permissao_tipo' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF length(v_nome) < 3 OR length(v_nome) > 60 THEN
    RAISE EXCEPTION 'nome_do_tipo' USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (SELECT 1 FROM house_expense_kind WHERE house_id IS NULL AND archived_at IS NOT NULL
              AND lower(name) = lower(v_nome)) THEN
    RAISE EXCEPTION 'tipo_aposentado' USING ERRCODE = 'check_violation';
  END IF;
  IF EXISTS (SELECT 1 FROM house_expense_kind WHERE archived_at IS NULL
              AND (house_id IS NULL OR house_id = p_house) AND lower(name) = lower(v_nome)) THEN
    RAISE EXCEPTION 'tipo_repetido' USING ERRCODE = 'unique_violation';
  END IF;
  INSERT INTO house_expense_kind (house_id, name, created_by) VALUES (p_house, v_nome, app_current_user())
  RETURNING id INTO v_id;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION app_criar_tipo_de_gasto(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_criar_tipo_de_gasto(uuid, text) TO rede_app;
