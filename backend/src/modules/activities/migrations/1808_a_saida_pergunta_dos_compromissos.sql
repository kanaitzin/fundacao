-- ============================================================
-- A SAÍDA PERGUNTA DOS COMPROMISSOS (fase 401)
-- ============================================================
-- Escolhido pelo dono em 23/12 (item 62(a) da pauta): quando a criança sai do acolhimento, a
-- folha da saída mostra o que ainda está marcado para ela, e quem registra diz o que encerrar
-- e o que manter. Até aqui a consulta continuava na agenda da casa e no Dia, cobrada do
-- plantão, até alguém encerrar um por um.
--
-- A lista e o encerramento usam a MESMA pergunta (`app_marcados_para_a_frente`): o que aparece
-- na folha é o que o banco cobra. O que ninguém decidiu recusa a saída inteira, e por isso um
-- compromisso marcado entre abrir a folha e confirmar não passa sem alguém ver.
--
-- O item da rotina que é só da criança não entra na pergunta: a rotina já não vale para quem
-- não está na casa (`app_generate_day`). A linha de hoje que tinha nascido se encerra junto,
-- na saída e na transferência, em vez de ficar cobrada até o fim do dia.
-- ============================================================

-- O que está marcado daqui para a frente para uma criança, numa casa: os compromissos da
-- agenda e a atividade avulsa. O corte é o instante, como na transferência (1807): quem já
-- saiu para a consulta volta com quem a levou. Só o banco a chama.
CREATE FUNCTION app_marcados_para_a_frente(p_person uuid, p_house uuid)
RETURNS TABLE(origem text, id uuid)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT 'compromisso', k.id FROM commitment k
   WHERE k.person_id = p_person AND k.house_id = p_house AND k.active
     AND (k.end_date IS NULL
          OR (k.end_date + coalesce(k.leave_time, k.time_of_day)) AT TIME ZONE app_fuso() > now())
  UNION ALL
  SELECT 'atividade', y.id FROM activity y
   WHERE y.person_id = p_person AND y.house_id = p_house
     AND y.commitment_id IS NULL AND y.routine_item_id IS NULL
     AND y.state IN ('agendada', 'aguardando_ciencia', 'ciente', 'aguardando_substituicao')
     AND y.scheduled_at > now()
$$;
REVOKE ALL ON FUNCTION app_marcados_para_a_frente(uuid, uuid) FROM PUBLIC;

-- A lista da folha. Responde vazio a quem não registra saída ou não alcança a casa.
CREATE FUNCTION app_compromissos_da_saida(p_person uuid)
RETURNS TABLE(origem text, id uuid, tipo text, titulo text, local text, proxima date, hora time,
              recorrencia text, ate date, responsavel uuid)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  WITH casa AS (
    SELECT s.house_id FROM house_stay s
     WHERE s.person_id = p_person AND s.status = 'ativa'
       AND app_can_edit_profile() AND app_house_in_scope(s.house_id)
  ), marcados AS (
    SELECT m.origem, m.id, c.house_id
      FROM casa c CROSS JOIN LATERAL app_marcados_para_a_frente(p_person, c.house_id) m
  ), datas AS (
    -- A próxima data de cada compromisso pela conta da própria agenda, sem as desmarcadas.
    SELECT a.commitment_id, min(a.em) AS em
      FROM casa c
      CROSS JOIN LATERAL app_commitment_agenda(c.house_id, app_hoje(), app_hoje() + 400) a
     WHERE a.person_id = p_person AND NOT a.desmarcada
       AND (a.em + coalesce(a.hora_saida, a.hora)) AT TIME ZONE app_fuso() > now()
     GROUP BY a.commitment_id
  )
  SELECT m.origem, k.id, k.kind, k.title, k.place,
         coalesce(d.em, CASE WHEN k.start_date > app_hoje() + 400 THEN k.start_date END),
         k.time_of_day, k.recurrence, k.end_date, k.responsible_id
    FROM marcados m JOIN commitment k ON k.id = m.id LEFT JOIN datas d ON d.commitment_id = k.id
   WHERE m.origem = 'compromisso'
  UNION ALL
  SELECT m.origem, y.id, y.kind, y.title, NULL,
         (y.scheduled_at AT TIME ZONE app_fuso())::date,
         (y.scheduled_at AT TIME ZONE app_fuso())::time, 'unica',
         (y.scheduled_at AT TIME ZONE app_fuso())::date,
         (SELECT g.user_id FROM activity_assignment g
           WHERE g.activity_id = y.id ORDER BY g.assigned_at DESC LIMIT 1)
    FROM marcados m JOIN activity y ON y.id = m.id
   WHERE m.origem = 'atividade'
   ORDER BY 6 NULLS LAST, 7, 4
$$;
REVOKE ALL ON FUNCTION app_compromissos_da_saida(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_compromissos_da_saida(uuid) TO rede_app;

-- A linha do dia que não vai mais acontecer: cancelada, com o porquê, e o pedido de
-- substituição dela encerrado. Só o banco a chama.
CREATE FUNCTION app_encerra_linhas_do_dia(p_ids uuid[], p_nota text)
RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_n integer;
BEGIN
  UPDATE substitution_request
     SET status = 'cancelada', decided_at = now(), decision_note = p_nota
   WHERE activity_id = ANY (p_ids) AND status = 'solicitada';
  UPDATE activity
     SET state = 'cancelada_externamente', exception_note = p_nota,
         updated_at = now(), version = version + 1
   WHERE id = ANY (p_ids);
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN v_n;
END $$;
REVOKE ALL ON FUNCTION app_encerra_linhas_do_dia(uuid[], text) FROM PUBLIC;

-- As linhas de hoje em diante que nasceram da rotina e são só da criança.
CREATE FUNCTION app_encerra_a_rotina_dela(p_person uuid, p_house uuid, p_nota text)
RETURNS integer
LANGUAGE sql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT app_encerra_linhas_do_dia(ARRAY(
    SELECT y.id FROM activity y
     WHERE y.person_id = p_person AND y.house_id = p_house AND y.routine_item_id IS NOT NULL
       AND y.state IN ('agendada', 'aguardando_ciencia', 'ciente', 'aguardando_substituicao')
       AND y.scheduled_at > now()), p_nota)
$$;
REVOKE ALL ON FUNCTION app_encerra_a_rotina_dela(uuid, uuid, text) FROM PUBLIC;

-- ------------------------------------------------------------
-- A SAÍDA ENCERRA O QUE FOI MARCADO PARA ENCERRAR
-- ------------------------------------------------------------
-- Chamada pelo servidor na transação da saída, antes de a estadia terminar.
CREATE FUNCTION app_encerrar_na_saida(p_person uuid, p_encerrar uuid[], p_manter uuid[], p_motivo text)
RETURNS TABLE(encerrados integer, mantidos integer)
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_casa  uuid;
  v_nota  text := 'Saída do acolhimento: ' || btrim(coalesce(p_motivo, ''));
  v_enc   uuid[] := coalesce(p_encerrar, '{}');
  v_man   uuid[] := coalesce(p_manter, '{}');
  v_todos uuid[];
  c record;
BEGIN
  SELECT s.house_id INTO v_casa FROM house_stay s
   WHERE s.person_id = p_person AND s.status = 'ativa' FOR UPDATE;
  IF v_casa IS NULL OR NOT app_house_in_scope(v_casa) THEN
    RAISE EXCEPTION 'acolhido_inexistente' USING ERRCODE = 'no_data_found';
  END IF;
  IF NOT app_can_edit_profile() THEN
    RAISE EXCEPTION 'sem_permissao_saida' USING ERRCODE = 'insufficient_privilege';
  END IF;

  PERFORM 1 FROM commitment k WHERE k.person_id = p_person AND k.house_id = v_casa AND k.active FOR UPDATE;
  SELECT coalesce(array_agg(m.id), '{}') INTO v_todos FROM app_marcados_para_a_frente(p_person, v_casa) m;
  -- Cada um com UMA decisão: sem nenhuma, ou com as duas, a saída não se registra.
  IF EXISTS (SELECT 1 FROM unnest(v_todos) i WHERE (i = ANY (v_enc)) = (i = ANY (v_man))) THEN
    RAISE EXCEPTION 'compromissos_por_decidir' USING ERRCODE = 'check_violation';
  END IF;

  FOR c IN SELECT k.id FROM commitment k WHERE k.id = ANY (v_todos) AND k.id = ANY (v_enc) LOOP
    UPDATE commitment
       SET active = false, canceled_at = now(), canceled_by = app_current_user(),
           cancel_reason = v_nota, updated_at = now(), updated_by = app_current_user()
     WHERE id = c.id;
    PERFORM app_encerra_linhas_do_dia(ARRAY(
      SELECT y.id FROM activity y JOIN commitment k ON k.id = y.commitment_id
       WHERE y.commitment_id = c.id
         AND y.state IN ('agendada', 'aguardando_ciencia', 'ciente', 'aguardando_substituicao')
         AND y.scheduled_at > now()
         AND (k.leave_time IS NULL
              OR ((y.scheduled_at AT TIME ZONE app_fuso())::date + k.leave_time) AT TIME ZONE app_fuso() > now())),
      v_nota);
    INSERT INTO audit_event (institution_id, house_id, actor_id, action, entity, entity_id, detail)
    SELECT h.institution_id, h.id, app_current_user(), 'commitment.cancel', 'commitment', c.id,
           jsonb_build_object('personId', p_person, 'naSaida', true)
      FROM house h WHERE h.id = v_casa;
  END LOOP;

  PERFORM app_encerra_linhas_do_dia(ARRAY(
    SELECT y.id FROM activity y WHERE y.id = ANY (v_todos) AND y.id = ANY (v_enc)), v_nota);
  PERFORM app_encerra_a_rotina_dela(p_person, v_casa, v_nota);

  RETURN QUERY SELECT
    (SELECT count(*)::int FROM unnest(v_todos) i WHERE i = ANY (v_enc)),
    (SELECT count(*)::int FROM unnest(v_todos) i WHERE i = ANY (v_man));
END $$;
REVOKE ALL ON FUNCTION app_encerrar_na_saida(uuid, uuid[], uuid[], text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_encerrar_na_saida(uuid, uuid[], uuid[], text) TO rede_app;

-- ------------------------------------------------------------
-- A TRANSFERÊNCIA ENCERRA A ROTINA DELA NA CASA DE ANTES
-- ------------------------------------------------------------
CREATE FUNCTION app_transferencia_encerra_a_rotina_dela()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_antes uuid;
BEGIN
  IF NEW.status = 'ativa' THEN
    FOR v_antes IN
      SELECT DISTINCT s.house_id FROM house_stay s
       WHERE s.person_id = NEW.person_id AND s.episode_id = NEW.episode_id AND s.id <> NEW.id
         AND s.end_reason = 'transferencia' AND s.house_id <> NEW.house_id
    LOOP
      PERFORM app_encerra_a_rotina_dela(NEW.person_id, v_antes, 'A criança mudou de casa.');
    END LOOP;
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app_transferencia_encerra_a_rotina_dela() FROM PUBLIC;
CREATE TRIGGER trg_transferencia_encerra_a_rotina_dela
  AFTER INSERT ON house_stay
  FOR EACH ROW EXECUTE FUNCTION app_transferencia_encerra_a_rotina_dela();
