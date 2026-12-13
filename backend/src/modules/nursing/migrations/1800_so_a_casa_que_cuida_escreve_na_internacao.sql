-- SÓ A CASA QUE CUIDA ESCREVE NA INTERNAÇÃO, E A ALTA FECHA O PERÍODO DO ACOMPANHANTE
-- (fase 376; decisões do dono em 13/12, depois da revisão do banco da 1798).
--
-- A internação fica com a casa em que foi aberta (`hospitalization.house_id`), e a criança
-- que muda de casa leva a internação junto para a casa nova (1778). A revisão provou que a
-- casa de antes continuava escrevendo no diário, dando a medicação do hospital, designando
-- acompanhante (e assim reabrindo o período que a transferência fechou) e dando a alta.
-- Decidido: depois da transferência, a casa de antes só lê. Escreve a casa onde a criança
-- está hoje; sem acolhimento ativo, a casa da internação.
CREATE OR REPLACE FUNCTION app_internacao_da_casa_que_cuida(p_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT coalesce(
    coalesce(app_current_role()::text, '') <> ''
    AND EXISTS (
      SELECT 1 FROM hospitalization h
       WHERE h.id = p_id
         AND (h.person_id IN (SELECT app_criancas_que_a_casa_cuida())
              OR (h.house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
                  AND NOT EXISTS (SELECT 1 FROM house_stay s
                                   WHERE s.person_id = h.person_id AND s.status = 'ativa'
                                     AND s.house_id <> h.house_id)))),
    false)
$$;
REVOKE ALL ON FUNCTION app_internacao_da_casa_que_cuida(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_internacao_da_casa_que_cuida(uuid) TO rede_app;

-- Quem grava no diário, na medicação do hospital e nos anexos, e quem administra os
-- leitores autorizados (`diary_reader_select`, 1778, que também passa pelo ramo do
-- acompanhante: quem acompanha, dentro do período, lê a lista dos leitores).
CREATE OR REPLACE FUNCTION app_pode_ver_internacao(p_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT coalesce((
    SELECT CASE
      WHEN coalesce(app_current_role()::text, '') IN ('equipe_tecnica','coordenador','gestor_geral',
                                  'lider_diurno','lider_noturno_geral','enfermagem')
        THEN app_internacao_da_casa_que_cuida(p_id)
      WHEN coalesce(app_current_role()::text, '') = '' THEN false
      ELSE EXISTS (SELECT 1 FROM hospitalization_companion c
                     JOIN app_user u ON u.id = c.user_id AND u.active
                    WHERE c.hospitalization_id = p_id
                      AND c.user_id = app_current_user()
                      AND c.from_date <= app_hoje()
                      AND (c.to_date IS NULL OR c.to_date > app_hoje()))
    END
  ), false)
$$;
REVOKE ALL ON FUNCTION app_pode_ver_internacao(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_pode_ver_internacao(uuid) TO rede_app;

-- Designar acompanhante e dar a alta: só a casa que cuida.
DROP POLICY IF EXISTS intacomp_insert ON hospitalization_companion;
CREATE POLICY intacomp_insert ON hospitalization_companion FOR INSERT TO rede_app WITH CHECK (
  app_current_role() = ANY (ARRAY['equipe_tecnica'::role_code, 'coordenador'::role_code, 'gestor_geral'::role_code])
  AND app_internacao_da_casa_que_cuida(hospitalization_id));
DROP POLICY IF EXISTS intacomp_update ON hospitalization_companion;
CREATE POLICY intacomp_update ON hospitalization_companion FOR UPDATE TO rede_app USING (
  app_current_role() = ANY (ARRAY['equipe_tecnica'::role_code, 'coordenador'::role_code, 'gestor_geral'::role_code])
  AND app_internacao_da_casa_que_cuida(hospitalization_id));
DROP POLICY IF EXISTS int_update ON hospitalization;
CREATE POLICY int_update ON hospitalization FOR UPDATE TO rede_app USING (
  app_current_role() = ANY (ARRAY['equipe_tecnica'::role_code, 'coordenador'::role_code, 'gestor_geral'::role_code])
  AND app_internacao_da_casa_que_cuida(id));

-- O período nunca termina antes de começar.
ALTER TABLE hospitalization_companion
  ADD CONSTRAINT ck_periodo_do_acompanhante CHECK (to_date IS NULL OR to_date >= from_date);

-- A ALTA FECHA O PERÍODO (decisão do dono em 13/12): quem acompanhava continua lendo e
-- para de escrever. E os períodos que ficaram abertos em internação já encerrada fecham no
-- dia em que ela terminou.
CREATE OR REPLACE FUNCTION app_alta_fecha_o_acompanhante()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF NEW.status <> 'em_andamento' AND OLD.status = 'em_andamento' THEN
    UPDATE hospitalization_companion c
       SET to_date = greatest(c.from_date, app_hoje())
     WHERE c.hospitalization_id = NEW.id
       AND (c.to_date IS NULL OR c.to_date > app_hoje());
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app_alta_fecha_o_acompanhante() FROM PUBLIC;
DROP TRIGGER IF EXISTS trg_alta_fecha_o_acompanhante ON hospitalization;
CREATE TRIGGER trg_alta_fecha_o_acompanhante
  AFTER UPDATE OF status ON hospitalization
  FOR EACH ROW EXECUTE FUNCTION app_alta_fecha_o_acompanhante();

UPDATE hospitalization_companion c
   SET to_date = greatest(c.from_date, (coalesce(h.ended_at, h.closed_at, now()) AT TIME ZONE 'America/Sao_Paulo')::date)
  FROM hospitalization h
 WHERE h.id = c.hospitalization_id AND h.status <> 'em_andamento'
   AND (c.to_date IS NULL OR c.to_date > (coalesce(h.ended_at, h.closed_at, now()) AT TIME ZONE 'America/Sao_Paulo')::date);

-- A TRANSFERÊNCIA FECHA O PERÍODO, agora só na transferência de verdade (a estadia de antes
-- mais recente era de outra casa: a readmissão na mesma casa não fecha nada), em toda
-- internação aberta, e sem fechar o de quem atende todas as casas nem o de quem também
-- trabalha na casa nova.
CREATE OR REPLACE FUNCTION app_transferencia_fecha_o_acompanhante()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF NEW.status <> 'ativa' THEN RETURN NEW; END IF;
  IF (SELECT s.house_id FROM house_stay s
       WHERE s.person_id = NEW.person_id AND s.id <> NEW.id
       ORDER BY s.ended_at DESC NULLS LAST, s.started_at DESC, s.id DESC LIMIT 1)
     IS NOT DISTINCT FROM NEW.house_id THEN
    RETURN NEW;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM house_stay s WHERE s.person_id = NEW.person_id AND s.id <> NEW.id) THEN
    RETURN NEW;
  END IF;
  UPDATE hospitalization_companion c
     SET to_date = greatest(c.from_date, app_hoje())
    FROM hospitalization h, app_user u
   WHERE h.id = c.hospitalization_id
     AND u.id = c.user_id
     AND h.person_id = NEW.person_id
     AND (c.to_date IS NULL OR c.to_date > app_hoje())
     AND NOT app_cargo_de_toda_a_instituicao(u.role, u.todas_as_casas)
     AND NOT EXISTS (SELECT 1 FROM user_house_assignment a
                      WHERE a.user_id = c.user_id AND a.house_id = NEW.house_id
                        AND a.valid_from <= now()
                        AND (a.valid_to IS NULL OR a.valid_to > now()));
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app_transferencia_fecha_o_acompanhante() FROM PUBLIC;
