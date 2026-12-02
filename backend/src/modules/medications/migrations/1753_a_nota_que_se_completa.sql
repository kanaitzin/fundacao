-- ============================================================================
-- 1753 · A NOTA QUE SE COMPLETA, SE CORRIGE E SE RETIRA (fase 342; decidido pelo dono em 02/12).
--
-- Até aqui, depois de lançada, a nota de compra não mudava mais: o valor que faltou ficava
-- faltando, o papel não se anexava depois (a tela prometia que sim), o valor digitado errado
-- ficava errado na prestação de contas e a nota lançada por engano somava no gasto para sempre.
-- Decidido em 02/12 (*quero que seja possível alterar, remover e adicionar novos custos*):
--
--  * quem lança a nota a COMPLETA (o que está em branco) e a CORRIGE com o motivo; o valor de
--    antes fica guardado com quem mudou e quando (`medication_purchase_change`), e nada se apaga:
--    o item trocado fica marcado (`replaced_at`), não some;
--  * a nota lançada por engano se RETIRA com o motivo: sai das somas e da prestação, fica na
--    lista como retirada, e se devolve com o motivo se a retirada foi engano;
--  * os PAPÉIS da nota (a nota, o DANFE, o DACTE e o comprovante de pagamento) entram quantos
--    forem, no lançamento ou depois (`medication_purchase_document`); o papel posto por engano
--    sai da nota com o motivo, e o arquivo fica guardado;
--  * a CHAVE DE ACESSO do DANFE (44 caracteres) entra, opcional e conferida pelo dígito no
--    servidor; com ela, a mesma nota na casa é recusada sem depender de como o número foi escrito;
--  * a MESMA NOTA NOUTRA CASA da instituição avisa e não trava: a pessoa confirma e segue
--    (a compra dividida entre duas casas), e o aviso diz só que existe, sem nada da outra casa.
-- ============================================================================

-- A chave de acesso. Desde o CNPJ com letras, as posições 7 a 20 da chave podem ter letras.
ALTER TABLE medication_purchase ADD COLUMN IF NOT EXISTS access_key text;
DO $$ BEGIN
  ALTER TABLE medication_purchase ADD CONSTRAINT compra_chave_de_acesso
    CHECK (access_key IS NULL OR access_key ~ '^[0-9]{6}[0-9A-Z]{12}[0-9]{26}$');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
COMMENT ON COLUMN medication_purchase.access_key IS
  'A chave de acesso do DANFE ou do DACTE, 44 caracteres, conferida pelo dígito no servidor (fase 342). Opcional: cupom e recibo não têm.';

-- A nota retirada: sai das somas, fica na lista.
ALTER TABLE medication_purchase ADD COLUMN IF NOT EXISTS withdrawn_at timestamptz;
ALTER TABLE medication_purchase ADD COLUMN IF NOT EXISTS withdrawn_by uuid REFERENCES app_user(id);
ALTER TABLE medication_purchase ADD COLUMN IF NOT EXISTS withdraw_reason text;
DO $$ BEGIN
  ALTER TABLE medication_purchase ADD CONSTRAINT compra_retirada_inteira
    CHECK ((withdrawn_at IS NULL AND withdrawn_by IS NULL AND withdraw_reason IS NULL)
        OR (withdrawn_at IS NOT NULL AND withdrawn_by IS NOT NULL AND length(btrim(withdraw_reason)) >= 5));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS idx_fk_medication_purchase_withdrawn_by ON medication_purchase (withdrawn_by);
COMMENT ON COLUMN medication_purchase.withdrawn_at IS
  'Quando a nota foi retirada por engano de lançamento (fase 342). Retirada, ela não soma no gasto nem entra na prestação; o histórico da retirada e da devolução fica em medication_purchase_change.';

-- A nota repetida vale entre as notas que contam: a retirada não impede lançar a certa.
DROP INDEX IF EXISTS uq_nota_da_casa;
CREATE UNIQUE INDEX uq_nota_da_casa
  ON medication_purchase (house_id, supplier_cnpj, app_numero_da_nota(invoice_ref))
  WHERE supplier_cnpj IS NOT NULL AND app_numero_da_nota(invoice_ref) IS NOT NULL AND withdrawn_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_chave_da_nota_na_casa
  ON medication_purchase (house_id, access_key) WHERE access_key IS NOT NULL AND withdrawn_at IS NULL;

-- O item trocado numa correção fica, marcado; e os itens saem na ordem em que foram escritos.
ALTER TABLE medication_purchase_item ADD COLUMN IF NOT EXISTS replaced_at timestamptz;
ALTER TABLE medication_purchase_item ADD COLUMN IF NOT EXISTS added_at timestamptz NOT NULL DEFAULT clock_timestamp();
COMMENT ON COLUMN medication_purchase_item.added_at IS
  'Quando o item entrou (fase 342): a nota lista os itens nesta ordem, a do papel.';
COMMENT ON COLUMN medication_purchase_item.replaced_at IS
  'Quando o item saiu da nota por uma correção (fase 342). O item fica guardado; a nota de hoje lê só os que não têm data aqui.';

-- O que mudou na nota.
CREATE TABLE IF NOT EXISTS medication_purchase_change (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_id uuid NOT NULL REFERENCES medication_purchase(id),
  house_id    uuid NOT NULL REFERENCES house(id),
  changed_by  uuid NOT NULL REFERENCES app_user(id),
  changed_at  timestamptz NOT NULL DEFAULT now(),
  kind        text NOT NULL CHECK (kind IN ('corrigida','completada','retirada','devolvida','papel_tirado')),
  reason      text,
  before_data jsonb NOT NULL,
  after_data  jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_mudanca_da_nota ON medication_purchase_change (purchase_id, changed_at);
CREATE INDEX IF NOT EXISTS idx_fk_medication_purchase_change_house_id ON medication_purchase_change (house_id);
CREATE INDEX IF NOT EXISTS idx_fk_medication_purchase_change_changed_by ON medication_purchase_change (changed_by);
COMMENT ON TABLE medication_purchase_change IS
  'O que mudou numa nota de compra (fase 342): o antes e o depois de cada campo, a retirada e a devolução da nota e o papel tirado, com quem, quando e o motivo. Só cresce.';
ALTER TABLE medication_purchase_change ENABLE ROW LEVEL SECURITY;
ALTER TABLE medication_purchase_change FORCE ROW LEVEL SECURITY;
CREATE POLICY mpc_select ON medication_purchase_change FOR SELECT TO rede_app
  USING (CASE WHEN app_current_role() = ANY (ARRAY['enfermagem','equipe_tecnica','lider_diurno','coordenador','gestor_geral']::role_code[])
              THEN house_id = ANY (ARRAY(SELECT app_casas_no_alcance())) ELSE false END);
CREATE POLICY mpc_insert ON medication_purchase_change FOR INSERT TO rede_app WITH CHECK (false);
GRANT SELECT ON medication_purchase_change TO rede_app;

-- Os papéis da nota: a nota, o DANFE, o DACTE e o comprovante, quantos forem.
CREATE TABLE IF NOT EXISTS medication_purchase_document (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_id   uuid NOT NULL REFERENCES medication_purchase(id),
  house_id      uuid NOT NULL REFERENCES house(id),
  kind          text NOT NULL CHECK (kind IN ('nota','danfe','dacte','comprovante')),
  display_name  text NOT NULL CHECK (length(btrim(display_name)) >= 1),
  storage_key   text NOT NULL,
  mime          text NOT NULL,
  size_bytes    integer NOT NULL CHECK (size_bytes > 0),
  sha256        text NOT NULL,
  added_by      uuid NOT NULL REFERENCES app_user(id),
  added_at      timestamptz NOT NULL DEFAULT now(),
  removed_at    timestamptz,
  removed_by    uuid REFERENCES app_user(id),
  remove_reason text,
  CONSTRAINT papel_tirado_inteiro CHECK ((removed_at IS NULL AND removed_by IS NULL AND remove_reason IS NULL)
        OR (removed_at IS NOT NULL AND removed_by IS NOT NULL AND length(btrim(remove_reason)) >= 5))
);
CREATE INDEX IF NOT EXISTS idx_papel_da_nota ON medication_purchase_document (purchase_id, added_at);
CREATE INDEX IF NOT EXISTS idx_fk_medication_purchase_document_house_id ON medication_purchase_document (house_id);
CREATE INDEX IF NOT EXISTS idx_fk_medication_purchase_document_added_by ON medication_purchase_document (added_by);
CREATE INDEX IF NOT EXISTS idx_fk_medication_purchase_document_removed_by ON medication_purchase_document (removed_by);
COMMENT ON TABLE medication_purchase_document IS
  'Os papéis de uma nota de compra (fase 342): a nota, o DANFE, o DACTE e o comprovante de pagamento, quantos forem, no lançamento ou depois. A chave do arquivo sai só pela função que abre e registra a abertura. O papel tirado por engano fica, marcado. Só cresce.';
ALTER TABLE medication_purchase_document ENABLE ROW LEVEL SECURITY;
ALTER TABLE medication_purchase_document FORCE ROW LEVEL SECURITY;
CREATE POLICY mpd_select ON medication_purchase_document FOR SELECT TO rede_app
  USING (CASE WHEN app_current_role() = ANY (ARRAY['enfermagem','equipe_tecnica','lider_diurno','coordenador','gestor_geral']::role_code[])
              THEN house_id = ANY (ARRAY(SELECT app_casas_no_alcance())) ELSE false END);
CREATE POLICY mpd_insert ON medication_purchase_document FOR INSERT TO rede_app WITH CHECK (false);
GRANT SELECT (id, purchase_id, house_id, kind, display_name, mime, size_bytes, added_by, added_at,
              removed_at, removed_by, remove_reason)
  ON medication_purchase_document TO rede_app;

-- O papel guardado até aqui na própria nota passa a ser o primeiro papel dela.
INSERT INTO medication_purchase_document (purchase_id, house_id, kind, display_name, storage_key, mime,
                                          size_bytes, sha256, added_by, added_at)
SELECT c.id, c.house_id, 'nota', coalesce(nullif(btrim(c.display_name), ''), 'Nota fiscal'), c.storage_key,
       coalesce(c.mime, 'application/octet-stream'), coalesce(c.size_bytes, 1), coalesce(c.sha256, ''),
       c.bought_by, c.created_at
  FROM medication_purchase c
 WHERE c.storage_key IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM medication_purchase_document d WHERE d.purchase_id = c.id AND d.storage_key = c.storage_key);

-- Quem lança, corrige e lê a nota: os mesmos que já registravam (a 343 abre as notas da casa).
CREATE OR REPLACE FUNCTION app_lanca_nota_de_compra()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$ SELECT coalesce(coalesce(app_current_role()::text, '') IN
  ('enfermagem','equipe_tecnica','lider_diurno','coordenador','gestor_geral'), false) $$;
REVOKE ALL ON FUNCTION app_lanca_nota_de_compra() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_lanca_nota_de_compra() TO rede_app;

-- A mesma nota na casa, entre as que contam.
CREATE OR REPLACE FUNCTION app_nota_ja_lancada(p_house uuid, p_cnpj text, p_nota text, p_chave text, p_fora uuid)
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT c.id FROM medication_purchase c
   WHERE c.house_id = p_house AND c.withdrawn_at IS NULL AND c.id IS DISTINCT FROM p_fora
     AND ((p_chave IS NOT NULL AND c.access_key = p_chave)
       OR (p_cnpj IS NOT NULL AND app_numero_da_nota(p_nota) IS NOT NULL
           AND c.supplier_cnpj = p_cnpj AND app_numero_da_nota(c.invoice_ref) = app_numero_da_nota(p_nota)))
   ORDER BY c.created_at LIMIT 1
$$;
REVOKE ALL ON FUNCTION app_nota_ja_lancada(uuid, text, text, text, uuid) FROM PUBLIC;

-- A mesma nota noutra casa da instituição: só se existe, nada dela.
CREATE OR REPLACE FUNCTION app_nota_noutra_casa(p_house uuid, p_cnpj text, p_nota text, p_chave text, p_fora uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM medication_purchase c JOIN house h ON h.id = c.house_id
     WHERE h.institution_id = (SELECT institution_id FROM house WHERE id = p_house)
       AND c.house_id <> p_house AND c.withdrawn_at IS NULL AND c.id IS DISTINCT FROM p_fora
       AND ((p_chave IS NOT NULL AND c.access_key = p_chave)
         OR (p_cnpj IS NOT NULL AND app_numero_da_nota(p_nota) IS NOT NULL
             AND c.supplier_cnpj = p_cnpj AND app_numero_da_nota(c.invoice_ref) = app_numero_da_nota(p_nota))))
$$;
REVOKE ALL ON FUNCTION app_nota_noutra_casa(uuid, text, text, text, uuid) FROM PUBLIC;

-- A recusa da nota repetida, com o que a pessoa precisa para conferir.
CREATE OR REPLACE FUNCTION app_recusar_nota_repetida(p_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_ant record;
BEGIN
  IF p_id IS NULL THEN RETURN; END IF;
  SELECT c.created_at, app_user_display_name(c.bought_by) AS por INTO v_ant FROM medication_purchase c WHERE c.id = p_id;
  RAISE EXCEPTION 'nota_repetida: esta nota já foi lançada em % por %.',
    to_char(v_ant.created_at AT TIME ZONE app_fuso(), 'DD/MM/YYYY'), coalesce(v_ant.por, 'alguém da equipe')
    USING ERRCODE = 'unique_violation';
END $$;
REVOKE ALL ON FUNCTION app_recusar_nota_repetida(uuid) FROM PUBLIC;

-- O registro, com a chave e a confirmação da outra casa. O papel vai para os papéis da nota.
DROP FUNCTION IF EXISTS app_registrar_nota_de_compra(uuid,date,text,text,text,integer,text,text,text,text,text,text,integer,text,jsonb);
CREATE FUNCTION app_registrar_nota_de_compra(
  p_house uuid, p_em date, p_itens text, p_fornecedor text, p_cnpj text, p_total_cents integer,
  p_nota text, p_obs text, p_storage text, p_nome text, p_key text, p_mime text, p_size integer,
  p_sha text, p_itens_nf jsonb, p_chave text, p_mesmo_noutra_casa boolean)
RETURNS TABLE (compra_id uuid, total_dos_itens integer)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_id uuid; it jsonb; v_soma integer := 0; v_tem_valor boolean := false; v_texto text;
BEGIN
  IF NOT app_house_in_scope(p_house) THEN
    RAISE EXCEPTION 'casa_fora_de_escopo' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT app_lanca_nota_de_compra() THEN
    RAISE EXCEPTION 'sem_permissao_compra' USING ERRCODE = 'insufficient_privilege';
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
                                   bought_by, access_key)
  VALUES (p_house, p_em, v_texto, nullif(btrim(p_fornecedor), ''), p_cnpj,
          p_total_cents, nullif(btrim(p_nota), ''), nullif(btrim(p_obs), ''),
          nullif(btrim(coalesce(p_storage, '')), ''), p_nome, app_current_user(), p_chave)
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
REVOKE ALL ON FUNCTION app_registrar_nota_de_compra(uuid,date,text,text,text,integer,text,text,text,text,text,text,integer,text,jsonb,text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_registrar_nota_de_compra(uuid,date,text,text,text,integer,text,text,text,text,text,text,integer,text,jsonb,text,boolean) TO rede_app;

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
    IF v_campo NOT IN ('em','fornecedor','cnpj','nota','totalCentavos','observacao','chave') THEN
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
      WHEN 'chave' THEN to_jsonb(v_c.access_key) END;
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
    access_key = v_chave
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

-- RETIRAR a nota lançada por engano, e DEVOLVER se a retirada foi engano. Os dois com o motivo.
CREATE OR REPLACE FUNCTION app_retirar_nota_de_compra(p_id uuid, p_retirar boolean, p_motivo text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_c medication_purchase%ROWTYPE;
BEGIN
  SELECT * INTO v_c FROM medication_purchase WHERE id = p_id FOR UPDATE;
  IF v_c.id IS NULL OR NOT app_house_in_scope(v_c.house_id) OR NOT app_lanca_nota_de_compra() THEN
    RAISE EXCEPTION 'nota_inexistente' USING ERRCODE = 'no_data_found';
  END IF;
  IF length(btrim(coalesce(p_motivo, ''))) < 5 THEN
    RAISE EXCEPTION 'motivo_obrigatorio' USING ERRCODE = 'check_violation';
  END IF;
  IF p_retirar THEN
    IF v_c.withdrawn_at IS NOT NULL THEN RAISE EXCEPTION 'nada_mudou' USING ERRCODE = 'check_violation'; END IF;
    UPDATE medication_purchase SET withdrawn_at = now(), withdrawn_by = app_current_user(),
                                   withdraw_reason = btrim(p_motivo) WHERE id = p_id;
  ELSE
    IF v_c.withdrawn_at IS NULL THEN RAISE EXCEPTION 'nada_mudou' USING ERRCODE = 'check_violation'; END IF;
    -- Devolvida, ela volta a contar: não pode ser a mesma de outra que conta.
    PERFORM app_recusar_nota_repetida(app_nota_ja_lancada(v_c.house_id, v_c.supplier_cnpj, v_c.invoice_ref, v_c.access_key, p_id));
    UPDATE medication_purchase SET withdrawn_at = NULL, withdrawn_by = NULL, withdraw_reason = NULL WHERE id = p_id;
  END IF;
  INSERT INTO medication_purchase_change (purchase_id, house_id, changed_by, kind, reason, before_data, after_data)
  VALUES (p_id, v_c.house_id, app_current_user(), CASE WHEN p_retirar THEN 'retirada' ELSE 'devolvida' END,
          btrim(p_motivo),
          jsonb_build_object('retirada', v_c.withdrawn_at IS NOT NULL),
          jsonb_build_object('retirada', p_retirar));
END $$;
REVOKE ALL ON FUNCTION app_retirar_nota_de_compra(uuid, boolean, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_retirar_nota_de_compra(uuid, boolean, text) TO rede_app;

-- O PAPEL QUE CHEGA: a nota, o DANFE, o DACTE ou o comprovante.
CREATE OR REPLACE FUNCTION app_anexar_papel_da_nota(p_id uuid, p_tipo text, p_nome text, p_key text,
                                                    p_mime text, p_size integer, p_sha text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_house uuid; v_id uuid;
BEGIN
  SELECT house_id INTO v_house FROM medication_purchase WHERE id = p_id;
  IF v_house IS NULL OR NOT app_house_in_scope(v_house) OR NOT app_lanca_nota_de_compra() THEN
    RAISE EXCEPTION 'nota_inexistente' USING ERRCODE = 'no_data_found';
  END IF;
  IF p_tipo IS NULL OR p_tipo NOT IN ('nota','danfe','dacte','comprovante') THEN
    RAISE EXCEPTION 'tipo_de_papel' USING ERRCODE = 'invalid_parameter_value';
  END IF;
  INSERT INTO medication_purchase_document (purchase_id, house_id, kind, display_name, storage_key,
                                            mime, size_bytes, sha256, added_by)
  VALUES (p_id, v_house, p_tipo, coalesce(nullif(btrim(p_nome), ''),
          CASE p_tipo WHEN 'nota' THEN 'Nota fiscal' WHEN 'danfe' THEN 'DANFE' WHEN 'dacte' THEN 'DACTE'
                      ELSE 'Comprovante de pagamento' END),
          p_key, coalesce(p_mime, 'application/octet-stream'), p_size, p_sha, app_current_user())
  RETURNING id INTO v_id;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION app_anexar_papel_da_nota(uuid, text, text, text, text, integer, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_anexar_papel_da_nota(uuid, text, text, text, text, integer, text) TO rede_app;

-- TIRAR o papel posto por engano: sai da nota e da prestação, e o arquivo fica guardado.
CREATE OR REPLACE FUNCTION app_tirar_papel_da_nota(p_doc uuid, p_motivo text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_d record;
BEGIN
  SELECT id, purchase_id, house_id, kind, display_name, removed_at INTO v_d
    FROM medication_purchase_document WHERE id = p_doc FOR UPDATE;
  IF v_d.id IS NULL OR NOT app_house_in_scope(v_d.house_id) OR NOT app_lanca_nota_de_compra() THEN
    RAISE EXCEPTION 'nota_inexistente' USING ERRCODE = 'no_data_found';
  END IF;
  IF v_d.removed_at IS NOT NULL THEN RAISE EXCEPTION 'nada_mudou' USING ERRCODE = 'check_violation'; END IF;
  IF length(btrim(coalesce(p_motivo, ''))) < 5 THEN
    RAISE EXCEPTION 'motivo_obrigatorio' USING ERRCODE = 'check_violation';
  END IF;
  UPDATE medication_purchase_document SET removed_at = now(), removed_by = app_current_user(),
                                          remove_reason = btrim(p_motivo) WHERE id = p_doc;
  INSERT INTO medication_purchase_change (purchase_id, house_id, changed_by, kind, reason, before_data, after_data)
  VALUES (v_d.purchase_id, v_d.house_id, app_current_user(), 'papel_tirado', btrim(p_motivo),
          jsonb_build_object('papel', v_d.display_name, 'tipo', v_d.kind), '{}'::jsonb);
END $$;
REVOKE ALL ON FUNCTION app_tirar_papel_da_nota(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_tirar_papel_da_nota(uuid, text) TO rede_app;

-- ABRIR um papel, como a nota de antes: com a casa e o registro da abertura.
CREATE OR REPLACE FUNCTION app_abrir_papel_da_nota(p_doc uuid)
RETURNS TABLE (out_key text, out_mime text, out_name text, out_ref text)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_d medication_purchase_document%ROWTYPE;
BEGIN
  SELECT * INTO v_d FROM medication_purchase_document WHERE id = p_doc;
  IF v_d.id IS NULL OR NOT app_house_in_scope(v_d.house_id) OR NOT app_lanca_nota_de_compra() THEN
    RAISE EXCEPTION 'nota_inexistente' USING ERRCODE = 'no_data_found';
  END IF;
  INSERT INTO audit_event (house_id, actor_id, action, entity, entity_id, detail)
  VALUES (v_d.house_id, app_current_user(), 'medication.invoice_open', 'medication_purchase', v_d.purchase_id,
          jsonb_build_object('forma', 'arquivo', 'papel', v_d.kind));
  RETURN QUERY SELECT v_d.storage_key, v_d.mime, v_d.display_name, NULL::text;
END $$;
REVOKE ALL ON FUNCTION app_abrir_papel_da_nota(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_abrir_papel_da_nota(uuid) TO rede_app;

-- ABRIR A NOTA (a rota de antes): o primeiro papel que vale, ou a referência no Drive.
CREATE OR REPLACE FUNCTION app_abrir_nota_fiscal(p_id uuid)
RETURNS TABLE (out_key text, out_mime text, out_name text, out_ref text)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_c medication_purchase%ROWTYPE; v_d medication_purchase_document%ROWTYPE;
BEGIN
  SELECT * INTO v_c FROM medication_purchase WHERE id = p_id;
  IF v_c.id IS NULL OR NOT app_house_in_scope(v_c.house_id) OR NOT app_lanca_nota_de_compra() THEN
    RAISE EXCEPTION 'nota_inexistente' USING ERRCODE = 'no_data_found';
  END IF;
  SELECT * INTO v_d FROM medication_purchase_document d
   WHERE d.purchase_id = p_id AND d.removed_at IS NULL
   ORDER BY (d.kind IN ('nota','danfe')) DESC, d.added_at LIMIT 1;

  INSERT INTO audit_event (house_id, actor_id, action, entity, entity_id, detail)
  VALUES (v_c.house_id, app_current_user(), 'medication.invoice_open', 'medication_purchase', p_id,
          jsonb_build_object('forma', CASE WHEN v_d.id IS NOT NULL THEN 'arquivo' ELSE 'referencia' END));

  IF v_d.id IS NOT NULL THEN
    RETURN QUERY SELECT v_d.storage_key, v_d.mime, v_d.display_name, NULL::text;
  ELSE
    RETURN QUERY SELECT NULL::text, NULL::text, coalesce(v_c.display_name, 'Nota fiscal'), v_c.storage_ref;
  END IF;
END $$;

-- A LISTA, com a chave, os papéis, as mudanças e a retirada.
DROP FUNCTION IF EXISTS app_compras_de_medicamento(uuid, date, date);
CREATE FUNCTION app_compras_de_medicamento(p_house uuid, p_de date, p_ate date)
RETURNS TABLE (id uuid, em date, itens text, fornecedor text, total_cents integer, nota text,
               observacao text, tem_anexo boolean, nome_do_anexo text, comprado_por text, cnpj text,
               itens_nf jsonb, chave text, papeis jsonb, mudancas jsonb,
               retirada_em timestamptz, retirada_por text, motivo_da_retirada text, referencia text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT c.id, c.bought_on, c.items, c.supplier, c.total_cents,
         c.invoice_ref, c.note,
         (c.storage_ref IS NOT NULL
          OR EXISTS (SELECT 1 FROM medication_purchase_document d
                      WHERE d.purchase_id = c.id AND d.removed_at IS NULL AND d.kind IN ('nota','danfe'))),
         c.display_name,
         app_user_display_name(c.bought_by), c.supplier_cnpj,
         coalesce((SELECT jsonb_agg(jsonb_build_object(
                     'medicamento', i.medication, 'quantidade', i.quantity, 'unidade', i.unit,
                     'valorUnitarioCentavos', i.unit_cents, 'lote', i.lot, 'validade', i.expires_on)
                     ORDER BY i.added_at, i.medication)
                     FROM medication_purchase_item i WHERE i.purchase_id = c.id AND i.replaced_at IS NULL), '[]'::jsonb),
         c.access_key,
         coalesce((SELECT jsonb_agg(jsonb_build_object('id', d.id, 'tipo', d.kind, 'nome', d.display_name,
                     'mime', d.mime, 'em', d.added_at, 'por', app_user_display_name(d.added_by)) ORDER BY d.added_at)
                     FROM medication_purchase_document d WHERE d.purchase_id = c.id AND d.removed_at IS NULL), '[]'::jsonb),
         coalesce((SELECT jsonb_agg(jsonb_build_object('tipo', m.kind, 'em', m.changed_at,
                     'por', app_user_display_name(m.changed_by), 'motivo', m.reason,
                     'antes', m.before_data, 'depois', m.after_data) ORDER BY m.changed_at)
                     FROM medication_purchase_change m WHERE m.purchase_id = c.id), '[]'::jsonb),
         c.withdrawn_at, app_user_display_name(c.withdrawn_by), c.withdraw_reason, c.storage_ref
    FROM medication_purchase c
   WHERE c.house_id = p_house
     AND app_house_in_scope(p_house)
     AND app_lanca_nota_de_compra()
     AND c.bought_on BETWEEN p_de AND p_ate
   ORDER BY c.bought_on DESC, c.created_at DESC
$$;
REVOKE ALL ON FUNCTION app_compras_de_medicamento(uuid, date, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_compras_de_medicamento(uuid, date, date) TO rede_app;

-- AS SOMAS DA INSTITUIÇÃO não contam a nota retirada (trocado pelo catálogo, conferindo).
DO $$
DECLARE f text; v_def text; v_novo text; v_n integer;
BEGIN
  FOREACH f IN ARRAY ARRAY['app_metricas_das_casas', 'app_ranking_das_casas'] LOOP
    SELECT pg_get_functiondef(p.oid) INTO v_def FROM pg_proc p WHERE p.proname = f;
    v_n := (length(v_def) - length(replace(v_def, 'FROM medication_purchase c', '')))
           / length('FROM medication_purchase c');
    IF v_n <> 2 THEN RAISE EXCEPTION '1753: % tem % leituras da nota, esperava 2', f, v_n; END IF;
    v_novo := replace(v_def, 'WHERE c.house_id = h.id AND c.bought_on',
                             'WHERE c.house_id = h.id AND c.withdrawn_at IS NULL AND c.bought_on');
    IF v_novo = v_def OR (length(v_novo) - length(v_def)) <> 2 * length(' AND c.withdrawn_at IS NULL') THEN
      RAISE EXCEPTION '1753: o trecho da nota em % não foi trocado duas vezes', f;
    END IF;
    EXECUTE v_novo;
  END LOOP;
END $$;
