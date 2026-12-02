-- ============================================================================
-- 1754 · O FINANCEIRO DA CASA (fase 343; decidido pelo dono em 02/12).
--
-- Até aqui o único dinheiro do sistema era a nota de compra de remédio. Decidido em 02/12:
--
--  * O GASTO É DA CASA, e não por criança: a soma de tudo o que a casa gasta, remédio,
--    despensa, limpeza, reparos e o resto, por tipo, para saber o valor de cada casa;
--  * os oito TIPOS da Fundação, e mais os que a coordenação e a técnica de cada casa criarem,
--    *cada um com sua realidade*; o tipo criado por engano se arquiva, e o que já foi lançado
--    nele continua nele;
--  * lançam as notas da casa a técnica, o Líder Diurno e a coordenação; a de remédio continua
--    também com a Enfermagem (e com o Gestor Geral, que já lançava);
--  * o FECHAMENTO do mês no dia que cada casa escolher: fechado, o período não recebe nota nova,
--    correção, retirada nem papel; reabrir é da coordenação, com o motivo.
--
-- A tabela continua `medication_purchase` (renomear quebraria a história das migrações e da
-- auditoria): é a nota da casa, e o tipo diz do que ela é.
-- ============================================================================

-- OS TIPOS DE GASTO.
CREATE TABLE IF NOT EXISTS house_expense_kind (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  house_id    uuid REFERENCES house(id),
  code        text UNIQUE,
  name        text NOT NULL CHECK (length(btrim(name)) BETWEEN 3 AND 60),
  position    integer NOT NULL DEFAULT 100,
  created_by  uuid REFERENCES app_user(id),
  created_at  timestamptz NOT NULL DEFAULT now(),
  archived_at timestamptz,
  archived_by uuid REFERENCES app_user(id),
  CONSTRAINT tipo_da_fundacao_ou_da_casa CHECK ((house_id IS NULL) = (code IS NOT NULL)),
  CONSTRAINT tipo_arquivado_inteiro CHECK ((archived_at IS NULL) = (archived_by IS NULL)),
  CONSTRAINT tipo_da_fundacao_nao_se_arquiva CHECK (house_id IS NOT NULL OR archived_at IS NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_tipo_da_casa_pelo_nome
  ON house_expense_kind (coalesce(house_id, '00000000-0000-0000-0000-000000000000'::uuid), lower(btrim(name)))
  WHERE archived_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_fk_house_expense_kind_house_id ON house_expense_kind (house_id);
CREATE INDEX IF NOT EXISTS idx_fk_house_expense_kind_created_by ON house_expense_kind (created_by);
CREATE INDEX IF NOT EXISTS idx_fk_house_expense_kind_archived_by ON house_expense_kind (archived_by);
COMMENT ON TABLE house_expense_kind IS
  'Os tipos de gasto (fase 343): os oito da Fundação (sem casa, com código) e os que a coordenação e a técnica de cada casa criam. O tipo arquivado não recebe nota nova; o que já foi lançado nele continua nele.';
INSERT INTO house_expense_kind (code, name, position) VALUES
  ('medicamentos', 'Medicamentos e farmácia', 1),
  ('alimentacao', 'Alimentação e despensa', 2),
  ('limpeza', 'Limpeza e higiene', 3),
  ('reparos', 'Reparos e manutenção', 4),
  ('escolar', 'Material escolar e pedagógico', 5),
  ('vestuario', 'Vestuário e enxoval', 6),
  ('transporte', 'Transporte', 7),
  ('outros', 'Outros', 8)
ON CONFLICT (code) DO NOTHING;
ALTER TABLE house_expense_kind ENABLE ROW LEVEL SECURITY;
ALTER TABLE house_expense_kind FORCE ROW LEVEL SECURITY;
CREATE POLICY hek_select ON house_expense_kind FOR SELECT TO rede_app
  USING (CASE WHEN app_current_role() = ANY (ARRAY['enfermagem','equipe_tecnica','lider_diurno','coordenador','gestor_geral']::role_code[])
              THEN house_id IS NULL OR house_id = ANY (ARRAY(SELECT app_casas_no_alcance())) ELSE false END);
CREATE POLICY hek_insert ON house_expense_kind FOR INSERT TO rede_app WITH CHECK (false);
GRANT SELECT ON house_expense_kind TO rede_app;

CREATE OR REPLACE FUNCTION app_tipo_de_gasto(p_code text)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$ SELECT id FROM house_expense_kind WHERE code = p_code $$;
REVOKE ALL ON FUNCTION app_tipo_de_gasto(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_tipo_de_gasto(text) TO rede_app;

-- O tipo vale para a casa: da Fundação ou dela, e não arquivado.
CREATE OR REPLACE FUNCTION app_tipo_de_gasto_vale(p_house uuid, p_tipo uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$ SELECT coalesce((SELECT archived_at IS NULL AND (house_id IS NULL OR house_id = p_house)
                         FROM house_expense_kind WHERE id = p_tipo), false) $$;
REVOKE ALL ON FUNCTION app_tipo_de_gasto_vale(uuid, uuid) FROM PUBLIC;

-- A nota é de um tipo; a de antes desta fase é de remédio.
ALTER TABLE medication_purchase ADD COLUMN IF NOT EXISTS kind_id uuid REFERENCES house_expense_kind(id);
UPDATE medication_purchase SET kind_id = (SELECT id FROM house_expense_kind WHERE code = 'medicamentos')
 WHERE kind_id IS NULL;
ALTER TABLE medication_purchase ALTER COLUMN kind_id SET NOT NULL;
CREATE INDEX IF NOT EXISTS idx_fk_medication_purchase_kind_id ON medication_purchase (kind_id);
COMMENT ON COLUMN medication_purchase.kind_id IS
  'O tipo de gasto da nota (fase 343). A tabela é a nota da casa: o nome vem de quando só havia remédio.';

-- QUEM MEXE EM QUE NOTA. A técnica, o Líder Diurno e a coordenação, em todas; a Enfermagem e o
-- Gestor Geral, só na de remédio. A trava mora no gatilho, e vale para todo caminho.
CREATE OR REPLACE FUNCTION app_mexe_na_nota_do_tipo(p_tipo uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$ SELECT coalesce(
  coalesce(app_current_role()::text, '') IN ('equipe_tecnica','lider_diurno','coordenador')
  OR (coalesce(app_current_role()::text, '') IN ('enfermagem','gestor_geral')
      AND p_tipo = (SELECT id FROM house_expense_kind WHERE code = 'medicamentos')), false) $$;
REVOKE ALL ON FUNCTION app_mexe_na_nota_do_tipo(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_mexe_na_nota_do_tipo(uuid) TO rede_app;

-- O DIA DO FECHAMENTO de cada casa: 0 é o último dia do mês; de 1 a 28, aquele dia.
CREATE TABLE IF NOT EXISTS house_closing_day (
  id       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  house_id uuid NOT NULL REFERENCES house(id),
  day      smallint NOT NULL CHECK (day BETWEEN 0 AND 28),
  set_by   uuid NOT NULL REFERENCES app_user(id),
  set_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_dia_do_fechamento ON house_closing_day (house_id, set_at DESC);
CREATE INDEX IF NOT EXISTS idx_fk_house_closing_day_set_by ON house_closing_day (set_by);
COMMENT ON TABLE house_closing_day IS
  'O dia em que cada casa fecha o mês (fase 343): 0 é o último dia do mês, de 1 a 28 aquele dia. Vale o último escolhido; o de antes fica. Só cresce.';
ALTER TABLE house_closing_day ENABLE ROW LEVEL SECURITY;
ALTER TABLE house_closing_day FORCE ROW LEVEL SECURITY;
CREATE POLICY hcd_select ON house_closing_day FOR SELECT TO rede_app
  USING (CASE WHEN app_current_role() = ANY (ARRAY['enfermagem','equipe_tecnica','lider_diurno','coordenador','gestor_geral']::role_code[])
              THEN house_id = ANY (ARRAY(SELECT app_casas_no_alcance())) ELSE false END);
CREATE POLICY hcd_insert ON house_closing_day FOR INSERT TO rede_app WITH CHECK (false);
GRANT SELECT ON house_closing_day TO rede_app;

-- O FECHAMENTO: o período, quem fechou, o resumo de quando fechou, e a reabertura com o motivo.
CREATE TABLE IF NOT EXISTS house_closing (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  house_id      uuid NOT NULL REFERENCES house(id),
  period_start  date NOT NULL,
  period_end    date NOT NULL,
  closed_by     uuid NOT NULL REFERENCES app_user(id),
  closed_at     timestamptz NOT NULL DEFAULT now(),
  summary       jsonb NOT NULL,
  reopened_at   timestamptz,
  reopened_by   uuid REFERENCES app_user(id),
  reopen_reason text,
  CONSTRAINT fechamento_em_ordem CHECK (period_start <= period_end),
  CONSTRAINT reabertura_inteira CHECK ((reopened_at IS NULL AND reopened_by IS NULL AND reopen_reason IS NULL)
        OR (reopened_at IS NOT NULL AND reopened_by IS NOT NULL AND length(btrim(reopen_reason)) >= 5))
);
CREATE INDEX IF NOT EXISTS idx_fechamento_da_casa ON house_closing (house_id, period_end DESC);
CREATE INDEX IF NOT EXISTS idx_fk_house_closing_closed_by ON house_closing (closed_by);
CREATE INDEX IF NOT EXISTS idx_fk_house_closing_reopened_by ON house_closing (reopened_by);
COMMENT ON TABLE house_closing IS
  'O fechamento do mês de cada casa (fase 343): o período, quem fechou e o resumo daquele instante (o total por tipo e o que estava a conferir). Fechado, o período não recebe nota nova, correção, retirada nem papel. Reaberto com o motivo, a linha fica, marcada; o fechamento seguinte é outra linha. Só cresce.';
ALTER TABLE house_closing ENABLE ROW LEVEL SECURITY;
ALTER TABLE house_closing FORCE ROW LEVEL SECURITY;
CREATE POLICY hc_select ON house_closing FOR SELECT TO rede_app
  USING (CASE WHEN app_current_role() = ANY (ARRAY['enfermagem','equipe_tecnica','lider_diurno','coordenador','gestor_geral']::role_code[])
              THEN house_id = ANY (ARRAY(SELECT app_casas_no_alcance())) ELSE false END);
CREATE POLICY hc_insert ON house_closing FOR INSERT TO rede_app WITH CHECK (false);
GRANT SELECT ON house_closing TO rede_app;

CREATE OR REPLACE FUNCTION app_dia_do_fechamento(p_house uuid)
RETURNS smallint LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$ SELECT coalesce((SELECT day FROM house_closing_day WHERE house_id = p_house
                        ORDER BY set_at DESC, id DESC LIMIT 1), 0::smallint) $$;
REVOKE ALL ON FUNCTION app_dia_do_fechamento(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_dia_do_fechamento(uuid) TO rede_app;

-- O período de prestação que contém um dia, pelo dia do fechamento da casa.
CREATE OR REPLACE FUNCTION app_periodo_da_casa(p_house uuid, p_dia date)
RETURNS TABLE (de date, ate date) LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE d smallint := app_dia_do_fechamento(p_house); v_ate date;
BEGIN
  IF d = 0 THEN
    RETURN QUERY SELECT date_trunc('month', p_dia)::date,
                        (date_trunc('month', p_dia) + interval '1 month' - interval '1 day')::date;
    RETURN;
  END IF;
  v_ate := (date_trunc('month', p_dia) + make_interval(days => d - 1))::date;
  IF p_dia > v_ate THEN v_ate := (v_ate + interval '1 month')::date; END IF;
  RETURN QUERY SELECT ((v_ate - interval '1 month')::date + 1), v_ate;
END $$;
REVOKE ALL ON FUNCTION app_periodo_da_casa(uuid, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_periodo_da_casa(uuid, date) TO rede_app;

CREATE OR REPLACE FUNCTION app_dia_fechado(p_house uuid, p_dia date)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$ SELECT EXISTS (SELECT 1 FROM house_closing WHERE house_id = p_house AND reopened_at IS NULL
                      AND p_dia BETWEEN period_start AND period_end) $$;
REVOKE ALL ON FUNCTION app_dia_fechado(uuid, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_dia_fechado(uuid, date) TO rede_app;

-- A TRAVA, num lugar só: o período fechado e o tipo do cargo, em toda gravação da nota.
CREATE OR REPLACE FUNCTION app_trava_da_nota()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_c record;
BEGIN
  IF TG_TABLE_NAME = 'medication_purchase' THEN
    IF app_dia_fechado(NEW.house_id, NEW.bought_on)
       OR (TG_OP = 'UPDATE' AND app_dia_fechado(OLD.house_id, OLD.bought_on)) THEN
      RAISE EXCEPTION 'periodo_fechado' USING ERRCODE = 'check_violation';
    END IF;
    IF app_current_user() IS NOT NULL AND (NOT app_mexe_na_nota_do_tipo(NEW.kind_id)
       OR (TG_OP = 'UPDATE' AND NOT app_mexe_na_nota_do_tipo(OLD.kind_id))) THEN
      RAISE EXCEPTION 'tipo_nao_e_do_cargo' USING ERRCODE = 'insufficient_privilege';
    END IF;
  ELSE
    SELECT house_id, bought_on, kind_id INTO v_c FROM medication_purchase WHERE id = NEW.purchase_id;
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
DROP TRIGGER IF EXISTS trg_trava_da_nota ON medication_purchase;
CREATE TRIGGER trg_trava_da_nota BEFORE INSERT OR UPDATE ON medication_purchase
  FOR EACH ROW EXECUTE FUNCTION app_trava_da_nota();
DROP TRIGGER IF EXISTS trg_trava_do_item ON medication_purchase_item;
CREATE TRIGGER trg_trava_do_item BEFORE INSERT OR UPDATE ON medication_purchase_item
  FOR EACH ROW EXECUTE FUNCTION app_trava_da_nota();
DROP TRIGGER IF EXISTS trg_trava_do_papel ON medication_purchase_document;
CREATE TRIGGER trg_trava_do_papel BEFORE INSERT OR UPDATE ON medication_purchase_document
  FOR EACH ROW EXECUTE FUNCTION app_trava_da_nota();

-- CRIAR E ARQUIVAR O TIPO DA CASA: a técnica e a coordenação.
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

CREATE OR REPLACE FUNCTION app_arquivar_tipo_de_gasto(p_tipo uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_house uuid;
BEGIN
  SELECT house_id INTO v_house FROM house_expense_kind WHERE id = p_tipo AND archived_at IS NULL;
  IF v_house IS NULL OR NOT app_house_in_scope(v_house)
     OR coalesce(app_current_role()::text, '') NOT IN ('equipe_tecnica','coordenador') THEN
    RAISE EXCEPTION 'tipo_inexistente' USING ERRCODE = 'no_data_found';
  END IF;
  UPDATE house_expense_kind SET archived_at = now(), archived_by = app_current_user() WHERE id = p_tipo;
  RETURN v_house;
END $$;
REVOKE ALL ON FUNCTION app_arquivar_tipo_de_gasto(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_arquivar_tipo_de_gasto(uuid) TO rede_app;

-- O DIA DO FECHAMENTO, escolhido pela coordenação.
CREATE OR REPLACE FUNCTION app_escolher_dia_do_fechamento(p_house uuid, p_dia smallint)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF NOT app_house_in_scope(p_house) OR coalesce(app_current_role()::text, '') <> 'coordenador' THEN
    RAISE EXCEPTION 'sem_permissao_fechamento' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_dia IS NULL OR p_dia NOT BETWEEN 0 AND 28 THEN
    RAISE EXCEPTION 'dia_do_fechamento' USING ERRCODE = 'check_violation';
  END IF;
  INSERT INTO house_closing_day (house_id, day, set_by) VALUES (p_house, p_dia, app_current_user());
END $$;
REVOKE ALL ON FUNCTION app_escolher_dia_do_fechamento(uuid, smallint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_escolher_dia_do_fechamento(uuid, smallint) TO rede_app;

-- O GASTO DA CASA, por tipo, entre as notas que valem.
CREATE OR REPLACE FUNCTION app_gasto_da_casa(p_house uuid, p_de date, p_ate date)
RETURNS TABLE (tipo_id uuid, tipo text, posicao integer, da_fundacao boolean, notas integer,
               total_cents bigint, sem_valor integer)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT k.id, k.name, k.position, k.house_id IS NULL,
         count(c.id)::int, coalesce(sum(c.total_cents), 0)::bigint,
         count(c.id) FILTER (WHERE c.total_cents IS NULL)::int
    FROM house_expense_kind k
    LEFT JOIN medication_purchase c ON c.kind_id = k.id AND c.house_id = p_house
         AND c.withdrawn_at IS NULL AND c.bought_on BETWEEN p_de AND p_ate
   WHERE app_house_in_scope(p_house) AND app_lanca_nota_de_compra()
     AND (k.house_id IS NULL OR k.house_id = p_house)
     AND (k.archived_at IS NULL OR c.id IS NOT NULL)
   GROUP BY k.id, k.name, k.position, k.house_id
   ORDER BY k.position, k.name
$$;
REVOKE ALL ON FUNCTION app_gasto_da_casa(uuid, date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_gasto_da_casa(uuid, date, date) TO rede_app;

-- FECHAR o período: a coordenação, com o resumo daquele instante.
CREATE OR REPLACE FUNCTION app_fechar_periodo(p_house uuid, p_de date, p_ate date, p_resumo jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_id uuid;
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
  INSERT INTO house_closing (house_id, period_start, period_end, closed_by, summary)
  VALUES (p_house, p_de, p_ate, app_current_user(), coalesce(p_resumo, '{}'::jsonb))
  RETURNING id INTO v_id;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION app_fechar_periodo(uuid, date, date, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_fechar_periodo(uuid, date, date, jsonb) TO rede_app;

CREATE OR REPLACE FUNCTION app_reabrir_periodo(p_id uuid, p_motivo text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_house uuid;
BEGIN
  SELECT house_id INTO v_house FROM house_closing WHERE id = p_id AND reopened_at IS NULL FOR UPDATE;
  IF v_house IS NULL OR NOT app_house_in_scope(v_house) OR coalesce(app_current_role()::text, '') <> 'coordenador' THEN
    RAISE EXCEPTION 'fechamento_inexistente' USING ERRCODE = 'no_data_found';
  END IF;
  IF length(btrim(coalesce(p_motivo, ''))) < 5 THEN
    RAISE EXCEPTION 'motivo_obrigatorio' USING ERRCODE = 'check_violation';
  END IF;
  UPDATE house_closing SET reopened_at = now(), reopened_by = app_current_user(), reopen_reason = btrim(p_motivo)
   WHERE id = p_id;
  RETURN v_house;
END $$;
REVOKE ALL ON FUNCTION app_reabrir_periodo(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_reabrir_periodo(uuid, text) TO rede_app;

-- A LISTA leva o tipo de cada nota.
DO $$
DECLARE v_def text; v_novo text;
BEGIN
  SELECT pg_get_functiondef('app_compras_de_medicamento(uuid,date,date)'::regprocedure) INTO v_def;
  v_novo := replace(v_def, 'retirada_em timestamp with time zone, retirada_por text, motivo_da_retirada text, referencia text)',
                           'retirada_em timestamp with time zone, retirada_por text, motivo_da_retirada text, referencia text, tipo_id uuid, tipo text)');
  v_novo := replace(v_novo, 'c.withdrawn_at, app_user_display_name(c.withdrawn_by), c.withdraw_reason, c.storage_ref',
                            'c.withdrawn_at, app_user_display_name(c.withdrawn_by), c.withdraw_reason, c.storage_ref, c.kind_id, (SELECT k.name FROM house_expense_kind k WHERE k.id = c.kind_id)');
  IF v_novo = v_def OR position('c.kind_id' in v_novo) = 0 OR position('tipo_id uuid' in v_novo) = 0 THEN
    RAISE EXCEPTION '1754: a lista das notas não foi trocada';
  END IF;
  EXECUTE 'DROP FUNCTION app_compras_de_medicamento(uuid, date, date)';
  EXECUTE v_novo;
  EXECUTE 'REVOKE ALL ON FUNCTION app_compras_de_medicamento(uuid, date, date) FROM PUBLIC';
  EXECUTE 'GRANT EXECUTE ON FUNCTION app_compras_de_medicamento(uuid, date, date) TO rede_app';
END $$;

-- O REGISTRO, com o tipo.
DROP FUNCTION IF EXISTS app_registrar_nota_de_compra(uuid,date,text,text,text,integer,text,text,text,text,text,text,integer,text,jsonb,text,boolean);
CREATE FUNCTION app_registrar_nota_de_compra(
  p_house uuid, p_em date, p_itens text, p_fornecedor text, p_cnpj text, p_total_cents integer,
  p_nota text, p_obs text, p_storage text, p_nome text, p_key text, p_mime text, p_size integer,
  p_sha text, p_itens_nf jsonb, p_chave text, p_mesmo_noutra_casa boolean, p_tipo uuid)
RETURNS TABLE (compra_id uuid, total_dos_itens integer)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_id uuid; it jsonb; v_soma integer := 0; v_tem_valor boolean := false; v_texto text;
        v_tipo uuid := coalesce(p_tipo, app_tipo_de_gasto('medicamentos'));
BEGIN
  IF NOT app_house_in_scope(p_house) THEN
    RAISE EXCEPTION 'casa_fora_de_escopo' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT app_lanca_nota_de_compra() THEN
    RAISE EXCEPTION 'sem_permissao_compra' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT app_tipo_de_gasto_vale(p_house, v_tipo) THEN
    RAISE EXCEPTION 'tipo_de_gasto_invalido' USING ERRCODE = 'check_violation';
  END IF;
  IF p_em IS NULL OR p_em > app_hoje() THEN
    RAISE EXCEPTION 'compra_no_futuro' USING ERRCODE = 'check_violation';
  END IF;

  -- O texto dos itens continua existindo (é o que as telas antigas mostram);
  -- com itens detalhados, ele é escrito a partir deles.
  v_texto := btrim(coalesce(p_itens, ''));
  IF v_texto = '' AND jsonb_typeof(p_itens_nf) = 'array' AND jsonb_array_length(p_itens_nf) > 0 THEN
    SELECT string_agg(format('%s × %s', x->>'quantidade', x->>'medicamento'), '; ')
      INTO v_texto FROM jsonb_array_elements(p_itens_nf) x;
  END IF;
  IF coalesce(length(v_texto), 0) < 3 THEN
    RAISE EXCEPTION 'itens_obrigatorios' USING ERRCODE = 'check_violation';
  END IF;

  PERFORM app_recusar_nota_repetida(app_nota_ja_lancada(p_house, p_cnpj, p_nota, p_chave, NULL));
  IF NOT coalesce(p_mesmo_noutra_casa, false) AND app_nota_noutra_casa(p_house, p_cnpj, p_nota, p_chave, NULL) THEN
    RAISE EXCEPTION 'nota_noutra_casa' USING ERRCODE = 'unique_violation';
  END IF;

  INSERT INTO medication_purchase (house_id, bought_on, items, supplier, supplier_cnpj,
                                   total_cents, invoice_ref, note, storage_ref, display_name,
                                   bought_by, access_key, kind_id)
  VALUES (p_house, p_em, v_texto, nullif(btrim(p_fornecedor), ''), p_cnpj,
          p_total_cents, nullif(btrim(p_nota), ''), nullif(btrim(p_obs), ''),
          nullif(btrim(coalesce(p_storage, '')), ''), p_nome, app_current_user(), p_chave, v_tipo)
  RETURNING id INTO v_id;

  IF p_key IS NOT NULL THEN
    INSERT INTO medication_purchase_document (purchase_id, house_id, kind, display_name, storage_key,
                                              mime, size_bytes, sha256, added_by)
    VALUES (v_id, p_house, 'nota', coalesce(nullif(btrim(p_nome), ''), 'Nota fiscal'), p_key,
            coalesce(p_mime, 'application/octet-stream'), p_size, p_sha, app_current_user());
  END IF;

  IF jsonb_typeof(p_itens_nf) = 'array' THEN
    FOR it IN SELECT * FROM jsonb_array_elements(p_itens_nf) LOOP
      INSERT INTO medication_purchase_item (purchase_id, house_id, medication, quantity, unit,
                                            unit_cents, lot, expires_on)
      VALUES (v_id, p_house, btrim(it->>'medicamento'), (it->>'quantidade')::numeric,
              coalesce(nullif(btrim(it->>'unidade'), ''), 'unidade'),
              (it->>'valorUnitarioCentavos')::integer, nullif(btrim(it->>'lote'), ''),
              nullif(it->>'validade', '')::date);
      IF it->>'valorUnitarioCentavos' IS NOT NULL THEN
        v_tem_valor := true;
        v_soma := v_soma + round((it->>'quantidade')::numeric * (it->>'valorUnitarioCentavos')::integer);
      END IF;
    END LOOP;
  END IF;

  IF p_total_cents IS NULL AND v_tem_valor THEN
    UPDATE medication_purchase SET total_cents = v_soma WHERE id = v_id;
  END IF;

  RETURN QUERY SELECT v_id, CASE WHEN v_tem_valor THEN v_soma END;
END $$;
REVOKE ALL ON FUNCTION app_registrar_nota_de_compra(uuid,date,text,text,text,integer,text,text,text,text,text,text,integer,text,jsonb,text,boolean,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_registrar_nota_de_compra(uuid,date,text,text,text,integer,text,text,text,text,text,text,integer,text,jsonb,text,boolean,uuid) TO rede_app;

-- COMPLETAR E CORRIGIR, com o tipo.
-- COMPLETAR E CORRIGIR. `p_campos` traz só o que muda: em, fornecedor, cnpj, nota,
-- totalCentavos, observacao, chave, itens. O que estava em branco se completa sem motivo; o
-- que já tinha valor só muda com o motivo. Nada se apaga: o antes vai para a mudança.
CREATE OR REPLACE FUNCTION app_corrigir_nota_de_compra(p_id uuid, p_campos jsonb, p_motivo text,
                                                       p_mesmo_noutra_casa boolean)
RETURNS TABLE (mudou integer, total_dos_itens integer)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_c medication_purchase%ROWTYPE;
  v_antes jsonb := '{}'::jsonb; v_depois jsonb := '{}'::jsonb;
  v_troca boolean := false; v_n integer := 0;
  v_campo text; v_novo jsonb; v_velho jsonb;
  v_itens_antes jsonb; it jsonb; v_soma integer := 0; v_tem_valor boolean := false;
  v_em date; v_cnpj text; v_nota text; v_chave text;
BEGIN
  SELECT * INTO v_c FROM medication_purchase WHERE id = p_id FOR UPDATE;
  IF v_c.id IS NULL OR NOT app_house_in_scope(v_c.house_id) OR NOT app_lanca_nota_de_compra() THEN
    RAISE EXCEPTION 'nota_inexistente' USING ERRCODE = 'no_data_found';
  END IF;
  IF v_c.withdrawn_at IS NOT NULL THEN
    RAISE EXCEPTION 'nota_retirada' USING ERRCODE = 'check_violation';
  END IF;

  FOR v_campo IN SELECT jsonb_object_keys(coalesce(p_campos, '{}'::jsonb)) LOOP
    IF v_campo = 'itens' THEN CONTINUE; END IF;
    IF v_campo NOT IN ('em','fornecedor','cnpj','nota','totalCentavos','observacao','chave','tipo') THEN
      RAISE EXCEPTION 'campo_desconhecido' USING ERRCODE = 'invalid_parameter_value';
    END IF;
    v_novo := p_campos -> v_campo;
    v_velho := CASE v_campo
      WHEN 'em' THEN to_jsonb(v_c.bought_on::text)
      WHEN 'fornecedor' THEN to_jsonb(v_c.supplier)
      WHEN 'cnpj' THEN to_jsonb(v_c.supplier_cnpj)
      WHEN 'nota' THEN to_jsonb(v_c.invoice_ref)
      WHEN 'totalCentavos' THEN to_jsonb(v_c.total_cents)
      WHEN 'observacao' THEN to_jsonb(v_c.note)
      WHEN 'chave' THEN to_jsonb(v_c.access_key)
      WHEN 'tipo' THEN to_jsonb(v_c.kind_id::text) END;
    IF v_novo IS NULL OR jsonb_typeof(v_novo) = 'null' OR v_novo = to_jsonb(''::text) THEN
      -- Corrigir não apaga: o que está lançado só troca por outro valor.
      RAISE EXCEPTION 'corrigir_nao_apaga' USING ERRCODE = 'check_violation';
    END IF;
    IF v_velho IS NOT NULL AND jsonb_typeof(v_velho) <> 'null' AND v_velho = v_novo THEN CONTINUE; END IF;
    IF v_velho IS NOT NULL AND jsonb_typeof(v_velho) <> 'null' THEN v_troca := true; END IF;
    v_antes := v_antes || jsonb_build_object(v_campo, v_velho);
    v_depois := v_depois || jsonb_build_object(v_campo, v_novo);
    v_n := v_n + 1;
  END LOOP;

  IF p_campos ? 'itens' THEN
    IF jsonb_typeof(p_campos->'itens') <> 'array' OR jsonb_array_length(p_campos->'itens') = 0 THEN
      RAISE EXCEPTION 'corrigir_nao_apaga' USING ERRCODE = 'check_violation';
    END IF;
    SELECT coalesce(jsonb_agg(jsonb_build_object('medicamento', i.medication, 'quantidade', i.quantity,
             'unidade', i.unit, 'valorUnitarioCentavos', i.unit_cents, 'lote', i.lot, 'validade', i.expires_on)
             ORDER BY i.added_at, i.medication), '[]'::jsonb)
      INTO v_itens_antes FROM medication_purchase_item i WHERE i.purchase_id = p_id AND i.replaced_at IS NULL;
    IF v_itens_antes <> '[]'::jsonb THEN v_troca := true; END IF;
    v_antes := v_antes || jsonb_build_object('itens', v_itens_antes);
    v_depois := v_depois || jsonb_build_object('itens', p_campos->'itens');
    v_n := v_n + 1;
  END IF;

  IF v_n = 0 THEN RAISE EXCEPTION 'nada_mudou' USING ERRCODE = 'check_violation'; END IF;
  IF v_troca AND length(btrim(coalesce(p_motivo, ''))) < 5 THEN
    RAISE EXCEPTION 'motivo_obrigatorio' USING ERRCODE = 'check_violation';
  END IF;

  IF v_depois ? 'tipo' AND NOT app_tipo_de_gasto_vale(v_c.house_id, (v_depois->>'tipo')::uuid) THEN
    RAISE EXCEPTION 'tipo_de_gasto_invalido' USING ERRCODE = 'check_violation';
  END IF;
  v_em := coalesce((v_depois->>'em')::date, v_c.bought_on);
  IF v_em > app_hoje() THEN RAISE EXCEPTION 'compra_no_futuro' USING ERRCODE = 'check_violation'; END IF;
  v_cnpj := coalesce(v_depois->>'cnpj', v_c.supplier_cnpj);
  v_nota := coalesce(v_depois->>'nota', v_c.invoice_ref);
  v_chave := coalesce(v_depois->>'chave', v_c.access_key);
  IF v_depois ? 'cnpj' OR v_depois ? 'nota' OR v_depois ? 'chave' THEN
    PERFORM app_recusar_nota_repetida(app_nota_ja_lancada(v_c.house_id, v_cnpj, v_nota, v_chave, p_id));
    IF NOT coalesce(p_mesmo_noutra_casa, false) AND app_nota_noutra_casa(v_c.house_id, v_cnpj, v_nota, v_chave, p_id) THEN
      RAISE EXCEPTION 'nota_noutra_casa' USING ERRCODE = 'unique_violation';
    END IF;
  END IF;

  UPDATE medication_purchase SET
    bought_on = v_em,
    supplier = coalesce(v_depois->>'fornecedor', supplier),
    supplier_cnpj = v_cnpj,
    invoice_ref = v_nota,
    total_cents = coalesce((v_depois->>'totalCentavos')::integer, total_cents),
    note = coalesce(v_depois->>'observacao', note),
    access_key = v_chave,
    kind_id = coalesce((v_depois->>'tipo')::uuid, kind_id)
   WHERE id = p_id;

  IF p_campos ? 'itens' THEN
    UPDATE medication_purchase_item SET replaced_at = now() WHERE purchase_id = p_id AND replaced_at IS NULL;
    FOR it IN SELECT * FROM jsonb_array_elements(p_campos->'itens') LOOP
      INSERT INTO medication_purchase_item (purchase_id, house_id, medication, quantity, unit,
                                            unit_cents, lot, expires_on)
      VALUES (p_id, v_c.house_id, btrim(it->>'medicamento'), (it->>'quantidade')::numeric,
              coalesce(nullif(btrim(it->>'unidade'), ''), 'unidade'),
              (it->>'valorUnitarioCentavos')::integer, nullif(btrim(it->>'lote'), ''),
              nullif(it->>'validade', '')::date);
      IF it->>'valorUnitarioCentavos' IS NOT NULL THEN
        v_tem_valor := true;
        v_soma := v_soma + round((it->>'quantidade')::numeric * (it->>'valorUnitarioCentavos')::integer);
      END IF;
    END LOOP;
    -- O texto dos itens acompanha os itens de agora.
    UPDATE medication_purchase SET items = (
      SELECT string_agg(format('%s × %s', x->>'quantidade', x->>'medicamento'), '; ')
        FROM jsonb_array_elements(p_campos->'itens') x) WHERE id = p_id;
  END IF;

  INSERT INTO medication_purchase_change (purchase_id, house_id, changed_by, kind, reason, before_data, after_data)
  VALUES (p_id, v_c.house_id, app_current_user(), CASE WHEN v_troca THEN 'corrigida' ELSE 'completada' END,
          nullif(btrim(coalesce(p_motivo, '')), ''), v_antes, v_depois);

  RETURN QUERY SELECT v_n, CASE WHEN v_tem_valor THEN v_soma END;
END $$;
REVOKE ALL ON FUNCTION app_corrigir_nota_de_compra(uuid, jsonb, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_corrigir_nota_de_compra(uuid, jsonb, text, boolean) TO rede_app;
