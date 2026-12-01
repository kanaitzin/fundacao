-- O "NÃO SE APLICA" COM A GUARDA DO CARGO ESCRITA COMO A DA CASA (fase 330).
--
-- A 1747 guardou o cargo em `v_role` já com o `coalesce`, e por isso o cargo nulo nunca
-- passava; mas a comparação `v_role NOT IN (...)` é a forma que a regra da 1717 recusa, porque
-- quem copiar a função sem a linha de cima traz de volta a guarda que deixa o nulo passar. A
-- comparação passa a levar o `coalesce` na própria linha, pelo catálogo, trocando só o trecho.
DO $$
DECLARE v_def text; v_novo text;
BEGIN
  SELECT pg_get_functiondef('app_cadastro_nao_se_aplica(uuid, text, text, boolean)'::regprocedure) INTO v_def;
  v_novo := replace(v_def, 'IF v_role NOT IN (', 'IF coalesce(v_role, '''') NOT IN (');
  IF v_novo = v_def THEN RAISE EXCEPTION 'app_cadastro_nao_se_aplica: a guarda do cargo não foi achada'; END IF;
  EXECUTE v_novo;
END $$;
