-- O LÍDER DA PORTARIA (fase 353, pedido e decisão do dono em 05/12).
--
-- O dono pediu acesso para o pessoal da portaria com um líder: *vamos fazer um para o líder
-- da portaria e ele depois cadastra os demais*. Decidido em 05/12 que o líder é da
-- instituição inteira e cadastra os porteiros das oito casas.
--
-- Como a Subgerência (1634), não é um cargo novo: é a conta de portaria com a marca
-- lider_da_portaria. Um cargo novo pediria entrar em toda função que pergunta pela portaria
-- (a portaria não alcança a casa, 1591, e vê só pelo portão), e uma cópia ficaria para trás.
-- O líder continua com o login mínimo da portaria; a marca só lhe dá a lista dos porteiros,
-- cadastrar porteiro numa casa da instituição, e desativar e reativar porteiro.
--
-- Quem marca e desmarca o líder é quem alcança todas as casas: o Gestor Geral e a
-- Subgerência. O líder não marca outro líder, não mexe em conta de líder nem na própria, e
-- só cria conta de portaria. Tudo vai à auditoria, e nada se apaga.

ALTER TABLE app_user ADD COLUMN lider_da_portaria boolean NOT NULL DEFAULT false;
ALTER TABLE app_user ADD CONSTRAINT app_user_lider_da_portaria_so_portaria
  CHECK (NOT lider_da_portaria OR role = 'portaria');
COMMENT ON COLUMN app_user.lider_da_portaria IS
  'A conta de portaria que cadastra os porteiros das casas da instituição (fase 353). Marcada pelo Gestor Geral ou pela Subgerência, por app_marcar_lider_da_portaria; a aplicação não escreve direto.';
-- A aplicação lê toda coluna da conta menos o hash (1687); a marca também.
GRANT SELECT (lider_da_portaria) ON app_user TO rede_app;

-- A marca cai sozinha quando a conta deixa de ser da portaria: a troca de cargo pela Equipe
-- não esbarra no CHECK, e a conta de outro cargo não leva o poder de cadastrar porteiro.
CREATE OR REPLACE FUNCTION app_lider_da_portaria_so_na_portaria() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public, pg_temp AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM 'portaria' THEN NEW.lider_da_portaria := false; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER trg_lider_da_portaria_so_na_portaria BEFORE UPDATE OF role ON app_user
  FOR EACH ROW EXECUTE FUNCTION app_lider_da_portaria_so_na_portaria();

CREATE OR REPLACE FUNCTION app_eu_sou_lider_da_portaria() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT coalesce((SELECT u.lider_da_portaria AND u.active AND u.role = 'portaria'
                     FROM app_user u WHERE u.id = app_current_user()), false)
$$;
REVOKE ALL ON FUNCTION app_eu_sou_lider_da_portaria() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_eu_sou_lider_da_portaria() TO rede_app;

-- Marcar e desmarcar o líder: o Gestor Geral e a Subgerência.
CREATE OR REPLACE FUNCTION app_marcar_lider_da_portaria(p_user uuid, p_lider boolean)
RETURNS TABLE (out_nome text, out_lider boolean)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_me uuid := app_current_user(); v_inst uuid; v_alvo app_user%ROWTYPE; v_casa uuid;
BEGIN
  IF v_me IS NULL OR NOT app_quem_chama_esta_ativo() OR NOT app_eu_alcanco_toda_a_instituicao() THEN
    RAISE EXCEPTION 'so_quem_alcanca_todas_marca_o_lider' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT institution_id INTO v_inst FROM app_user WHERE id = v_me;
  SELECT * INTO v_alvo FROM app_user WHERE id = p_user FOR UPDATE;
  IF v_alvo.id IS NULL OR v_alvo.institution_id IS DISTINCT FROM v_inst THEN
    RAISE EXCEPTION 'usuario_inexistente';
  END IF;
  IF v_alvo.role <> 'portaria' THEN RAISE EXCEPTION 'lider_so_da_portaria'; END IF;
  IF p_lider AND NOT v_alvo.active THEN RAISE EXCEPTION 'lider_desativado'; END IF;

  UPDATE app_user SET lider_da_portaria = coalesce(p_lider, false), updated_at = now() WHERE id = p_user;
  SELECT house_id INTO v_casa FROM user_house_assignment WHERE user_id = p_user AND valid_to IS NULL LIMIT 1;
  INSERT INTO audit_event (institution_id, house_id, actor_id, action, entity, entity_id, detail)
  VALUES (v_inst, v_casa, v_me, 'staff.lider_da_portaria', 'app_user', p_user,
          jsonb_build_object('lider', coalesce(p_lider, false)));
  RETURN QUERY SELECT v_alvo.full_name, coalesce(p_lider, false);
END $$;
REVOKE ALL ON FUNCTION app_marcar_lider_da_portaria(uuid, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_marcar_lider_da_portaria(uuid, boolean) TO rede_app;

-- A lista dos porteiros da instituição: para o líder, o Gestor Geral e a Subgerência.
CREATE OR REPLACE FUNCTION app_porteiros()
RETURNS TABLE (id uuid, full_name text, email text, house_id uuid, house_label text, active boolean,
               lider boolean, senha_inicial_pendente boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_inst uuid;
BEGIN
  IF NOT app_quem_chama_esta_ativo()
     OR NOT (app_eu_sou_lider_da_portaria() OR app_eu_alcanco_toda_a_instituicao()) THEN
    RAISE EXCEPTION 'so_o_lider_da_portaria' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT u.institution_id INTO v_inst FROM app_user u WHERE u.id = app_current_user();
  RETURN QUERY
    SELECT u.id, u.full_name, u.email, a.house_id, app_house_label(a.house_id), u.active,
           u.lider_da_portaria, u.must_change_password
      FROM app_user u
      LEFT JOIN user_house_assignment a ON a.user_id = u.id AND a.valid_to IS NULL
     WHERE u.role = 'portaria' AND u.institution_id = v_inst
     ORDER BY u.active DESC, app_house_label(a.house_id) NULLS LAST, u.full_name;
END $$;
REVOKE ALL ON FUNCTION app_porteiros() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_porteiros() TO rede_app;

-- O líder cadastra o porteiro numa casa da instituição. Só conta de portaria, nunca líder.
CREATE OR REPLACE FUNCTION app_porteiro_criar(p_email text, p_full_name text, p_house uuid, p_password_hash text)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_me uuid := app_current_user(); v_inst uuid; v_id uuid;
BEGIN
  IF v_me IS NULL OR NOT app_quem_chama_esta_ativo() OR NOT app_eu_sou_lider_da_portaria() THEN
    RAISE EXCEPTION 'so_o_lider_da_portaria' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT institution_id INTO v_inst FROM app_user WHERE id = v_me;
  IF coalesce(length(btrim(p_full_name)), 0) < 3 THEN RAISE EXCEPTION 'nome_insuficiente'; END IF;
  IF btrim(coalesce(p_email, '')) !~ '^[^@[:space:]]+@[^@[:space:]]+\.[a-z]{2,}$' THEN
    RAISE EXCEPTION 'email_invalido';
  END IF;
  IF p_house IS NULL OR NOT EXISTS (SELECT 1 FROM house h WHERE h.id = p_house AND h.institution_id = v_inst) THEN
    RAISE EXCEPTION 'fora_de_escopo';
  END IF;
  IF EXISTS (SELECT 1 FROM app_user WHERE email = lower(btrim(p_email))) THEN
    RAISE EXCEPTION 'email_em_uso';
  END IF;

  INSERT INTO app_user (institution_id, email, full_name, password_hash, role, must_change_password)
  VALUES (v_inst, lower(btrim(p_email)), btrim(p_full_name), p_password_hash, 'portaria', true)
  RETURNING id INTO v_id;
  INSERT INTO user_house_assignment (user_id, house_id, role, created_by)
  VALUES (v_id, p_house, 'portaria', v_me);
  INSERT INTO audit_event (institution_id, house_id, actor_id, action, entity, entity_id, detail)
  VALUES (v_inst, p_house, v_me, 'staff.create', 'app_user', v_id,
          jsonb_build_object('cargo', 'portaria', 'pelo_lider_da_portaria', true));
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION app_porteiro_criar(text, text, uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_porteiro_criar(text, text, uuid, text) TO rede_app;

-- O líder desativa e reativa porteiro. Não a própria conta, nem a de outro líder.
CREATE OR REPLACE FUNCTION app_porteiro_ativo(p_user uuid, p_active boolean, p_reason text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_me uuid := app_current_user(); v_inst uuid; v_alvo app_user%ROWTYPE; v_casa uuid;
BEGIN
  IF v_me IS NULL OR NOT app_quem_chama_esta_ativo() OR NOT app_eu_sou_lider_da_portaria() THEN
    RAISE EXCEPTION 'so_o_lider_da_portaria' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_user = v_me THEN RAISE EXCEPTION 'nao_desativa_a_si_mesmo'; END IF;
  SELECT institution_id INTO v_inst FROM app_user WHERE id = v_me;
  SELECT * INTO v_alvo FROM app_user WHERE id = p_user FOR UPDATE;
  IF v_alvo.id IS NULL OR v_alvo.institution_id IS DISTINCT FROM v_inst OR v_alvo.role <> 'portaria' THEN
    RAISE EXCEPTION 'usuario_inexistente';
  END IF;
  IF v_alvo.lider_da_portaria THEN RAISE EXCEPTION 'lider_e_do_gestor'; END IF;
  IF NOT p_active AND coalesce(length(btrim(p_reason)), 0) < 5 THEN RAISE EXCEPTION 'motivo_insuficiente'; END IF;

  UPDATE app_user
     SET active = p_active,
         deactivated_at = CASE WHEN p_active THEN NULL ELSE now() END,
         deactivated_by = CASE WHEN p_active THEN NULL ELSE v_me END,
         updated_at = now()
   WHERE id = p_user;
  IF NOT p_active THEN
    UPDATE user_session SET revoked_at = now(), revoked_reason = 'usuario_desativado'
     WHERE user_id = p_user AND revoked_at IS NULL;
  END IF;
  SELECT house_id INTO v_casa FROM user_house_assignment WHERE user_id = p_user AND valid_to IS NULL LIMIT 1;
  INSERT INTO audit_event (institution_id, house_id, actor_id, action, entity, entity_id, purpose)
  VALUES (v_inst, v_casa, v_me, CASE WHEN p_active THEN 'staff.reactivate' ELSE 'staff.deactivate' END,
          'app_user', p_user, nullif(btrim(coalesce(p_reason, '')), ''));
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION app_porteiro_ativo(uuid, boolean, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_porteiro_ativo(uuid, boolean, text) TO rede_app;

-- As casas em que o líder cadastra porteiro: as da instituição. A portaria não alcança casa
-- nenhuma pelas políticas (1591), e a lista vem só por aqui, com o código e o nome.
CREATE OR REPLACE FUNCTION app_casas_para_porteiro()
RETURNS TABLE (id uuid, rotulo text)
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF NOT app_quem_chama_esta_ativo()
     OR NOT (app_eu_sou_lider_da_portaria() OR app_eu_alcanco_toda_a_instituicao()) THEN
    RAISE EXCEPTION 'so_o_lider_da_portaria' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN QUERY
    SELECT h.id, app_house_label(h.id) FROM house h
     WHERE h.institution_id = (SELECT u.institution_id FROM app_user u WHERE u.id = app_current_user())
     ORDER BY h.code;
END $$;
REVOKE ALL ON FUNCTION app_casas_para_porteiro() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_casas_para_porteiro() TO rede_app;
