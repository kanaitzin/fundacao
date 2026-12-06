-- ============================================================
-- QUEM NÃO ENTRA (fase 356, decidido pelo dono em 06/12)
-- ============================================================
-- A portaria é uma só para as oito casas (fase 354), e o porteiro não conhece a
-- família de cada casa. Até aqui ele só sabia quem PODE entrar. Agora a equipe
-- técnica e a coordenação marcam, no contato da criança, que a pessoa NÃO PODE
-- ENTRAR, com o motivo e, se houver, até quando.
--
--  * A portaria vê, por casa, só o nome, a foto e até quando. Nem a criança nem o
--    motivo: numa guarita, "proibido de ver a criança" já conta uma história
--    (PARA-A-REUNIAO, a folha da portaria). Por isso também não vai ao papel.
--  * A equipe da casa vê no contato que a pessoa não pode entrar; o motivo, só a
--    técnica, a coordenação e a gestão.
--  * Ninguém entra nem aguarda por um contato impedido, por caminho nenhum: o
--    gatilho na `visit` e na `visit_wait` recusa, inclusive a exceção que a casa abre.
--  * Nada se apaga: encerrar o impedimento pede o motivo e guarda quem encerrou.
-- ============================================================

CREATE TABLE IF NOT EXISTS contact_bar (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_id  uuid NOT NULL REFERENCES person_contact(id),
  person_id   uuid NOT NULL REFERENCES person(id),
  house_id    uuid NOT NULL REFERENCES house(id),
  valid_to    date,
  reason      text NOT NULL CHECK (length(btrim(reason)) BETWEEN 10 AND 500),
  created_by  uuid NOT NULL REFERENCES app_user(id),
  created_at  timestamptz NOT NULL DEFAULT clock_timestamp(),
  ended_at    timestamptz,
  ended_by    uuid REFERENCES app_user(id),
  end_reason  text CHECK (end_reason IS NULL OR length(btrim(end_reason)) BETWEEN 10 AND 500),
  CONSTRAINT contact_bar_fim CHECK (
    (ended_at IS NULL AND ended_by IS NULL AND end_reason IS NULL)
    OR (ended_at IS NOT NULL AND ended_by IS NOT NULL AND end_reason IS NOT NULL))
);
COMMENT ON TABLE contact_bar IS
  'Quem não pode entrar na casa (fase 356): um impedimento por contato de cada vez; só cresce, e o fim guarda quem encerrou e o motivo.';
CREATE UNIQUE INDEX IF NOT EXISTS uq_contact_bar_aberto ON contact_bar (contact_id) WHERE ended_at IS NULL;
CREATE INDEX IF NOT EXISTS ix_contact_bar_contato ON contact_bar (contact_id);
CREATE INDEX IF NOT EXISTS ix_contact_bar_pessoa ON contact_bar (person_id);
CREATE INDEX IF NOT EXISTS ix_contact_bar_casa ON contact_bar (house_id);
CREATE INDEX IF NOT EXISTS ix_contact_bar_created_by ON contact_bar (created_by);
CREATE INDEX IF NOT EXISTS ix_contact_bar_ended_by ON contact_bar (ended_by);

-- A aplicação não toca a tabela: lê e escreve só pelas funções abaixo.
ALTER TABLE contact_bar ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON contact_bar FROM PUBLIC;
REVOKE ALL ON contact_bar FROM rede_app;

-- O impedimento que vale hoje: o do próprio contato, e o da MESMA PESSOA cadastrada como
-- contato de outra criança da mesma casa (o irmão), reconhecida pelo CPF. Sem isso, o pai
-- impedido para um filho entrava pelo cadastro do outro (revisão do banco da 356).
-- Responde só sim ou não; a aplicação o usa na folha em papel da guarita.
CREATE OR REPLACE FUNCTION app_contato_impedido(p_contact uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT coalesce(EXISTS (
    SELECT 1 FROM contact_bar b
     WHERE b.ended_at IS NULL AND (b.valid_to IS NULL OR b.valid_to >= app_hoje())
       AND (b.contact_id = p_contact
            OR EXISTS (
              SELECT 1 FROM person_contact eu
                JOIN person_contact ele ON ele.id = b.contact_id
                JOIN house_stay se ON se.person_id = eu.person_id AND se.status = 'ativa'
                JOIN house_stay sb ON sb.person_id = ele.person_id AND sb.status = 'ativa'
                                  AND sb.house_id = se.house_id
               WHERE eu.id = p_contact AND nullif(eu.cpf, '') IS NOT NULL AND eu.cpf = ele.cpf))), false)
$$;
REVOKE ALL ON FUNCTION app_contato_impedido(uuid) FROM PUBLIC;

-- Quem marca e encerra: a equipe técnica e a coordenação (a Subgerência incluída),
-- ativas, com a criança no alcance.
CREATE OR REPLACE FUNCTION app_marca_quem_nao_entra(p_person uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT coalesce(app_quem_chama_esta_ativo()
     AND coalesce(app_current_role()::text, '') IN ('equipe_tecnica', 'coordenador')
     AND coalesce(app_person_in_scope(p_person), false), false)
$$;
REVOKE ALL ON FUNCTION app_marca_quem_nao_entra(uuid) FROM PUBLIC;

CREATE OR REPLACE FUNCTION app_impedir_contato(p_contact uuid, p_ate date, p_motivo text)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE c person_contact%ROWTYPE; v_casa uuid; v_id uuid;
BEGIN
  SELECT * INTO c FROM person_contact WHERE id = p_contact FOR UPDATE;
  IF c.id IS NULL OR NOT coalesce(app_person_in_scope(c.person_id), false) THEN
    RAISE EXCEPTION 'contato_inexistente' USING ERRCODE = 'no_data_found';
  END IF;
  IF NOT app_marca_quem_nao_entra(c.person_id) THEN
    RAISE EXCEPTION 'impedimento_da_casa' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT s.house_id INTO v_casa FROM house_stay s WHERE s.person_id = c.person_id AND s.status = 'ativa';
  IF v_casa IS NULL THEN RAISE EXCEPTION 'crianca_sem_casa'; END IF;
  IF length(btrim(coalesce(p_motivo, ''))) < 10 THEN RAISE EXCEPTION 'motivo_obrigatorio'; END IF;
  IF length(btrim(p_motivo)) > 500 THEN RAISE EXCEPTION 'texto_longo'; END IF;
  IF p_ate IS NOT NULL AND p_ate < app_hoje() THEN RAISE EXCEPTION 'data_passada'; END IF;
  IF EXISTS (SELECT 1 FROM contact_bar b WHERE b.contact_id = p_contact AND b.ended_at IS NULL
                AND (b.valid_to IS NULL OR b.valid_to >= app_hoje())) THEN
    RAISE EXCEPTION 'ja_impedido';
  END IF;
  -- O impedimento vencido e não encerrado fecha antes de o novo abrir (o índice é um por contato).
  -- Quem aparece como quem encerrou é quem marcou o novo, e o texto diz isso.
  UPDATE contact_bar SET ended_at = clock_timestamp(), ended_by = app_current_user(),
         end_reason = 'Já tinha vencido; fechado quando um novo impedimento foi marcado.'
   WHERE contact_id = p_contact AND ended_at IS NULL;
  -- Quem estava aguardando a casa vai embora: a espera não pode mais virar entrada.
  UPDATE visit_wait SET outcome = 'foi_embora', outcome_at = clock_timestamp(),
         outcome_by = app_current_user(), outcome_note = 'Encerrada: a pessoa não pode entrar nesta casa.'
   WHERE contact_id = p_contact AND outcome IS NULL;
  INSERT INTO contact_bar (contact_id, person_id, house_id, valid_to, reason, created_by)
  VALUES (p_contact, c.person_id, v_casa, p_ate, btrim(p_motivo), app_current_user())
  RETURNING id INTO v_id;
  -- A auditoria leva a casa e o contato, nunca o motivo.
  INSERT INTO audit_event (actor_id, house_id, action, entity, entity_id, detail)
  VALUES (app_current_user(), v_casa, 'visita.impedimento', 'person_contact', p_contact,
          jsonb_build_object('ate', p_ate));
  RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION app_encerrar_impedimento(p_contact uuid, p_motivo text)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE c person_contact%ROWTYPE; b contact_bar%ROWTYPE;
BEGIN
  SELECT * INTO c FROM person_contact WHERE id = p_contact FOR UPDATE;
  IF c.id IS NULL OR NOT coalesce(app_person_in_scope(c.person_id), false) THEN
    RAISE EXCEPTION 'contato_inexistente' USING ERRCODE = 'no_data_found';
  END IF;
  IF NOT app_marca_quem_nao_entra(c.person_id) THEN
    RAISE EXCEPTION 'impedimento_da_casa' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT * INTO b FROM contact_bar WHERE contact_id = p_contact AND ended_at IS NULL FOR UPDATE;
  IF b.id IS NULL THEN RAISE EXCEPTION 'sem_impedimento'; END IF;
  IF length(btrim(coalesce(p_motivo, ''))) < 10 THEN RAISE EXCEPTION 'motivo_obrigatorio'; END IF;
  IF length(btrim(p_motivo)) > 500 THEN RAISE EXCEPTION 'texto_longo'; END IF;
  UPDATE contact_bar SET ended_at = clock_timestamp(), ended_by = app_current_user(), end_reason = btrim(p_motivo)
   WHERE id = b.id;
  INSERT INTO audit_event (actor_id, house_id, action, entity, entity_id, detail)
  VALUES (app_current_user(), b.house_id, 'visita.impedimento_fim', 'person_contact', p_contact, '{}'::jsonb);
END $$;

-- No perfil: os impedimentos que valem, dos contatos de uma criança. O motivo só
-- para a técnica, a coordenação e a gestão; os outros cargos leem que existe.
CREATE OR REPLACE FUNCTION app_impedimentos_da_crianca(p_person uuid)
RETURNS TABLE (contact_id uuid, ate date, desde timestamptz, por text, motivo text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_motivo boolean := coalesce(app_current_role()::text, '') IN ('equipe_tecnica', 'coordenador', 'gestor_geral');
BEGIN
  IF NOT app_quem_chama_esta_ativo() OR NOT coalesce(app_person_in_scope(p_person), false) THEN
    RETURN;
  END IF;
  RETURN QUERY
    SELECT b.contact_id, b.valid_to, b.created_at, app_user_display_name(b.created_by),
           CASE WHEN v_motivo THEN b.reason END
      FROM contact_bar b
     WHERE b.person_id = p_person AND b.ended_at IS NULL
       AND (b.valid_to IS NULL OR b.valid_to >= app_hoje());
END $$;

-- No portão: quem não entra numa casa, só com o nome, a foto e até quando.
CREATE OR REPLACE FUNCTION app_quem_nao_entra(p_house uuid)
RETURNS TABLE (contact_id uuid, nome text, nome_social text, tem_foto boolean, ate date)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF NOT coalesce(app_registra_visita(p_house), false) THEN
    RAISE EXCEPTION 'fora_de_escopo' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN QUERY
    SELECT DISTINCT ON (c.id) c.id, c.name, nullif(c.social_name, ''), c.photo_key IS NOT NULL, b.valid_to
      FROM contact_bar b
      JOIN person_contact c ON c.id = b.contact_id
      JOIN house_stay s ON s.person_id = c.person_id AND s.house_id = p_house AND s.status = 'ativa'
     WHERE b.ended_at IS NULL AND (b.valid_to IS NULL OR b.valid_to >= app_hoje())
     ORDER BY c.id;
END $$;

-- Ninguém entra nem aguarda por um contato impedido, por caminho nenhum.
CREATE OR REPLACE FUNCTION app_trava_quem_nao_entra() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF app_contato_impedido(NEW.contact_id) THEN
    RAISE EXCEPTION 'nao_pode_entrar' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_visit_quem_nao_entra ON visit;
CREATE TRIGGER trg_visit_quem_nao_entra BEFORE INSERT ON visit
  FOR EACH ROW EXECUTE FUNCTION app_trava_quem_nao_entra();
DROP TRIGGER IF EXISTS trg_visit_wait_quem_nao_entra ON visit_wait;
CREATE TRIGGER trg_visit_wait_quem_nao_entra BEFORE INSERT ON visit_wait
  FOR EACH ROW EXECUTE FUNCTION app_trava_quem_nao_entra();

-- O visitante impedido sai da lista de quem pode entrar.
CREATE OR REPLACE FUNCTION app_portaria_da_casa(p_house uuid)
RETURNS TABLE (contact_id uuid, visitante text, nome_social text, vinculo text, vinculo_outro text,
               cpf text, rg text, tem_foto boolean, acolhido text, person_id uuid,
               dias smallint[], de time, ate time, valido_de date, valido_ate date,
               observacao text, fora_do_combinado text,
               visita_aberta uuid, entrou_em timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF NOT app_registra_visita(p_house) THEN
    RAISE EXCEPTION 'fora_de_escopo' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN QUERY
    SELECT c.id, c.name, c.social_name, c.bond, c.bond_other, c.cpf, c.rg,
           c.photo_key IS NOT NULL,
           coalesce(nullif(p.social_name, ''), p.full_name), p.id,
           c.visit_weekdays, c.visit_from, c.visit_to, c.visit_valid_from, c.visit_valid_to,
           c.visit_note,
           CASE WHEN app_contato_impedido(c.id) THEN 'Não pode entrar nesta casa. Registre a saída e chame a equipe da casa.'
                ELSE app_fora_do_combinado(c.id, now()) END,
           v.id, v.started_at
      FROM person_contact c
      JOIN person p ON p.id = c.person_id
      JOIN house_stay s ON s.person_id = p.id AND s.house_id = p_house AND s.status = 'ativa'
      LEFT JOIN visit v ON v.contact_id = c.id AND v.ended_at IS NULL
     -- Quem está dentro continua aqui até a saída, mesmo impedido no meio da visita: sem a
     -- linha, a portaria não teria como registrar que saiu (revisões da 356).
     WHERE (c.active AND c.visit_authorized AND NOT app_contato_impedido(c.id)) OR v.id IS NOT NULL
     ORDER BY 9, 2;
END $$;

-- A foto, para a portaria conferir o rosto: de quem pode entrar e de quem não pode.
CREATE OR REPLACE FUNCTION app_foto_do_visitante(p_contact uuid)
RETURNS TABLE (storage_key text, mime text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_casa uuid;
BEGIN
  SELECT s.house_id INTO v_casa FROM person_contact c
    JOIN house_stay s ON s.person_id = c.person_id AND s.status = 'ativa'
   WHERE c.id = p_contact AND ((c.visit_authorized AND c.active) OR app_contato_impedido(c.id));
  IF v_casa IS NULL OR NOT app_registra_visita(v_casa) THEN
    RAISE EXCEPTION 'visitante_inexistente' USING ERRCODE = 'no_data_found';
  END IF;
  RETURN QUERY SELECT c.photo_key, c.photo_mime FROM person_contact c WHERE c.id = p_contact;
END $$;

-- O CPF inteiro do visitante (1672): de quem não entra, não; a portaria não vai registrar entrada.
CREATE OR REPLACE FUNCTION app_cpf_do_visitante(p_contact uuid)
RETURNS TABLE (cpf text, rg text, house_id uuid)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_casa uuid;
BEGIN
  IF coalesce(app_current_role()::text, '') NOT IN ('portaria', 'equipe_tecnica', 'coordenador') THEN
    RAISE EXCEPTION 'sem_permissao_cpf_inteiro' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT s.house_id INTO v_casa FROM person_contact c
    JOIN house_stay s ON s.person_id = c.person_id AND s.status = 'ativa'
   WHERE c.id = p_contact AND c.visit_authorized AND c.active AND NOT app_contato_impedido(c.id);
  IF v_casa IS NULL OR NOT app_registra_visita(v_casa) THEN
    RAISE EXCEPTION 'visitante_inexistente' USING ERRCODE = 'no_data_found';
  END IF;
  RETURN QUERY SELECT c.cpf, c.rg, v_casa FROM person_contact c WHERE c.id = p_contact;
END $$;

-- As visitas do dia no portão (1761): para a portaria, a linha de quem hoje não pode entrar sai
-- sem a criança. Sem isso, cruzar o nome da lista de quem não entra com as visitas de outro dia
-- dizia de qual criança ele era visitante (revisão de segurança da 356).
CREATE OR REPLACE FUNCTION app_visitas_do_dia_no_portao(p_house uuid, p_dia date)
RETURNS TABLE (id uuid, visitante text, acolhido text, entrou_em timestamptz, saiu_em timestamptz,
               minutos integer, nota_entrada text, nota_saida text, excecao boolean, pela_espera boolean,
               nota_entrada_da_casa boolean, nota_saida_da_casa boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_portaria boolean := coalesce(app_current_role()::text, '') = 'portaria';
BEGIN
  IF NOT app_registra_visita(p_house) THEN
    RAISE EXCEPTION 'fora_de_escopo' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN QUERY
    SELECT x.id, x.visitante,
           CASE WHEN v_portaria AND x.impedido THEN NULL ELSE x.acolhido END,
           x.entrou_em, x.saiu_em, x.minutos,
           CASE WHEN v_portaria AND NOT x.entrada_portaria THEN NULL ELSE x.start_note END,
           CASE WHEN v_portaria AND NOT x.saida_portaria THEN NULL ELSE x.end_note END,
           x.excecao, x.pela_espera,
           v_portaria AND NOT x.entrada_portaria AND x.start_note IS NOT NULL,
           v_portaria AND NOT x.saida_portaria AND x.end_note IS NOT NULL
      FROM (
        SELECT v.id, coalesce(nullif(c.social_name, ''), c.name) AS visitante,
               coalesce(nullif(p.social_name, ''), p.full_name) AS acolhido,
               v.started_at AS entrou_em, v.ended_at AS saiu_em,
               (extract(epoch FROM coalesce(v.ended_at, now()) - v.started_at) / 60)::integer AS minutos,
               v.start_note, v.end_note, v.exception_reason IS NOT NULL AS excecao,
               EXISTS (SELECT 1 FROM visit_wait w WHERE w.visit_id = v.id) AS pela_espera,
               coalesce(app_user_cargo_em(v.started_by, v.started_at) = 'portaria', false) AS entrada_portaria,
               coalesce(app_user_cargo_em(v.ended_by, v.ended_at) = 'portaria', false) AS saida_portaria,
               app_contato_impedido(c.id) AS impedido
          FROM visit v
          JOIN person_contact c ON c.id = v.contact_id
          JOIN person p ON p.id = v.person_id
         WHERE v.house_id = p_house
           AND (v.started_at AT TIME ZONE app_fuso())::date = coalesce(p_dia, app_hoje())
      ) x
     ORDER BY x.entrou_em DESC;
END $$;

REVOKE ALL ON FUNCTION app_marca_quem_nao_entra(uuid), app_impedir_contato(uuid, date, text),
  app_encerrar_impedimento(uuid, text), app_impedimentos_da_crianca(uuid), app_quem_nao_entra(uuid),
  app_trava_quem_nao_entra() FROM PUBLIC;
-- Sim ou não, para a folha em papel da guarita deixar de fora quem não entra.
GRANT EXECUTE ON FUNCTION app_contato_impedido(uuid) TO rede_app;
GRANT EXECUTE ON FUNCTION app_impedir_contato(uuid, date, text), app_encerrar_impedimento(uuid, text),
  app_impedimentos_da_crianca(uuid), app_quem_nao_entra(uuid) TO rede_app;
