-- ============================================================
-- OS COMPROMISSOS VÃO COM A CRIANÇA NA TRANSFERÊNCIA (fase 398)
-- ============================================================
-- Decidido pelo dono em 22/12 (item 57(a) da pauta): quando a transferência se conclui, os
-- compromissos daqui para a frente passam para a agenda da casa nova, e o que já aconteceu
-- fica com a casa de antes. Até aqui a consulta marcada continuava na casa de origem: o
-- plantão de lá era cobrado por uma criança que não mora mais ali, e o da casa nova não
-- sabia da consulta.
--
-- O corte é o INSTANTE da mudança, e não o dia: a fono das 9h da manhã em que a criança
-- mudou às 11h é da casa de antes, e a consulta das 15h é da casa nova. Vale a hora de sair
-- de casa, quando há: quem já saiu para a consulta volta com quem a levou.
--
-- A repetição não se parte em duas: o compromisso muda de casa e a mudança fica escrita em
-- `commitment_house_change`. É por ela que a agenda sabe de qual casa é cada data.
-- ============================================================

CREATE TABLE commitment_house_change (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  commitment_id       uuid NOT NULL REFERENCES commitment(id),
  from_house_id       uuid NOT NULL REFERENCES house(id),
  to_house_id         uuid NOT NULL REFERENCES house(id),
  -- Quem respondia pelo compromisso e deixou de responder, por não ser da casa nova.
  former_responsible_id uuid REFERENCES app_user(id),
  changed_at          timestamptz NOT NULL DEFAULT now(),
  changed_by          uuid REFERENCES app_user(id),
  CONSTRAINT ck_compromisso_muda_de_casa CHECK (from_house_id <> to_house_id)
);
COMMENT ON TABLE commitment_house_change IS
  'A mudança de casa de um compromisso, feita pela transferência da criança (1807). Só cresce: '
  'a data anterior à mudança continua sendo da casa de antes.';
CREATE INDEX ix_mudanca_do_compromisso ON commitment_house_change (commitment_id, changed_at);
CREATE INDEX ix_mudanca_casa_de_antes ON commitment_house_change (from_house_id);
CREATE INDEX ix_mudanca_casa_nova ON commitment_house_change (to_house_id);
CREATE INDEX ix_mudanca_responsavel ON commitment_house_change (former_responsible_id)
  WHERE former_responsible_id IS NOT NULL;
CREATE INDEX ix_mudanca_autor ON commitment_house_change (changed_by);

ALTER TABLE commitment_house_change ENABLE ROW LEVEL SECURITY;
ALTER TABLE commitment_house_change FORCE ROW LEVEL SECURITY;
REVOKE ALL ON commitment_house_change FROM rede_app;
GRANT SELECT ON commitment_house_change TO rede_app;
CREATE POLICY chc_select ON commitment_house_change FOR SELECT TO rede_app
  USING (from_house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
         OR to_house_id = ANY (ARRAY(SELECT app_casas_no_alcance())));

-- ------------------------------------------------------------
-- A agenda de uma casa: cada data é da casa em que a criança estava naquela hora.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION app_commitment_agenda(p_house uuid, p_de date, p_ate date)
RETURNS TABLE(commitment_id uuid, em date, hora time, duracao integer, tipo text, titulo text,
              local text, person_id uuid, coletivo boolean, recorrencia text, indeterminado boolean,
              hora_saida time, endereco text, desmarcada boolean, motivo_desmarque text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT c.id, d::date, c.time_of_day, c.duration_min, c.kind, c.title, c.place,
         c.person_id, c.person_id IS NULL, c.recurrence, c.end_date IS NULL,
         c.leave_time, c.address,
         x.id IS NOT NULL, x.reason
    FROM commitment c
    CROSS JOIN LATERAL generate_series(
      greatest(c.start_date, p_de),
      least(coalesce(c.end_date, p_ate), p_ate),
      interval '1 day') AS d
    LEFT JOIN commitment_exception x
           ON x.commitment_id = c.id AND x.on_date = d::date AND x.undone_at IS NULL
   WHERE c.active
     AND app_house_in_scope(p_house)
     AND (c.house_id = p_house
          OR c.id IN (SELECT h.commitment_id FROM commitment_house_change h
                       WHERE h.from_house_id = p_house))
     AND p_house = coalesce(
           (SELECT h.from_house_id FROM commitment_house_change h
             WHERE h.commitment_id = c.id
               AND h.changed_at >= (d::date + coalesce(c.leave_time, c.time_of_day)) AT TIME ZONE app_fuso()
             ORDER BY h.changed_at LIMIT 1),
           c.house_id)
     AND CASE c.recurrence
           WHEN 'unica'     THEN d::date = c.start_date
           WHEN 'diaria'    THEN true
           WHEN 'semanal'   THEN EXTRACT(dow FROM d)::smallint = ANY (c.weekdays)
           WHEN 'quinzenal' THEN EXTRACT(dow FROM d)::smallint = ANY (c.weekdays)
                                 AND (floor((d::date - c.start_date) / 7)::int % 2) = 0
           WHEN 'mensal'    THEN EXTRACT(day FROM d) = EXTRACT(day FROM c.start_date)
           ELSE false
         END
   ORDER BY d, coalesce(c.leave_time, c.time_of_day)
$$;

-- Quem atende a casa hoje: quem atende todas, ou quem tem vínculo que vale agora. Só o banco
-- a chama.
CREATE OR REPLACE FUNCTION app_atende_a_casa(p_user uuid, p_house uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT coalesce((
    SELECT u.active AND u.role::text NOT IN ('cozinha', 'portaria')
           AND u.institution_id = (SELECT h.institution_id FROM house h WHERE h.id = p_house)
           AND (app_cargo_de_toda_a_instituicao(u.role, u.todas_as_casas)
                OR EXISTS (SELECT 1 FROM user_house_assignment v
                            WHERE v.user_id = u.id AND v.house_id = p_house
                              AND v.valid_from <= now()
                              AND (v.valid_to IS NULL OR v.valid_to > now())))
      FROM app_user u WHERE u.id = p_user), false)
$$;
REVOKE ALL ON FUNCTION app_atende_a_casa(uuid, uuid) FROM PUBLIC;

-- ------------------------------------------------------------
-- A TRANSFERÊNCIA LEVA OS COMPROMISSOS
-- ------------------------------------------------------------
-- Só na transferência: a estadia de antes, do mesmo acolhimento, terminou por ela. A volta
-- ao acolhimento, meses depois, não ressuscita agenda nenhuma.
--
-- O item da rotina da casa (`routine_item_id`) não vai: a rotina é da casa, e a casa nova
-- tem a dela.
CREATE OR REPLACE FUNCTION app_transferencia_leva_os_compromissos()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  c record;
  a record;
  v_quem  uuid;
  v_nome  uuid;
  v_fica  boolean;
BEGIN
  IF NEW.status <> 'ativa' OR NOT EXISTS (
    SELECT 1 FROM house_stay s
     WHERE s.person_id = NEW.person_id AND s.episode_id = NEW.episode_id AND s.id <> NEW.id
       AND s.end_reason = 'transferencia' AND s.house_id <> NEW.house_id) THEN
    RETURN NEW;
  END IF;
  v_quem := coalesce(app_current_user(), NEW.created_by);

  FOR c IN
    SELECT k.* FROM commitment k
     WHERE k.person_id = NEW.person_id AND k.active AND k.house_id <> NEW.house_id
       AND (k.end_date IS NULL
            OR (k.end_date + coalesce(k.leave_time, k.time_of_day)) AT TIME ZONE app_fuso() > now())
     FOR UPDATE
  LOOP
    -- O responsável com nome só continua se também trabalha na casa nova.
    v_fica := c.responsible_id IS NOT NULL AND app_atende_a_casa(c.responsible_id, NEW.house_id);
    INSERT INTO commitment_house_change
           (commitment_id, from_house_id, to_house_id, former_responsible_id, changed_by)
    VALUES (c.id, c.house_id, NEW.house_id,
            CASE WHEN v_fica THEN NULL ELSE c.responsible_id END, v_quem);
    UPDATE commitment
       SET house_id = NEW.house_id,
           responsible_mode = CASE WHEN v_fica THEN 'pessoa' ELSE 'plantao' END,
           responsible_id = CASE WHEN v_fica THEN c.responsible_id END,
           updated_at = now(), updated_by = v_quem
     WHERE id = c.id;
    UPDATE commitment_exception
       SET house_id = NEW.house_id
     WHERE commitment_id = c.id AND house_id = c.house_id
       AND (on_date + coalesce(c.leave_time, c.time_of_day)) AT TIME ZONE app_fuso() > now();
    INSERT INTO audit_event (institution_id, house_id, actor_id, action, entity, entity_id, detail)
    SELECT h.institution_id, h.id, v_quem, 'commitment.change_house', 'commitment', c.id,
           jsonb_build_object('personId', NEW.person_id, 'de', c.house_id,
                              'responsavelSaiu', c.responsible_id IS NOT NULL AND NOT v_fica)
      FROM house h WHERE h.id = NEW.house_id;
  END LOOP;

  -- O que já estava na lista do dia e ainda não aconteceu: a linha de hoje à tarde, a
  -- atividade avulsa da criança e a data desmarcada (que pode ser remarcada).
  FOR a IN
    SELECT y.id, y.state, y.commitment_id, y.requires_ack
      FROM activity y
      LEFT JOIN commitment k ON k.id = y.commitment_id
     WHERE y.person_id = NEW.person_id AND y.house_id <> NEW.house_id
       AND y.routine_item_id IS NULL
       AND y.state IN ('agendada', 'aguardando_ciencia', 'ciente', 'aguardando_substituicao',
                       'cancelada_externamente')
       AND y.scheduled_at > now()
       AND (k.leave_time IS NULL
            OR ((y.scheduled_at AT TIME ZONE app_fuso())::date + k.leave_time) AT TIME ZONE app_fuso() > now())
     FOR UPDATE OF y
  LOOP
    SELECT g.user_id INTO v_nome FROM activity_assignment g
     WHERE g.activity_id = a.id ORDER BY g.assigned_at DESC LIMIT 1;
    v_fica := v_nome IS NOT NULL AND app_atende_a_casa(v_nome, NEW.house_id);
    IF v_nome IS NOT NULL AND NOT v_fica THEN
      -- Sem nome é do plantão. A designação de antes continua escrita.
      INSERT INTO activity_assignment (activity_id, user_id, assigned_by) VALUES (a.id, NULL, v_quem);
    END IF;
    UPDATE substitution_request
       SET status = 'cancelada', decided_at = now(),
           decision_note = 'A criança mudou de casa, e a atividade foi com ela.'
     WHERE activity_id = a.id AND status = 'solicitada';
    -- A ciência de quem ficou na outra casa não vale para a equipe da casa nova.
    UPDATE activity
       SET house_id = NEW.house_id, updated_at = now(), version = version + 1,
           state = CASE
             WHEN a.state = 'cancelada_externamente' OR v_fica THEN a.state
             WHEN a.commitment_id IS NULL AND a.requires_ack THEN 'aguardando_ciencia'::activity_state
             ELSE 'agendada'::activity_state END
     WHERE id = a.id;
  END LOOP;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app_transferencia_leva_os_compromissos() FROM PUBLIC;
CREATE TRIGGER trg_transferencia_leva_os_compromissos
  AFTER INSERT ON house_stay
  FOR EACH ROW EXECUTE FUNCTION app_transferencia_leva_os_compromissos();
