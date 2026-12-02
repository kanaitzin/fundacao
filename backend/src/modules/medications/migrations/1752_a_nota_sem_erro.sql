-- ============================================================================
-- 1752 · A NOTA SEM ERRO (fase 341).
--
-- Três defeitos da nota de compra, achados na conferência do financeiro pedida em 02/12
-- (*é muito importante e não pode ter nenhum erro*):
--
--  1. O CNPJ COM LETRAS. Desde julho de 2026 a Receita dá aos CNPJs novos doze caracteres
--     que podem ser letras (IN RFB 2.229/2024). A coluna só aceitava catorze números, e o
--     fornecedor aberto depois de julho não entrava. A conta dos dígitos está em
--     `kernel/common/cnpj.ts`; aqui, só a forma.
--
--  2. A NOTA REPETIDA COM OUTRA ESCRITA. A trava comparava o número como foi digitado: a
--     nota 000123 e a nota 123 do mesmo fornecedor entravam as duas, e o gasto da casa contava
--     a mesma nota duas vezes. O número passa a ser comparado só pelas letras e números, sem os
--     zeros à esquerda (`app_numero_da_nota`); o que foi digitado continua guardado como está.
--
--  3. A COMPRA NO FUTURO. A data da nota não era conferida, e uma data trocada levava a nota
--     para o mês seguinte da prestação de contas.
-- ============================================================================

-- 1. A forma do CNPJ.
ALTER TABLE medication_purchase DROP CONSTRAINT IF EXISTS compra_cnpj_normalizado;
ALTER TABLE medication_purchase ADD CONSTRAINT compra_cnpj_normalizado
  CHECK (supplier_cnpj IS NULL OR supplier_cnpj ~ '^[0-9A-Z]{12}[0-9]{2}$');

-- 2. O número da nota para comparar.
CREATE OR REPLACE FUNCTION app_numero_da_nota(p text)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT nullif(ltrim(regexp_replace(regexp_replace(upper(coalesce(p, '')), '[^0-9A-Z]', '', 'g'),
                                     '^(NFCE|NFE|NF|NUMERO|NRO|NO|N)(?=[0-9])', ''), '0'), '')
$$;
COMMENT ON FUNCTION app_numero_da_nota(text) IS
  'O número da nota para comparar (fase 341): só letras e números, sem o Nº ou NF da frente e sem os zeros à esquerda. Nº 000.123 e 123 são a mesma nota.';

DO $$
DECLARE v_dupla text;
BEGIN
  SELECT format('%s · %s · %s', house_id, supplier_cnpj, app_numero_da_nota(invoice_ref)) INTO v_dupla
    FROM medication_purchase
   WHERE supplier_cnpj IS NOT NULL AND app_numero_da_nota(invoice_ref) IS NOT NULL
   GROUP BY house_id, supplier_cnpj, app_numero_da_nota(invoice_ref)
  HAVING count(*) > 1 LIMIT 1;
  IF v_dupla IS NOT NULL THEN
    RAISE EXCEPTION 'Há notas lançadas duas vezes com outra escrita do número (%). Confira antes de migrar.', v_dupla;
  END IF;
END $$;

DROP INDEX IF EXISTS uq_nota_da_casa;
CREATE UNIQUE INDEX uq_nota_da_casa ON medication_purchase (house_id, supplier_cnpj, app_numero_da_nota(invoice_ref))
  WHERE supplier_cnpj IS NOT NULL AND app_numero_da_nota(invoice_ref) IS NOT NULL;

-- 2 e 3, na função que registra: a mesma comparação na mensagem da nota repetida, e a data.
DO $$
DECLARE
  v_def text := pg_get_functiondef('app_registrar_nota_de_compra(uuid,date,text,text,text,integer,text,text,text,text,text,text,integer,text,jsonb)'::regprocedure);
  v_novo text;
  v_ant text := $a$  IF p_cnpj IS NOT NULL AND nullif(btrim(p_nota), '') IS NOT NULL THEN
    SELECT c.bought_on, c.created_at, app_user_display_name(c.bought_by) AS por INTO v_ant
      FROM medication_purchase c
     WHERE c.house_id = p_house AND c.supplier_cnpj = p_cnpj
       AND upper(btrim(c.invoice_ref)) = upper(btrim(p_nota));$a$;
  v_dep text := $a$  IF p_em IS NULL OR p_em > app_hoje() THEN
    RAISE EXCEPTION 'compra_no_futuro' USING ERRCODE = 'check_violation';
  END IF;
  IF p_cnpj IS NOT NULL AND app_numero_da_nota(p_nota) IS NOT NULL THEN
    SELECT c.bought_on, c.created_at, app_user_display_name(c.bought_by) AS por INTO v_ant
      FROM medication_purchase c
     WHERE c.house_id = p_house AND c.supplier_cnpj = p_cnpj
       AND app_numero_da_nota(c.invoice_ref) = app_numero_da_nota(p_nota);$a$;
BEGIN
  v_novo := replace(v_def, v_ant, v_dep);
  IF v_novo = v_def THEN
    RAISE EXCEPTION 'O trecho da nota repetida não foi achado na app_registrar_nota_de_compra.';
  END IF;
  EXECUTE v_novo;
END $$;
