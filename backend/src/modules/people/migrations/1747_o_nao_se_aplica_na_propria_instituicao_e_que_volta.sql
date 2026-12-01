-- O "NÃO SE APLICA" NA PRÓPRIA INSTITUIÇÃO, LIDO POR QUEM CADASTRA, E QUE VOLTA A SE APLICAR
-- (fase 330, revisão do banco de 01/12 sobre a 1745).
--
-- A revisão provou na 1745:
--  * o Gestor Geral de OUTRA instituição lia e gravava o "não se aplica" da criança sem
--    acolhimento ativo (o ramo do gestor nos ajudantes de alcance não confere instituição):
--    a política e a função conferem a instituição da pessoa;
--  * o porquê era lido por todo cargo que alcança a criança, a cozinha inclusive, e no item
--    `familia` o texto tende a levar a situação da família: lê quem cadastra (técnica,
--    coordenação, gestão), que é quem vê o cartão;
--  * o porquê aceitava 50.000 letras: o banco segura em 1.000, como o servidor;
--  * não havia como desfazer um "não se aplica" marcado por engano: entra a linha que diz que
--    o item volta a se aplicar (`volta`), com o porquê e o autor. Nada se apaga; vale a última
--    linha de cada item.
ALTER TABLE cadastro_nao_se_aplica ADD COLUMN volta boolean NOT NULL DEFAULT false;
ALTER TABLE cadastro_nao_se_aplica ADD CONSTRAINT cnsa_motivo_ate_mil CHECK (length(reason) <= 1000);
COMMENT ON COLUMN cadastro_nao_se_aplica.volta IS
  'Verdadeiro quando a linha desfaz um "não se aplica" de antes: o item volta a ser pedido. Vale a última linha de cada item.';

DROP POLICY cnsa_select ON cadastro_nao_se_aplica;
CREATE POLICY cnsa_select ON cadastro_nao_se_aplica FOR SELECT
  USING (person_id = ANY (ARRAY(SELECT app_pessoas_no_alcance()))
         AND (SELECT p.institution_id FROM person p WHERE p.id = person_id) = app_minha_instituicao()
         AND coalesce(app_current_role()::text, '') IN ('equipe_tecnica', 'coordenador', 'gestor_geral'));

DROP FUNCTION app_cadastro_nao_se_aplica(uuid, text, text);
CREATE FUNCTION app_cadastro_nao_se_aplica(p_person uuid, p_item text, p_motivo text, p_volta boolean DEFAULT false)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_role text; v_casa uuid; v_id uuid;
BEGIN
  v_role := coalesce(app_current_role()::text, '');
  IF v_role NOT IN ('equipe_tecnica', 'coordenador', 'gestor_geral') OR NOT app_quem_chama_esta_ativo() THEN
    RAISE EXCEPTION 'nao_se_aplica_sem_permissao' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT coalesce(app_person_in_scope(p_person), false)
     OR (SELECT p.institution_id FROM person p WHERE p.id = p_person) IS DISTINCT FROM app_minha_instituicao() THEN
    RAISE EXCEPTION 'pessoa_fora_de_alcance' USING ERRCODE = 'P0002';
  END IF;
  IF p_item IS NULL OR p_item NOT IN ('rg', 'cns', 'familia', 'escola') THEN
    RAISE EXCEPTION 'nao_se_aplica_item' USING ERRCODE = '22023';
  END IF;
  IF length(btrim(coalesce(p_motivo, ''))) < 10 OR length(btrim(p_motivo)) > 1000 THEN
    RAISE EXCEPTION 'nao_se_aplica_sem_motivo' USING ERRCODE = '22023';
  END IF;
  SELECT s.house_id INTO v_casa FROM house_stay s WHERE s.person_id = p_person AND s.status = 'ativa';
  INSERT INTO cadastro_nao_se_aplica (person_id, house_id, item, reason, written_by, volta)
  VALUES (p_person, v_casa, p_item, btrim(p_motivo), app_current_user(), coalesce(p_volta, false))
  RETURNING id INTO v_id;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION app_cadastro_nao_se_aplica(uuid, text, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_cadastro_nao_se_aplica(uuid, text, text, boolean) TO rede_app;
