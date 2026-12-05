-- OS ENCONTROS E AS VISITAS, NA FAMÍLIA DA CRIANÇA (fase 352, pedido do dono em 05/12).
--
-- A portaria registra quem entrou e saiu pelo portão (fase 160), e isso não conta o que
-- aconteceu: o encontro da técnica com a mãe, a visita da criança à casa da avó, a vinda
-- do Conselho Tutelar, a audiência no Fórum. O dono pediu, em 05/12, que a aba Família do
-- perfil registre os encontros e as visitas familiares e as visitas institucionais, e que a
-- visita institucional diga se o órgão veio à casa ou se a criança foi ao órgão.
--
-- Três tipos: encontro_familiar, visita_familiar e visita_institucional. O local diz onde
-- foi: na casa ou fora dela. A visita institucional diz também o órgão.
--
-- Quem escreve é quem acompanhou: a equipe técnica, a coordenação, a gestão, os líderes e
-- os educadores. Quem lê é quem cuida da criança, mais a Enfermagem. A portaria e a cozinha
-- não leem: o relato de um encontro com a família não é assunto do portão. Escreve-se uma
-- vez e não se apaga (§5.1); um engano se corrige com outro registro.

CREATE TABLE encontro_ou_visita (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  person_id   uuid NOT NULL REFERENCES person(id),
  house_id    uuid REFERENCES house(id),
  tipo        text NOT NULL CHECK (tipo IN ('encontro_familiar', 'visita_familiar', 'visita_institucional')),
  local       text NOT NULL CHECK (local IN ('na_casa', 'fora')),
  orgao       text CHECK (orgao IS NULL OR length(btrim(orgao)) BETWEEN 2 AND 200),
  quem        text NOT NULL CHECK (length(btrim(quem)) BETWEEN 2 AND 300),
  ocorreu_em  date NOT NULL,
  relato      text NOT NULL CHECK (length(btrim(relato)) BETWEEN 10 AND 4000),
  written_by  uuid NOT NULL REFERENCES app_user(id),
  written_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT encontro_ou_visita_orgao CHECK ((tipo = 'visita_institucional') = (orgao IS NOT NULL))
);
CREATE INDEX idx_eov_person ON encontro_ou_visita (person_id, ocorreu_em DESC);
CREATE INDEX idx_eov_house ON encontro_ou_visita (house_id);
CREATE INDEX idx_eov_written_by ON encontro_ou_visita (written_by);

COMMENT ON TABLE encontro_ou_visita IS
  'Os encontros e as visitas familiares e as visitas institucionais de uma criança (fase 352), '
  'com onde foi, quem esteve, o órgão (na institucional) e o relato. Gravado por app_registrar_encontro_ou_visita; nada se apaga.';

ALTER TABLE encontro_ou_visita ENABLE ROW LEVEL SECURITY;
CREATE POLICY eov_select ON encontro_ou_visita FOR SELECT
  USING (coalesce(app_current_role()::text, '') IN
           ('equipe_tecnica', 'coordenador', 'gestor_geral', 'lider_diurno', 'lider_noturno_geral', 'educador', 'enfermagem')
         AND person_id = ANY (ARRAY(SELECT app_pessoas_no_alcance())));
GRANT SELECT ON encontro_ou_visita TO rede_app;
REVOKE INSERT, UPDATE, DELETE ON encontro_ou_visita FROM rede_app;

CREATE OR REPLACE FUNCTION app_registrar_encontro_ou_visita(
  p_person uuid, p_tipo text, p_local text, p_orgao text, p_quem text, p_dia date, p_relato text)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_role text; v_casa uuid; v_id uuid; v_orgao text;
BEGIN
  v_role := coalesce(app_current_role()::text, '');
  IF coalesce(v_role, '') NOT IN ('equipe_tecnica', 'coordenador', 'gestor_geral', 'lider_diurno', 'lider_noturno_geral', 'educador')
     OR NOT app_quem_chama_esta_ativo() THEN
    RAISE EXCEPTION 'encontro_sem_permissao' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT coalesce(app_person_in_scope(p_person), false) THEN
    RAISE EXCEPTION 'pessoa_fora_de_alcance' USING ERRCODE = 'P0002';
  END IF;
  IF p_tipo IS NULL OR p_tipo NOT IN ('encontro_familiar', 'visita_familiar', 'visita_institucional') THEN
    RAISE EXCEPTION 'encontro_tipo' USING ERRCODE = '22023';
  END IF;
  IF p_local IS NULL OR p_local NOT IN ('na_casa', 'fora') THEN
    RAISE EXCEPTION 'encontro_local' USING ERRCODE = '22023';
  END IF;
  v_orgao := nullif(btrim(coalesce(p_orgao, '')), '');
  IF p_tipo = 'visita_institucional' AND (v_orgao IS NULL OR length(v_orgao) < 2) THEN
    RAISE EXCEPTION 'encontro_sem_orgao' USING ERRCODE = '22023';
  END IF;
  IF p_tipo <> 'visita_institucional' THEN v_orgao := NULL; END IF;
  IF length(btrim(coalesce(p_quem, ''))) < 2 THEN
    RAISE EXCEPTION 'encontro_sem_quem' USING ERRCODE = '22023';
  END IF;
  IF length(btrim(coalesce(p_relato, ''))) < 10 THEN
    RAISE EXCEPTION 'encontro_sem_relato' USING ERRCODE = '22023';
  END IF;
  IF p_dia IS NULL OR p_dia > app_hoje() THEN
    RAISE EXCEPTION 'encontro_no_futuro' USING ERRCODE = '22023';
  END IF;
  SELECT s.house_id INTO v_casa FROM house_stay s WHERE s.person_id = p_person AND s.status = 'ativa';
  INSERT INTO encontro_ou_visita (person_id, house_id, tipo, local, orgao, quem, ocorreu_em, relato, written_by)
  VALUES (p_person, v_casa, p_tipo, p_local, v_orgao, btrim(p_quem), p_dia, btrim(p_relato), app_current_user())
  RETURNING id INTO v_id;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION app_registrar_encontro_ou_visita(uuid, text, text, text, text, date, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_registrar_encontro_ou_visita(uuid, text, text, text, text, date, text) TO rede_app;
