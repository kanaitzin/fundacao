-- ============================================================
-- A SUBSTITUIÇÃO É DO LÍDER DO TURNO (fase 392, escolhido pelo dono em 21/12)
-- ============================================================
-- A recusa sempre disse "somente o líder do turno, a equipe técnica ou a
-- coordenação decidem substituição", e o servidor conferia só o cargo: o Líder
-- Noturno Geral decidia o pedido da atividade das 15h de qualquer casa, e o Líder
-- Diurno o da atividade das 22h. Desde a fase 391 os dois pedidos chegam à aba
-- *Esperando por você* de cada um, e a revisão viu a diferença para a ATA, em que
-- cada líder só decide o turno dele (`app_decide_escrita_na_ata`).
--
-- Agora é a mesma regra: a técnica e a coordenação decidem qualquer pedido da casa
-- que alcançam; o Líder Diurno, o da atividade do turno diurno; o Líder Noturno
-- Geral, o da atividade do turno noturno. O turno da atividade é o do horário dela
-- na casa dela (`app_turno_de`, com o horário de turnos de cada casa da fase 159).
--
-- A regra mora aqui e a política de UPDATE do pedido a pergunta: os dois caminhos
-- que decidem (passar para outra pessoa e recusar) não gravam fora dela.
-- ============================================================

CREATE OR REPLACE FUNCTION app_decide_substituicao(p_activity uuid) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_role    text;
  v_house   uuid;
  v_em      timestamptz;
  v_periodo text;
BEGIN
  v_role := app_current_role()::text;
  IF NOT EXISTS (SELECT 1 FROM app_user u WHERE u.id = app_current_user() AND u.active) THEN
    RETURN false;
  END IF;
  SELECT a.house_id, a.scheduled_at INTO v_house, v_em FROM activity a WHERE a.id = p_activity;
  IF v_house IS NULL OR NOT coalesce(app_house_in_scope(v_house), false) THEN RETURN false; END IF;
  IF coalesce(v_role, '') IN ('coordenador', 'equipe_tecnica') THEN RETURN true; END IF;
  SELECT t.periodo INTO v_periodo FROM app_turno_de(v_house, v_em) t;
  RETURN (coalesce(v_role, '') = 'lider_diurno' AND v_periodo = 'diurno')
      OR (coalesce(v_role, '') = 'lider_noturno_geral' AND v_periodo = 'noturno');
END $$;
REVOKE ALL ON FUNCTION app_decide_substituicao(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_decide_substituicao(uuid) TO rede_app;
COMMENT ON FUNCTION app_decide_substituicao(uuid) IS
  'Quem chama decide o pedido de substituição desta atividade? Técnica e coordenação da casa, sempre; o Líder Diurno, a do turno diurno; o Líder Noturno Geral, a do noturno (fase 392).';

ALTER POLICY sub_update ON substitution_request
  USING (house_id = ANY (ARRAY(SELECT app_casas_no_alcance())) AND app_decide_substituicao(activity_id))
  WITH CHECK (house_id = ANY (ARRAY(SELECT app_casas_no_alcance())) AND app_decide_substituicao(activity_id));
