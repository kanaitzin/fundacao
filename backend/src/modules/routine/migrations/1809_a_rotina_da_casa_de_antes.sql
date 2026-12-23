-- ============================================================
-- A ROTINA QUE ERA SÓ DELA, AVISADA À CASA NOVA (fase 402)
-- ============================================================
-- Escolhido pelo dono em 23/12 (item 62(b) da pauta): na transferência, a casa nova vê o que
-- era só da criança na rotina da casa de antes, e decide o que põe na dela. Nada entra
-- sozinho: a rotina é da casa. Até aqui ela montava a rotina sem saber da leitura antes de
-- dormir nem do banho em outra hora.
--
-- É uma cópia do item como estava no dia da mudança, e não uma ponta para a rotina da outra
-- casa: a casa nova não lê a rotina de lá, e a de lá pode mudar depois.
-- ============================================================

CREATE TABLE routine_from_transfer (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  person_id       uuid NOT NULL REFERENCES person(id),
  from_house_id   uuid NOT NULL REFERENCES house(id),
  to_house_id     uuid NOT NULL REFERENCES house(id),
  kind            routine_kind NOT NULL,
  title           text NOT NULL,
  start_time      time NOT NULL,
  end_time        time,
  weekdays        smallint[] NOT NULL,
  instructions    text,
  transport       text,
  arrived_at      timestamptz NOT NULL DEFAULT now(),
  arrived_by      uuid REFERENCES app_user(id),
  -- A decisão da casa nova: entrou na rotina dela (com o item que nasceu) ou não precisa.
  decision        text CHECK (decision IN ('entrou', 'dispensado')),
  routine_item_id uuid REFERENCES routine_item(id),
  decided_at      timestamptz,
  decided_by      uuid REFERENCES app_user(id),
  CONSTRAINT ck_rotina_que_chegou_casas CHECK (from_house_id <> to_house_id),
  CONSTRAINT ck_rotina_que_chegou_decisao CHECK (
    (decision IS NULL) = (decided_at IS NULL) AND (decision IS NULL) = (decided_by IS NULL)
    AND (decision IS NOT DISTINCT FROM 'entrou') = (routine_item_id IS NOT NULL))
);
COMMENT ON TABLE routine_from_transfer IS
  'O que era só da criança na rotina da casa de antes, copiado na transferência para a casa '
  'nova decidir (1809). Não se apaga.';
CREATE INDEX ix_rotina_que_chegou_casa ON routine_from_transfer (to_house_id, arrived_at);
CREATE INDEX ix_rotina_que_chegou_pessoa ON routine_from_transfer (person_id);
CREATE INDEX ix_rotina_que_chegou_de ON routine_from_transfer (from_house_id);
CREATE INDEX ix_rotina_que_chegou_item ON routine_from_transfer (routine_item_id);
CREATE INDEX ix_rotina_que_chegou_autor ON routine_from_transfer (arrived_by);
CREATE INDEX ix_rotina_que_chegou_decidiu ON routine_from_transfer (decided_by);

ALTER TABLE routine_from_transfer ENABLE ROW LEVEL SECURITY;
ALTER TABLE routine_from_transfer FORCE ROW LEVEL SECURITY;
REVOKE ALL ON routine_from_transfer FROM rede_app;
GRANT SELECT ON routine_from_transfer TO rede_app;
CREATE POLICY rft_select ON routine_from_transfer FOR SELECT TO rede_app
  USING (to_house_id = ANY (ARRAY(SELECT app_casas_no_alcance())));

-- ------------------------------------------------------------
-- A TRANSFERÊNCIA COPIA
-- ------------------------------------------------------------
-- O item da rotina em vigor na casa de antes, e o que aquela casa tinha recebido e ainda não
-- decidira. O que a casa nova já tem para ela (a criança que volta) não se repete.
CREATE FUNCTION app_transferencia_conta_a_rotina_dela()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_antes uuid;
BEGIN
  IF NEW.status <> 'ativa' THEN RETURN NEW; END IF;
  SELECT s.house_id INTO v_antes FROM house_stay s
   WHERE s.person_id = NEW.person_id AND s.episode_id = NEW.episode_id AND s.id <> NEW.id
     AND s.end_reason = 'transferencia'
   ORDER BY s.ended_at DESC NULLS LAST LIMIT 1;
  IF v_antes IS NULL OR v_antes = NEW.house_id THEN RETURN NEW; END IF;

  INSERT INTO routine_from_transfer (person_id, from_house_id, to_house_id, kind, title,
         start_time, end_time, weekdays, instructions, transport, arrived_by)
  SELECT NEW.person_id, v_antes, NEW.house_id, o.kind, o.title, o.start_time, o.end_time,
         o.weekdays, o.instructions, o.transport, coalesce(app_current_user(), NEW.created_by)
    FROM (
      SELECT ri.kind, ri.title, ri.start_time, ri.end_time, ri.weekdays, ri.instructions, ri.transport
        FROM routine_item ri JOIN routine_version rv ON rv.id = ri.version_id
       WHERE rv.house_id = v_antes AND rv.valid_to IS NULL AND ri.person_id = NEW.person_id
      UNION
      SELECT f.kind, f.title, f.start_time, f.end_time, f.weekdays, f.instructions, f.transport
        FROM routine_from_transfer f
       WHERE f.person_id = NEW.person_id AND f.to_house_id = v_antes AND f.decision IS NULL
    ) o
   WHERE NOT EXISTS (
     SELECT 1 FROM routine_item ri JOIN routine_version rv ON rv.id = ri.version_id
      WHERE rv.house_id = NEW.house_id AND rv.valid_to IS NULL AND ri.person_id = NEW.person_id
        AND ri.title = o.title AND ri.start_time = o.start_time);
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app_transferencia_conta_a_rotina_dela() FROM PUBLIC;
CREATE TRIGGER trg_transferencia_conta_a_rotina_dela
  AFTER INSERT ON house_stay
  FOR EACH ROW EXECUTE FUNCTION app_transferencia_conta_a_rotina_dela();

-- ------------------------------------------------------------
-- A CASA NOVA DECIDE
-- ------------------------------------------------------------
-- Quem altera a rotina: a equipe técnica e a coordenação da casa. Com o item, entrou; sem ele,
-- não precisa. O dispensado ainda pode entrar depois; o que entrou não volta atrás por aqui.
CREATE FUNCTION app_decide_a_rotina_que_chegou(p_id uuid, p_item uuid)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE f routine_from_transfer;
BEGIN
  SELECT * INTO f FROM routine_from_transfer WHERE id = p_id FOR UPDATE;
  IF f.id IS NULL OR NOT app_house_in_scope(f.to_house_id) THEN
    RAISE EXCEPTION 'item_que_chegou_inexistente' USING ERRCODE = 'no_data_found';
  END IF;
  IF coalesce(app_current_role()::text, '') NOT IN ('equipe_tecnica', 'coordenador') THEN
    RAISE EXCEPTION 'sem_permissao_rotina' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF f.decision = 'entrou' OR (f.decision = 'dispensado' AND p_item IS NULL) THEN
    RAISE EXCEPTION 'item_que_chegou_ja_decidido' USING ERRCODE = 'check_violation';
  END IF;
  IF p_item IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM routine_item ri
     WHERE ri.id = p_item AND ri.house_id = f.to_house_id AND ri.person_id = f.person_id) THEN
    RAISE EXCEPTION 'item_de_outra_crianca' USING ERRCODE = 'check_violation';
  END IF;
  UPDATE routine_from_transfer
     SET decision = CASE WHEN p_item IS NULL THEN 'dispensado' ELSE 'entrou' END,
         routine_item_id = p_item, decided_at = now(), decided_by = app_current_user()
   WHERE id = f.id;
  RETURN f.to_house_id;
END $$;
REVOKE ALL ON FUNCTION app_decide_a_rotina_que_chegou(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_decide_a_rotina_que_chegou(uuid, uuid) TO rede_app;
