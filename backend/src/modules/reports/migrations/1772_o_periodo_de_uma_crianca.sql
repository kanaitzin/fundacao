-- ============================================================================
-- O PERÍODO DA CASA, SÓ DE UMA CRIANÇA (fase 368, item 58(a) da pauta,
-- escolhido pelo dono em 09/12: *faça os três itens do relatório*).
--
-- O relatório do período junta a casa inteira. Quem prepara a audiência de uma
-- criança precisava tirar o da casa e procurar o nome dela linha por linha. A
-- versão com quatro argumentos devolve só o que é dela:
--   * a conquista, a evolução escolar, a memória e o episódio da ATA pela
--     criança do registro;
--   * a ocorrência pela lista de quem estava envolvido (`incident_person`), e
--     continua sem o nome, como na folha da casa;
--   * a observação do turno não entra: ela é da casa, e não diz de quem fala.
-- Sem a criança (NULL), é a casa inteira, como sempre foi. A versão de três
-- argumentos passa a chamar esta, para a regra morar num lugar só.
-- ============================================================================

CREATE OR REPLACE FUNCTION app_periodo_da_casa_linhas(p_house uuid, p_de date, p_ate date, p_person uuid)
RETURNS TABLE(secao text, quando date, quem text, titulo text, texto text, autor text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT u.secao, u.quando, u.quem, u.titulo, u.texto, u.autor FROM (

  (SELECT 'ocorrencia' AS secao, (i.happened_at AT TIME ZONE 'America/Sao_Paulo')::date AS quando,
          NULL::text AS quem, i.category AS titulo, i.objective_fact AS texto,
          app_user_display_name(i.opened_by) AS autor
     FROM incident i
    WHERE i.house_id = p_house AND i.access_level <> 'restrito'
      AND (i.happened_at AT TIME ZONE 'America/Sao_Paulo')::date BETWEEN p_de AND p_ate
      AND (p_person IS NULL OR EXISTS (
            SELECT 1 FROM incident_person ip WHERE ip.incident_id = i.id AND ip.person_id = p_person))
    ORDER BY 2 DESC LIMIT 150)

  UNION ALL

  (SELECT 'episodio', (e.happened_at AT TIME ZONE 'America/Sao_Paulo')::date,
          coalesce(nullif(p.social_name, ''), p.full_name),
          e.classification, e.factual, app_user_display_name(e.created_by)
     FROM ata_episode e
     JOIN person p ON p.id = e.person_id
    WHERE e.house_id = p_house
      AND (p_person IS NULL OR e.person_id = p_person)
      AND (e.happened_at AT TIME ZONE 'America/Sao_Paulo')::date BETWEEN p_de AND p_ate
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

  (SELECT 'memoria', mr.happened_on,
          coalesce(nullif(p.social_name, ''), p.full_name),
          mr.event_type, mr.description, app_user_display_name(mr.created_by)
     FROM memory_record mr
     JOIN person p ON p.id = mr.person_id
    WHERE mr.happened_on BETWEEN p_de AND p_ate
      AND (p_person IS NULL OR mr.person_id = p_person)
      AND EXISTS (SELECT 1 FROM house_stay s
                   WHERE s.person_id = mr.person_id AND s.house_id = p_house)
    ORDER BY 2 DESC LIMIT 150)

  ) u
  WHERE app_house_in_scope(p_house)
    AND coalesce(app_current_role()::text, '') IN ('lider_diurno','equipe_tecnica','coordenador','gestor_geral');
$$;

REVOKE ALL ON FUNCTION app_periodo_da_casa_linhas(uuid, date, date, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_periodo_da_casa_linhas(uuid, date, date, uuid) TO rede_app;

CREATE OR REPLACE FUNCTION app_periodo_da_casa_linhas(p_house uuid, p_de date, p_ate date)
RETURNS TABLE(secao text, quando date, quem text, titulo text, texto text, autor text)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT * FROM app_periodo_da_casa_linhas(p_house, p_de, p_ate, NULL::uuid);
$$;
