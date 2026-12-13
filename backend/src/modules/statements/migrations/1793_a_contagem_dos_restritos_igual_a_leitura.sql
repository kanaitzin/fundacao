-- A CONTAGEM DOS RELATOS RESTRITOS IGUAL À LEITURA (fase 373, a revisão do banco da fase 372). O porquê está na identity/1790.

-- ---------- 6) A contagem dos relatos restritos conta o que a leitura não abre ----------
-- A 1786 pôs o ramo da criança na política, fora da `app_pode_ler_relato`, e a contagem
-- continuava dizendo que os restritos da casa de antes não se abriam. A contagem passa a
-- negar a mesma expressão da política; o teste da fase 373 confere as duas.
CREATE OR REPLACE FUNCTION app_count_restricted_statements(p uuid) RETURNS integer AS $$
  SELECT count(*)::int FROM statement s
   WHERE s.person_id = p
     AND app_person_in_scope(p)
     AND NOT (app_pode_ler_relato(s.author_id, s.restricted, s.house_id)
              OR (s.person_id IN (SELECT app_criancas_que_a_casa_cuida())
                  AND (NOT s.restricted
                       OR coalesce(app_current_role()::text, '') IN
                          ('equipe_tecnica','coordenador','lider_diurno','lider_noturno_geral'))))
$$ LANGUAGE sql STABLE SECURITY DEFINER
  SET search_path = pg_catalog, public, pg_temp;
