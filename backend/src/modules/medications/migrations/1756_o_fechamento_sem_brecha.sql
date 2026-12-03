-- 1756 · O FECHAMENTO SEM BRECHA (fase 347; as revisões do banco e de segurança das 343 a 346).
--
-- 1. A nota retirada de um tipo que saiu da lista (o da Fundação aposentado, o da casa arquivado)
--    voltava a contar pelo Devolver: a volta não perguntava se o tipo ainda vale.
-- 2. Trocar o dia do fechamento depois de fechar um mês deixava dias que nunca mais fechavam
--    (fechado outubro inteiro e escolhido o dia 10, o período de 05/11 virava 11/10 a 10/11, que
--    cruza outubro e é recusado). O período agora começa no dia seguinte ao último fechamento que
--    vale e termina na véspera do próximo; o dia que está num fechamento devolve o próprio fechamento.
-- 3. O fechamento gravava o resumo que recebia, de qualquer período: hoje o período tem de ser o da
--    casa, e o total e o número de notas do resumo são conferidos com o banco depois da trava.
--    A trava da nota espera o fechamento (a mesma chave, compartilhada), então a nota que entra
--    no mesmo instante ou fica antes, e entra no resumo, ou fica depois, e é recusada.
-- 4. O nome do tipo aposentado voltava sem acento (Alimentacao e despensa).
-- 5. O dia do fechamento e o período de uma casa respondiam a quem é de fora.
-- E o índice da chave de quem comprou, que faltava desde a 161.

CREATE OR REPLACE FUNCTION app_nome_sem_acento(p text)
RETURNS text LANGUAGE sql IMMUTABLE
SET search_path = pg_catalog, public, pg_temp
AS $$ SELECT regexp_replace(translate(lower(btrim(coalesce(p, ''))),
  'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn'), '\s+', ' ', 'g') $$;

-- 5. Quem é de fora não lê o dia nem o período; o dia fechado fica só para a trava.
CREATE OR REPLACE FUNCTION app_dia_do_fechamento(p_house uuid)
RETURNS smallint LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$ SELECT CASE WHEN app_house_in_scope(p_house) THEN
         coalesce((SELECT day FROM house_closing_day WHERE house_id = p_house
                    ORDER BY set_at DESC, id DESC LIMIT 1), 0::smallint) END $$;

CREATE OR REPLACE FUNCTION app_periodo_da_casa(p_house uuid, p_dia date)
RETURNS TABLE (de date, ate date) LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE d smallint; v_de date; v_ate date; v_f record;
BEGIN
  IF p_dia IS NULL OR NOT app_house_in_scope(p_house) THEN RETURN; END IF;
  d := app_dia_do_fechamento(p_house);
  -- 2. O dia que está num fechamento que vale pertence a ele.
  SELECT period_start, period_end INTO v_f FROM house_closing
   WHERE house_id = p_house AND reopened_at IS NULL AND p_dia BETWEEN period_start AND period_end
   ORDER BY period_start LIMIT 1;
  IF FOUND THEN RETURN QUERY SELECT v_f.period_start, v_f.period_end; RETURN; END IF;
  IF d = 0 THEN
    v_de := date_trunc('month', p_dia)::date;
    v_ate := (date_trunc('month', p_dia) + interval '1 month' - interval '1 day')::date;
  ELSE
    v_ate := (date_trunc('month', p_dia) + make_interval(days => d - 1))::date;
    IF p_dia > v_ate THEN v_ate := (v_ate + interval '1 month')::date; END IF;
    v_de := (v_ate - interval '1 month')::date + 1;
  END IF;
  -- 2. Começa depois do último fechamento que vale e termina antes do próximo.
  v_de := greatest(v_de, coalesce((SELECT max(period_end) + 1 FROM house_closing
            WHERE house_id = p_house AND reopened_at IS NULL AND period_end >= v_de AND period_end < p_dia), v_de));
  v_ate := least(v_ate, coalesce((SELECT min(period_start) - 1 FROM house_closing
            WHERE house_id = p_house AND reopened_at IS NULL AND period_start <= v_ate AND period_start > p_dia), v_ate));
  RETURN QUERY SELECT v_de, v_ate;
END $$;
REVOKE ALL ON FUNCTION app_periodo_da_casa(uuid, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_periodo_da_casa(uuid, date) TO rede_app;
REVOKE EXECUTE ON FUNCTION app_dia_fechado(uuid, date) FROM rede_app;

-- 3. O fechamento: o período da casa, e o resumo conferido depois da trava.
CREATE OR REPLACE FUNCTION app_fechar_periodo(p_house uuid, p_de date, p_ate date, p_resumo jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_id uuid; v_p record; v_gasto bigint; v_notas int;
BEGIN
  IF NOT app_house_in_scope(p_house) OR coalesce(app_current_role()::text, '') <> 'coordenador' THEN
    RAISE EXCEPTION 'sem_permissao_fechamento' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_de IS NULL OR p_ate IS NULL OR p_de > p_ate OR p_ate > app_hoje() THEN
    RAISE EXCEPTION 'periodo_invalido' USING ERRCODE = 'check_violation';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('fechamento:' || p_house::text));
  IF EXISTS (SELECT 1 FROM house_closing WHERE house_id = p_house AND reopened_at IS NULL
              AND period_start <= p_ate AND period_end >= p_de) THEN
    RAISE EXCEPTION 'periodo_ja_fechado' USING ERRCODE = 'unique_violation';
  END IF;
  SELECT * INTO v_p FROM app_periodo_da_casa(p_house, p_de);
  IF v_p.de IS DISTINCT FROM p_de OR v_p.ate IS DISTINCT FROM p_ate THEN
    RAISE EXCEPTION 'periodo_invalido' USING ERRCODE = 'check_violation';
  END IF;
  SELECT coalesce(sum(total_cents), 0), count(*) INTO v_gasto, v_notas FROM medication_purchase
   WHERE house_id = p_house AND withdrawn_at IS NULL AND bought_on BETWEEN p_de AND p_ate;
  IF p_resumo IS NULL OR (p_resumo->>'gastoCentavos') IS DISTINCT FROM v_gasto::text
     OR (p_resumo->>'notas') IS DISTINCT FROM v_notas::text THEN
    RAISE EXCEPTION 'resumo_mudou' USING ERRCODE = 'serialization_failure';
  END IF;
  INSERT INTO house_closing (house_id, period_start, period_end, closed_by, summary)
  VALUES (p_house, p_de, p_ate, app_current_user(), p_resumo)
  RETURNING id INTO v_id;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION app_fechar_periodo(uuid, date, date, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_fechar_periodo(uuid, date, date, jsonb) TO rede_app;

-- 1 e 3. A trava da nota espera o fechamento, e a volta da nota retirada pergunta o tipo.
CREATE OR REPLACE FUNCTION app_trava_da_nota()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_c record;
BEGIN
  IF TG_TABLE_NAME = 'medication_purchase' THEN
    PERFORM pg_advisory_xact_lock_shared(hashtext('fechamento:' || NEW.house_id::text));
    IF TG_OP = 'UPDATE' AND OLD.house_id IS DISTINCT FROM NEW.house_id THEN
      PERFORM pg_advisory_xact_lock_shared(hashtext('fechamento:' || OLD.house_id::text));
    END IF;
    IF app_dia_fechado(NEW.house_id, NEW.bought_on)
       OR (TG_OP = 'UPDATE' AND app_dia_fechado(OLD.house_id, OLD.bought_on)) THEN
      RAISE EXCEPTION 'periodo_fechado' USING ERRCODE = 'check_violation';
    END IF;
    IF app_current_user() IS NOT NULL AND (NOT app_mexe_na_nota_do_tipo(NEW.kind_id)
       OR (TG_OP = 'UPDATE' AND NOT app_mexe_na_nota_do_tipo(OLD.kind_id))) THEN
      RAISE EXCEPTION 'tipo_nao_e_do_cargo' USING ERRCODE = 'insufficient_privilege';
    END IF;
    IF TG_OP = 'UPDATE' AND OLD.withdrawn_at IS NOT NULL AND NEW.withdrawn_at IS NULL
       AND NOT app_tipo_de_gasto_vale(NEW.house_id, NEW.kind_id) THEN
      RAISE EXCEPTION 'tipo_fora_da_lista' USING ERRCODE = 'check_violation';
    END IF;
  ELSE
    SELECT house_id, bought_on, kind_id INTO v_c FROM medication_purchase WHERE id = NEW.purchase_id;
    PERFORM pg_advisory_xact_lock_shared(hashtext('fechamento:' || v_c.house_id::text));
    IF app_dia_fechado(v_c.house_id, v_c.bought_on) THEN
      RAISE EXCEPTION 'periodo_fechado' USING ERRCODE = 'check_violation';
    END IF;
    IF app_current_user() IS NOT NULL AND NOT app_mexe_na_nota_do_tipo(v_c.kind_id) THEN
      RAISE EXCEPTION 'tipo_nao_e_do_cargo' USING ERRCODE = 'insufficient_privilege';
    END IF;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app_trava_da_nota() FROM PUBLIC;

-- 4. O nome do tipo aposentado, comparado sem acento e sem espaço a mais.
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
              AND app_nome_sem_acento(name) = app_nome_sem_acento(v_nome)) THEN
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

CREATE INDEX IF NOT EXISTS idx_fk_medication_purchase_bought_by ON medication_purchase (bought_by);
