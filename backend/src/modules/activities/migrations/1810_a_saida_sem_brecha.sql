-- ============================================================
-- A SAÍDA SEM BRECHA (fase 404)
-- ============================================================
-- O que a revisão do banco de 23/12 achou nas 1807 e 1808, cada item provado como o papel da
-- aplicação:
--
--   1. o motivo da saída ia escrito no compromisso, na atividade e no pedido de substituição
--      encerrados, que a casa inteira lê, a cozinha inclusive. Ele mora no episódio, que só a
--      equipe técnica, a coordenação e a gestão leem;
--   2. a atividade que alguém concluía no mesmo instante era cancelada por cima do registro;
--   3. o compromisso marcado enquanto a saída (ou a transferência) se registrava passava sem
--      ninguém decidir, e ficava cobrado de uma casa em que a criança já não estava;
--   4. a lista com um vazio dentro escapava da exigência de decidir;
--   5. FORCE em tabela que só função grava: com um dono do banco que não seja superusuário,
--      a própria função seria recusada, e com ela a transferência.
-- ============================================================

DO $$
DECLARE d text; n text;
BEGIN
  d := pg_get_functiondef('app_encerra_linhas_do_dia(uuid[],text)'::regprocedure);
  n := replace(d, '   WHERE id = ANY (p_ids);',
    E'   WHERE id = ANY (p_ids)\n     AND state IN (''agendada'', ''aguardando_ciencia'', ''ciente'', ''aguardando_substituicao'');');
  IF n = d THEN RAISE EXCEPTION '1810: o UPDATE da linha do dia não foi achado'; END IF;
  EXECUTE n;

  d := pg_get_functiondef('app_encerrar_na_saida(uuid,uuid[],uuid[],text)'::regprocedure);
  n := replace(d, '''Saída do acolhimento: '' || btrim(coalesce(p_motivo, ''''))',
    '''Encerrado na saída do acolhimento.''');
  IF n = d THEN RAISE EXCEPTION '1810: a nota da saída não foi achada'; END IF;
  d := n;
  n := replace(d, 'coalesce(p_encerrar, ''{}'')', 'array_remove(coalesce(p_encerrar, ''{}''), NULL)');
  IF n = d THEN RAISE EXCEPTION '1810: a lista a encerrar não foi achada'; END IF;
  d := n;
  n := replace(d, 'coalesce(p_manter, ''{}'')', 'array_remove(coalesce(p_manter, ''{}''), NULL)');
  IF n = d THEN RAISE EXCEPTION '1810: a lista a manter não foi achada'; END IF;
  EXECUTE n;
END $$;

-- O que se marca para uma criança é da casa em que ela está agora. O FOR SHARE espera a saída
-- ou a transferência que está em curso: quem chega depois dela é recusado com frase, e quem
-- chega antes aparece na pergunta. A atividade que nasce de um compromisso ou da rotina não
-- passa por aqui: o compromisso mantido continua gerando a dele.
CREATE FUNCTION app_marcado_na_casa_dela()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_casa uuid;
BEGIN
  SELECT s.house_id INTO v_casa FROM house_stay s
   WHERE s.person_id = NEW.person_id AND s.status = 'ativa' FOR SHARE;
  IF v_casa IS DISTINCT FROM NEW.house_id THEN
    RAISE EXCEPTION 'crianca_nao_esta_na_casa' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app_marcado_na_casa_dela() FROM PUBLIC;
CREATE TRIGGER trg_compromisso_na_casa_dela
  BEFORE INSERT ON commitment
  FOR EACH ROW WHEN (NEW.person_id IS NOT NULL)
  EXECUTE FUNCTION app_marcado_na_casa_dela();
CREATE TRIGGER trg_atividade_avulsa_na_casa_dela
  BEFORE INSERT ON activity
  FOR EACH ROW WHEN (NEW.person_id IS NOT NULL AND NEW.commitment_id IS NULL AND NEW.routine_item_id IS NULL)
  EXECUTE FUNCTION app_marcado_na_casa_dela();

ALTER TABLE commitment_house_change NO FORCE ROW LEVEL SECURITY;
