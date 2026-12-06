-- ============================================================
-- A FOLHA DA NOITE (fase 357, decidido pelo dono em 06/12)
-- ============================================================
-- Às 3h, o educador sozinho precisa do telefone do Conselho Tutelar de plantão, do
-- SAMU, do sobreaviso da técnica e da coordenação, e do que fazer se faltar luz ou água.
-- Nada disso existia no sistema. Cada casa tem a sua folha:
--
--  * quem escreve é a equipe técnica e a coordenação da casa, e a Subgerência
--    (coordenação com todas as casas); o que entra é escrito por elas, sem lista fixa:
--    os telefones (nome, número, observação) e as orientações (título e texto);
--  * toda a equipe que alcança a casa lê, no Dia da Casa, e imprime para a parede;
--  * cada gravação é uma versão nova, com quem escreveu e quando; vale a mais nova,
--    e nada se apaga.
-- ============================================================

CREATE TABLE IF NOT EXISTS house_night_sheet (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  house_id     uuid NOT NULL REFERENCES house(id),
  phones       jsonb NOT NULL CHECK (jsonb_typeof(phones) = 'array' AND jsonb_array_length(phones) <= 40),
  guidance     jsonb NOT NULL CHECK (jsonb_typeof(guidance) = 'array' AND jsonb_array_length(guidance) <= 20),
  written_by   uuid NOT NULL REFERENCES app_user(id),
  written_at   timestamptz NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT house_night_sheet_tamanho CHECK (octet_length(phones::text) + octet_length(guidance::text) <= 200000)
);
COMMENT ON TABLE house_night_sheet IS
  'A folha da noite de cada casa (fase 357): telefones e orientações escritos pela técnica, pela coordenação e pela Subgerência; cada gravação é uma versão, vale a mais nova, nada se apaga.';
CREATE INDEX IF NOT EXISTS ix_house_night_sheet_casa ON house_night_sheet (house_id, written_at DESC);
CREATE INDEX IF NOT EXISTS ix_house_night_sheet_autor ON house_night_sheet (written_by);

-- A aplicação lê e escreve só pelas funções abaixo.
ALTER TABLE house_night_sheet ENABLE ROW LEVEL SECURITY;

-- Nada se apaga nem se reescreve, nem por uma função futura: cada versão fica como nasceu.
CREATE OR REPLACE FUNCTION app_folha_da_noite_nao_muda() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'folha_da_noite_nao_muda' USING ERRCODE = 'insufficient_privilege';
END $$;
DROP TRIGGER IF EXISTS trg_folha_da_noite_nao_muda ON house_night_sheet;
CREATE TRIGGER trg_folha_da_noite_nao_muda BEFORE UPDATE OR DELETE ON house_night_sheet
  FOR EACH ROW EXECUTE FUNCTION app_folha_da_noite_nao_muda();
REVOKE ALL ON house_night_sheet FROM PUBLIC;
REVOKE ALL ON house_night_sheet FROM rede_app;

-- Quem escreve: a equipe técnica e a coordenação (a Subgerência incluída), ativas, na casa.
CREATE OR REPLACE FUNCTION app_escreve_a_folha_da_noite(p_house uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT coalesce(app_quem_chama_esta_ativo()
     AND coalesce(app_current_role()::text, '') IN ('equipe_tecnica', 'coordenador')
     AND coalesce(app_house_in_scope(p_house), false), false)
$$;
REVOKE ALL ON FUNCTION app_escreve_a_folha_da_noite(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_escreve_a_folha_da_noite(uuid) TO rede_app;

-- A folha que vale, com quem escreveu, e quantas versões a casa já teve.
DROP FUNCTION IF EXISTS app_folha_da_noite(uuid);
CREATE OR REPLACE FUNCTION app_folha_da_noite(p_house uuid)
RETURNS TABLE (versao uuid, telefones jsonb, orientacoes jsonb, por text, em timestamptz, versoes integer, pode_escrever boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF NOT app_quem_chama_esta_ativo() OR NOT coalesce(app_house_in_scope(p_house), false) THEN
    RAISE EXCEPTION 'fora_de_escopo' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN QUERY
    SELECT f.id, f.phones, f.guidance, app_user_display_name(f.written_by), f.written_at,
           (SELECT count(*)::integer FROM house_night_sheet x WHERE x.house_id = p_house),
           app_escreve_a_folha_da_noite(p_house)
      FROM (SELECT 1) um
      LEFT JOIN LATERAL (
        SELECT * FROM house_night_sheet s WHERE s.house_id = p_house
         ORDER BY s.written_at DESC, s.id DESC LIMIT 1) f ON true;
END $$;

-- p_base: a versão que a pessoa abriu (NULL quando a casa não tinha folha). Se outra pessoa
-- gravou depois disso, a gravação é recusada, em vez de apagar a dela sem aviso.
DROP FUNCTION IF EXISTS app_gravar_folha_da_noite(uuid, jsonb, jsonb);
CREATE OR REPLACE FUNCTION app_gravar_folha_da_noite(p_house uuid, p_base uuid, p_telefones jsonb, p_orientacoes jsonb)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_id uuid; v_atual uuid; e jsonb;
BEGIN
  IF NOT coalesce(app_house_in_scope(p_house), false) THEN
    RAISE EXCEPTION 'fora_de_escopo' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT app_escreve_a_folha_da_noite(p_house) THEN
    RAISE EXCEPTION 'sem_permissao_folha_da_noite' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF jsonb_typeof(p_telefones) IS DISTINCT FROM 'array' OR jsonb_typeof(p_orientacoes) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'folha_invalida';
  END IF;
  IF jsonb_array_length(p_telefones) > 40 OR jsonb_array_length(p_orientacoes) > 20 THEN
    RAISE EXCEPTION 'folha_longa';
  END IF;
  IF octet_length(p_telefones::text) + octet_length(p_orientacoes::text) > 200000 THEN
    RAISE EXCEPTION 'folha_longa';
  END IF;
  IF jsonb_array_length(p_telefones) + jsonb_array_length(p_orientacoes) = 0 THEN
    RAISE EXCEPTION 'folha_vazia';
  END IF;
  FOR e IN SELECT * FROM jsonb_array_elements(p_telefones) LOOP
    IF jsonb_typeof(e) <> 'object'
       OR jsonb_typeof(e->'nome') IS DISTINCT FROM 'string'
       OR jsonb_typeof(e->'numero') IS DISTINCT FROM 'string'
       OR (e ? 'nota' AND jsonb_typeof(e->'nota') <> 'string')
       OR length(btrim(coalesce(e->>'nome', ''))) NOT BETWEEN 2 AND 80
       OR length(btrim(coalesce(e->>'numero', ''))) NOT BETWEEN 3 AND 40
       OR length(coalesce(e->>'nota', '')) > 200
       OR (SELECT count(*) FROM jsonb_object_keys(e) k WHERE k NOT IN ('nome', 'numero', 'nota')) > 0 THEN
      RAISE EXCEPTION 'telefone_invalido';
    END IF;
  END LOOP;
  FOR e IN SELECT * FROM jsonb_array_elements(p_orientacoes) LOOP
    IF jsonb_typeof(e) <> 'object'
       OR jsonb_typeof(e->'titulo') IS DISTINCT FROM 'string'
       OR jsonb_typeof(e->'texto') IS DISTINCT FROM 'string'
       OR length(btrim(coalesce(e->>'titulo', ''))) NOT BETWEEN 2 AND 80
       OR length(btrim(coalesce(e->>'texto', ''))) NOT BETWEEN 2 AND 1500
       OR (SELECT count(*) FROM jsonb_object_keys(e) k WHERE k NOT IN ('titulo', 'texto')) > 0 THEN
      RAISE EXCEPTION 'orientacao_invalida';
    END IF;
  END LOOP;
  -- Uma gravação por casa de cada vez; a que vale é sempre a que gravou por último.
  PERFORM pg_advisory_xact_lock(hashtext('folha-da-noite:' || p_house::text));
  SELECT s.id INTO v_atual FROM house_night_sheet s WHERE s.house_id = p_house
   ORDER BY s.written_at DESC, s.id DESC LIMIT 1;
  IF v_atual IS DISTINCT FROM p_base THEN
    RAISE EXCEPTION 'folha_mudou';
  END IF;
  INSERT INTO house_night_sheet (house_id, phones, guidance, written_by)
  VALUES (p_house, p_telefones, p_orientacoes, app_current_user())
  RETURNING id INTO v_id;
  INSERT INTO audit_event (actor_id, house_id, action, entity, entity_id, detail)
  VALUES (app_current_user(), p_house, 'house.folha_da_noite', 'house_night_sheet', v_id,
          jsonb_build_object('telefones', jsonb_array_length(p_telefones),
                             'orientacoes', jsonb_array_length(p_orientacoes)));
  RETURN v_id;
END $$;

REVOKE ALL ON FUNCTION app_folha_da_noite_nao_muda() FROM PUBLIC;
REVOKE ALL ON FUNCTION app_folha_da_noite(uuid), app_gravar_folha_da_noite(uuid, uuid, jsonb, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_folha_da_noite(uuid), app_gravar_folha_da_noite(uuid, uuid, jsonb, jsonb) TO rede_app;
