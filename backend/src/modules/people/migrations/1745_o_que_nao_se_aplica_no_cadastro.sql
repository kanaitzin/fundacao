-- O QUE NÃO SE APLICA NO CADASTRO (fase 330, revisão de cuidado de 01/12, correção pedida
-- pelo dono em 01/12).
--
-- O cartão *Para completar o cadastro* nunca fechava para o RG de um bebê, nem para a
-- família da criança que não tem família cadastrável: virava papel de parede, e aviso que
-- não some ensina a ignorar aviso. Quem cadastra (técnica, coordenação, gestão) diz que o
-- item não se aplica, com o porquê; o registro fica com o nome e a data, e não se apaga.
-- Se o dado chegar depois, o item some do cartão porque o dado existe.
CREATE TABLE cadastro_nao_se_aplica (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  person_id   uuid NOT NULL REFERENCES person(id),
  house_id    uuid REFERENCES house(id),
  item        text NOT NULL CHECK (item IN ('rg', 'cns', 'familia', 'escola')),
  reason      text NOT NULL CHECK (length(btrim(reason)) >= 10),
  written_by  uuid NOT NULL REFERENCES app_user(id),
  written_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_cnsa_person ON cadastro_nao_se_aplica (person_id);
CREATE INDEX idx_cnsa_house ON cadastro_nao_se_aplica (house_id);
CREATE INDEX idx_cnsa_written_by ON cadastro_nao_se_aplica (written_by);

COMMENT ON TABLE cadastro_nao_se_aplica IS
  'O item do cartão Para completar o cadastro que não se aplica à criança (fase 330), com o porquê, quem disse e quando. Lido pelo perfil; gravado por app_cadastro_nao_se_aplica; nada se apaga.';

ALTER TABLE cadastro_nao_se_aplica ENABLE ROW LEVEL SECURITY;
CREATE POLICY cnsa_select ON cadastro_nao_se_aplica FOR SELECT
  USING (person_id = ANY (ARRAY(SELECT app_pessoas_no_alcance())));
GRANT SELECT ON cadastro_nao_se_aplica TO rede_app;

CREATE OR REPLACE FUNCTION app_cadastro_nao_se_aplica(p_person uuid, p_item text, p_motivo text)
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
  IF NOT coalesce(app_person_in_scope(p_person), false) THEN
    RAISE EXCEPTION 'pessoa_fora_de_alcance' USING ERRCODE = 'P0002';
  END IF;
  IF p_item IS NULL OR p_item NOT IN ('rg', 'cns', 'familia', 'escola') THEN
    RAISE EXCEPTION 'nao_se_aplica_item' USING ERRCODE = '22023';
  END IF;
  IF length(btrim(coalesce(p_motivo, ''))) < 10 THEN
    RAISE EXCEPTION 'nao_se_aplica_sem_motivo' USING ERRCODE = '22023';
  END IF;
  SELECT s.house_id INTO v_casa FROM house_stay s WHERE s.person_id = p_person AND s.status = 'ativa';
  INSERT INTO cadastro_nao_se_aplica (person_id, house_id, item, reason, written_by)
  VALUES (p_person, v_casa, p_item, btrim(p_motivo), app_current_user())
  RETURNING id INTO v_id;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION app_cadastro_nao_se_aplica(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_cadastro_nao_se_aplica(uuid, text, text) TO rede_app;
