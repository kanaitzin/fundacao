-- O PERÍODO DO ACOMPANHANTE TERMINA NA TRANSFERÊNCIA, E VALE SÓ DENTRO DAS DATAS
-- (fase 375; decisões do dono em 13/12, depois da revisão do banco da 1795 a 1797).
--
-- 1. Quem acompanha grava no diário, na medicação do hospital e nos anexos só DENTRO do
--    período: do dia de começo até a véspera do dia em que termina. A troca de
--    acompanhante fecha o de antes com `to_date = app_hoje()`, e quem sai para de gravar
--    na troca; o acompanhante marcado para começar depois grava a partir do dia marcado.
--    A leitura continua com a `app_internacoes_cujo_diario_leio`, que não olha o período.
--    A função também responde quem administra os leitores autorizados do diário
--    (`diary_reader_select`, 1778), que não passa pelo ramo do acompanhante.
CREATE OR REPLACE FUNCTION app_pode_ver_internacao(p_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT coalesce((
    SELECT CASE
      WHEN coalesce(app_current_role()::text, '') IN ('equipe_tecnica','coordenador','gestor_geral',
                                  'lider_diurno','lider_noturno_geral','enfermagem')
        THEN EXISTS (SELECT 1 FROM hospitalization h
                      WHERE h.id = p_id
                        AND (h.house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
                             OR h.person_id IN (SELECT app_criancas_que_a_casa_cuida())))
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

-- 2. Na transferência, o período de quem acompanhava pela casa de antes termina no dia.
--    Ele continua lendo o que acompanhou; quem acompanha agora é a casa nova que designa.
--    Fica quem também trabalha na casa nova. Só na transferência: a primeira estadia da
--    criança não tem casa de antes.
CREATE OR REPLACE FUNCTION app_transferencia_fecha_o_acompanhante()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF NEW.status <> 'ativa' THEN RETURN NEW; END IF;
  IF NOT EXISTS (SELECT 1 FROM house_stay s
                  WHERE s.person_id = NEW.person_id AND s.id <> NEW.id
                    AND s.house_id <> NEW.house_id) THEN
    RETURN NEW;
  END IF;
  UPDATE hospitalization_companion c
     SET to_date = greatest(c.from_date, app_hoje())
    FROM hospitalization h
   WHERE h.id = c.hospitalization_id
     AND h.person_id = NEW.person_id
     AND h.status = 'em_andamento'
     AND (c.to_date IS NULL OR c.to_date > app_hoje())
     AND NOT EXISTS (SELECT 1 FROM user_house_assignment a
                      WHERE a.user_id = c.user_id AND a.house_id = NEW.house_id
                        AND a.valid_from <= now()
                        AND (a.valid_to IS NULL OR a.valid_to > now()));
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app_transferencia_fecha_o_acompanhante() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_transferencia_fecha_o_acompanhante ON house_stay;
CREATE TRIGGER trg_transferencia_fecha_o_acompanhante
  AFTER INSERT ON house_stay
  FOR EACH ROW EXECUTE FUNCTION app_transferencia_fecha_o_acompanhante();

-- 3. A pergunta da lista da casa de antes (1797) também recusa quem chega sem cargo.
CREATE OR REPLACE FUNCTION app_internacao_foi_com_a_crianca(p_internacao uuid, p_casa uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT coalesce(
    coalesce(app_current_role()::text, '') <> ''
    AND app_house_in_scope(p_casa)
    AND EXISTS (
      SELECT 1 FROM hospitalization h
        JOIN house_stay s ON s.person_id = h.person_id AND s.status = 'ativa'
       WHERE h.id = p_internacao AND h.house_id = p_casa AND h.status = 'em_andamento'
         AND s.house_id <> p_casa),
    false)
$$;

-- 4. A medicação dada no hospital nasce no nome de quem registra (achado da revisão: o
--    INSERT conferia só a internação, e a aplicação podia gravar em nome de outra pessoa).
DROP POLICY IF EXISTS intmed_insert ON hospitalization_medication;
CREATE POLICY intmed_insert ON hospitalization_medication FOR INSERT TO rede_app
  WITH CHECK (recorded_by = app_current_user() AND app_pode_ver_internacao(hospitalization_id));
