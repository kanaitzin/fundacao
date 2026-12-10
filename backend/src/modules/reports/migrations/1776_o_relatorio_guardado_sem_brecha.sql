-- ============================================================================
-- O RELATÓRIO GUARDADO SEM BRECHA (fase 370, revisão do banco sobre as 1772 e 1774).
--
-- 1) O SIGILO MARCADO DEPOIS. O relatório guarda o texto do dia em que foi gerado. Quando a
--    Enfermagem, a técnica ou a coordenação marcam um registro de saúde como sigiloso DEPOIS,
--    o texto já está no relatório, e o Gestor Geral, que não lê o sigilo (fase 287), o lia pelo
--    relatório guardado. Agora a marcação põe `contem_sigilo` nos relatórios que podem ter o
--    registro (o da criança, o da casa dele e o de toda a instituição, com o período cobrindo
--    o dia), e só quem lê o sigilo os abre. Tirar o sigilo não tira a marca: o relatório
--    continua com o texto do dia em que foi gerado.
--
-- 2) O QUE A APLICAÇÃO MUDA NO RELATÓRIO É SÓ A SITUAÇÃO. O papel da aplicação tinha UPDATE em
--    todas as colunas: dava para trocar o tipo de uma história para individual (e a Enfermagem
--    passava a ler) ou gravar a própria aprovação com outro nome. O servidor só muda a
--    situação (rascunho para em aprovação); a aprovação é da `app_approve_report`.
--
-- 3) A MEMÓRIA DA OUTRA CASA. A folha do período (1290, 1772) juntava a memória de qualquer
--    casa por onde a criança passou: a casa de antes lia o que a casa nova escreveu. Agora
--    entra só a memória dos dias em que a criança estava na casa. E as datas passam pelo fuso
--    da instituição (`app_fuso()`), com o intervalo de instantes.
-- ============================================================================

-- ---------- 1) O sigilo marcado depois ----------
ALTER TABLE report_document ADD COLUMN contem_sigilo boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN report_document.contem_sigilo IS
  'Um registro de saúde que pode estar no texto foi marcado sigiloso depois de o relatório ser gerado: só quem lê o sigilo abre (fase 370).';

CREATE OR REPLACE FUNCTION app_relatorios_com_o_sigilo(p_person uuid, p_house uuid, p_dia date)
RETURNS void
LANGUAGE sql VOLATILE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  UPDATE report_document r SET contem_sigilo = true
   WHERE NOT r.contem_sigilo
     AND (r.person_id = p_person
          OR (r.person_id IS NULL AND (r.house_id = p_house OR r.house_id IS NULL)))
     AND (r.period_start IS NULL OR r.period_start <= p_dia)
     AND (r.period_end IS NULL OR r.period_end >= p_dia);
$$;
REVOKE ALL ON FUNCTION app_relatorios_com_o_sigilo(uuid, uuid, date) FROM PUBLIC;

CREATE OR REPLACE FUNCTION app_o_sigilo_chega_ao_relatorio()
RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_quando timestamptz;
BEGIN
  IF NOT NEW.confidential THEN RETURN NEW; END IF;
  SELECT coalesce(
           (SELECT e.happened_at FROM health_evolution e WHERE e.id = NEW.evolution_id),
           (SELECT e.happened_at FROM health_encounter e WHERE e.id = NEW.encounter_id))
    INTO v_quando;
  PERFORM app_relatorios_com_o_sigilo(NEW.person_id, NEW.house_id,
            (coalesce(v_quando, NEW.created_at) AT TIME ZONE app_fuso())::date);
  RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION app_o_sigilo_chega_ao_relatorio() FROM PUBLIC;

CREATE TRIGGER trg_o_sigilo_chega_ao_relatorio
  AFTER INSERT ON health_confidential_change
  FOR EACH ROW EXECUTE FUNCTION app_o_sigilo_chega_ao_relatorio();

-- O que já está guardado: o relatório gerado antes de um sigilo que vale hoje.
UPDATE report_document r SET contem_sigilo = true
  FROM health_confidential_change hc
 WHERE hc.confidential AND hc.created_at > r.created_at
   AND (r.person_id = hc.person_id
        OR (r.person_id IS NULL AND (r.house_id = hc.house_id OR r.house_id IS NULL)))
   AND (r.period_start IS NULL OR r.period_start <= (hc.created_at AT TIME ZONE app_fuso())::date
        OR EXISTS (SELECT 1 FROM health_evolution e WHERE e.id = hc.evolution_id
                    AND (e.happened_at AT TIME ZONE app_fuso())::date BETWEEN r.period_start AND coalesce(r.period_end, r.period_start))
        OR EXISTS (SELECT 1 FROM health_encounter e WHERE e.id = hc.encounter_id
                    AND (e.happened_at AT TIME ZONE app_fuso())::date BETWEEN r.period_start AND coalesce(r.period_end, r.period_start)));

ALTER POLICY rep_select ON report_document USING (
  ((house_id IS NULL) OR (house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))))
  AND ((person_id IS NULL) OR (person_id IN (SELECT app_pessoas_no_alcance())))
  AND ((kind <> 'beneficios') OR (app_current_role() = ANY (ARRAY['coordenador','gestor_geral']::role_code[])))
  AND ((kind <> 'historia') OR (app_current_role() = ANY (ARRAY['equipe_tecnica','coordenador','gestor_geral']::role_code[])))
  AND ((NOT contem_sigilo) OR app_le_sigilo_de_saude())
  AND (app_current_role() = ANY (ARRAY['equipe_tecnica','coordenador','gestor_geral','enfermagem']::role_code[])));

-- ---------- 2) Só a situação ----------
REVOKE UPDATE ON report_document FROM rede_app;
GRANT UPDATE (status) ON report_document TO rede_app;
ALTER POLICY rep_update ON report_document WITH CHECK (
  (app_current_role() = ANY (ARRAY['equipe_tecnica','coordenador','gestor_geral']::role_code[]))
  AND ((house_id IS NULL) OR (house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))))
  AND status IN ('rascunho','em_aprovacao'));

-- ---------- 3) A memória da casa, e o fuso ----------
CREATE OR REPLACE FUNCTION app_periodo_da_casa_linhas(p_house uuid, p_de date, p_ate date, p_person uuid)
RETURNS TABLE(secao text, quando date, quem text, titulo text, texto text, autor text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  WITH j AS (SELECT (p_de::timestamp AT TIME ZONE app_fuso()) AS ini,
                    ((p_ate + 1)::timestamp AT TIME ZONE app_fuso()) AS fim)
  SELECT u.secao, u.quando, u.quem, u.titulo, u.texto, u.autor FROM (

  (SELECT 'ocorrencia' AS secao, (i.happened_at AT TIME ZONE app_fuso())::date AS quando,
          NULL::text AS quem, i.category AS titulo, i.objective_fact AS texto,
          app_user_display_name(i.opened_by) AS autor
     FROM incident i, j
    WHERE i.house_id = p_house AND i.access_level <> 'restrito'
      AND i.happened_at >= j.ini AND i.happened_at < j.fim
      AND (p_person IS NULL OR EXISTS (
            SELECT 1 FROM incident_person ip WHERE ip.incident_id = i.id AND ip.person_id = p_person))
    ORDER BY 2 DESC LIMIT 150)

  UNION ALL

  (SELECT 'episodio', (e.happened_at AT TIME ZONE app_fuso())::date,
          coalesce(nullif(p.social_name, ''), p.full_name),
          e.classification, e.factual, app_user_display_name(e.created_by)
     FROM ata_episode e
     JOIN person p ON p.id = e.person_id, j
    WHERE e.house_id = p_house
      AND (p_person IS NULL OR e.person_id = p_person)
      AND e.happened_at >= j.ini AND e.happened_at < j.fim
    ORDER BY 2 DESC LIMIT 150)

  UNION ALL

  (SELECT 'observacao', a.on_date, NULL::text, NULL::text, an.body,
          app_user_display_name(an.author_id)
     FROM ata_note an
     JOIN ata a ON a.id = an.ata_id
    WHERE an.house_id = p_house AND NOT an.restricted AND p_person IS NULL
      AND a.on_date BETWEEN p_de AND p_ate
    ORDER BY 2 DESC LIMIT 150)

  UNION ALL

  (SELECT 'conquista', lm.happened_on,
          coalesce(nullif(p.social_name, ''), p.full_name),
          coalesce(lm.kind_other, lm.kind), lm.description,
          app_user_display_name(lm.registered_by)
     FROM life_milestone lm
     JOIN person p ON p.id = lm.person_id
    WHERE lm.house_id = p_house AND lm.happened_on BETWEEN p_de AND p_ate
      AND (p_person IS NULL OR lm.person_id = p_person)
    ORDER BY 2 DESC LIMIT 150)

  UNION ALL

  (SELECT 'educacao', ee.on_date,
          coalesce(nullif(p.social_name, ''), p.full_name),
          NULL::text, ee.narrative, app_user_display_name(ee.created_by)
     FROM education_evolution ee
     JOIN person p ON p.id = ee.person_id
    WHERE ee.house_id = p_house AND ee.on_date BETWEEN p_de AND p_ate
      AND (p_person IS NULL OR ee.person_id = p_person)
    ORDER BY 2 DESC LIMIT 150)

  UNION ALL

  /* A memória não tem casa na linha: entra a dos dias em que a criança estava NESTA casa. */
  (SELECT 'memoria', mr.happened_on,
          coalesce(nullif(p.social_name, ''), p.full_name),
          mr.event_type, mr.description, app_user_display_name(mr.created_by)
     FROM memory_record mr
     JOIN person p ON p.id = mr.person_id
    WHERE mr.happened_on BETWEEN p_de AND p_ate
      AND (p_person IS NULL OR mr.person_id = p_person)
      AND EXISTS (SELECT 1 FROM house_stay s
                   WHERE s.person_id = mr.person_id AND s.house_id = p_house
                     AND mr.happened_on >= (s.started_at AT TIME ZONE app_fuso())::date
                     AND (s.ended_at IS NULL OR mr.happened_on <= (s.ended_at AT TIME ZONE app_fuso())::date))
    ORDER BY 2 DESC LIMIT 150)

  ) u
  WHERE app_house_in_scope(p_house)
    AND coalesce(app_current_role()::text, '') IN ('lider_diurno','equipe_tecnica','coordenador','gestor_geral');
$$;
