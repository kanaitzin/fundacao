-- A CASA NOVA É A CASA QUE CUIDA (fase 373, a revisão do banco da fase 372).
--
-- A 372 pôs em cerca de vinte e cinco políticas de leitura o ramo `OR person_id IN (SELECT
-- app_pessoas_no_alcance())`, para a casa nova ler o que a casa de antes registrou. A revisão
-- leu o conjunto de antes e achou duas coisas que ele faz por quem não tem acolhimento ativo:
--
-- 1. O Gestor Geral recebia TODAS as pessoas, sem olhar a instituição. Antes da 372 isso não
--    pesava, porque as políticas perguntavam pela casa da linha, e a casa limita a instituição.
--    Com o ramo novo, o Gestor de outra instituição lia a internação, o diário, o acompanhamento
--    e a comunicação ao Judiciário das crianças desacolhidas, e gravava no diário pela
--    `app_pode_ver_internacao`. O conserto vale também para `app_person_in_scope`, que repete a
--    mesma regra pessoa a pessoa (a `alcance-como-conjunto` cobra que as duas concordem).
--
-- 2. A técnica e a coordenação recebiam quem passou por QUALQUER casa delas. Com o ramo novo,
--    depois do desacolhimento toda casa por onde a criança passou lia o que as outras
--    registraram, e a técnica gravava no diário da internação da casa nova. A decisão de 11/12
--    é que a casa NOVA vê tudo; a casa de antes continua lendo o que ELA registrou, pela casa
--    da linha. O ramo da criança passa a perguntar `app_criancas_que_a_casa_cuida()`: a
--    criança acolhida numa casa do alcance, e, sem acolhimento ativo, a da ÚLTIMA casa dela.
--
-- O `app_pessoas_no_alcance` continua servindo às políticas de antes da 372 (o perfil, o
-- acervo), onde a técnica que acolheu continua achando quem saiu.
--
-- E duas funções que as políticas chamavam linha por linha (a ocorrência e o diário) viram
-- conjuntos, avaliados uma vez por consulta, como a regra 15 pede desde a 1624.

-- ---------- 1) O Gestor Geral só alcança a própria instituição ----------
CREATE OR REPLACE FUNCTION app_pessoas_no_alcance() RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp AS $$
  WITH casas AS MATERIALIZED (SELECT app_casas_no_alcance() AS id),
       papel AS MATERIALIZED (SELECT coalesce(app_current_role()::text, '') AS r),
       inst  AS MATERIALIZED (SELECT u.institution_id AS id FROM app_user u
                               WHERE u.id = app_current_user() AND u.active)
  SELECT s.person_id FROM house_stay s
   WHERE s.status = 'ativa' AND s.house_id IN (SELECT id FROM casas)
  UNION ALL
  SELECT p.id FROM person p CROSS JOIN papel
   WHERE NOT EXISTS (SELECT 1 FROM house_stay a WHERE a.person_id = p.id AND a.status = 'ativa')
     AND ((papel.r = 'gestor_geral' AND p.institution_id IN (SELECT id FROM inst))
          OR (papel.r IN ('equipe_tecnica', 'coordenador')
              AND EXISTS (SELECT 1 FROM house_stay s
                           WHERE s.person_id = p.id AND s.house_id IN (SELECT id FROM casas))))
$$;
REVOKE ALL ON FUNCTION app_pessoas_no_alcance() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_pessoas_no_alcance() TO rede_app;

CREATE OR REPLACE FUNCTION app_person_in_scope(p uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp AS $$
  SELECT coalesce((
    SELECT CASE
      WHEN p IS NULL THEN false
      WHEN app_person_house(p) IS NOT NULL THEN app_house_in_scope(app_person_house(p))
      WHEN coalesce(app_current_role()::text, '') = 'gestor_geral' THEN EXISTS (
        SELECT 1 FROM person pe JOIN app_user u ON u.id = app_current_user() AND u.active
         WHERE pe.id = p AND pe.institution_id = u.institution_id)
      WHEN coalesce(app_current_role()::text, '') IN ('equipe_tecnica','coordenador') THEN EXISTS (
        SELECT 1 FROM house_stay s
        WHERE s.person_id = p AND app_house_in_scope(s.house_id))
      ELSE false
    END
  ), false)
$$;

-- ---------- 2) A criança da casa que cuida ----------
-- A acolhida hoje numa casa do alcance; sem acolhimento ativo, a que tem a ÚLTIMA casa (a que
-- terminou por último) no
-- alcance (o Gestor Geral, a da própria instituição). A casa de antes deixa de entrar por aqui.
CREATE OR REPLACE FUNCTION app_criancas_que_a_casa_cuida() RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp AS $$
  WITH casas AS MATERIALIZED (SELECT app_casas_no_alcance() AS id),
       papel AS MATERIALIZED (SELECT coalesce(app_current_role()::text, '') AS r),
       inst  AS MATERIALIZED (SELECT u.institution_id AS id FROM app_user u
                               WHERE u.id = app_current_user() AND u.active)
  SELECT s.person_id FROM house_stay s
   WHERE s.status = 'ativa' AND s.house_id IN (SELECT id FROM casas)
  UNION ALL
  SELECT p.id FROM person p CROSS JOIN papel
   WHERE NOT EXISTS (SELECT 1 FROM house_stay a WHERE a.person_id = p.id AND a.status = 'ativa')
     AND ((papel.r = 'gestor_geral' AND p.institution_id IN (SELECT id FROM inst))
          OR (papel.r IN ('equipe_tecnica', 'coordenador')
              AND (SELECT s.house_id FROM house_stay s WHERE s.person_id = p.id
                    ORDER BY s.ended_at DESC NULLS FIRST, s.started_at DESC, s.id DESC LIMIT 1) IN (SELECT id FROM casas)))
$$;
REVOKE ALL ON FUNCTION app_criancas_que_a_casa_cuida() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_criancas_que_a_casa_cuida() TO rede_app;
COMMENT ON FUNCTION app_criancas_que_a_casa_cuida() IS
  'As crianças cujo registro de outra casa quem pergunta lê (fase 373): a acolhida numa casa do alcance e, sem acolhimento ativo, a da última casa. A casa de antes lê o que registrou pela casa da linha.';

-- ---------- 3) As políticas da 372 perguntam pela casa que cuida ----------
-- Reescritas pelo catálogo: só o nome da função muda, e a migração para se não achar.
DO $$
DECLARE
  alvo record; q text; w text; nq text; nw text; cmd text;
BEGIN
  FOR alvo IN SELECT * FROM (VALUES
      ('activity','act_select'), ('commitment','comm_select'),
      ('check_result_addendum','cradd_select'), ('external_communication','ec_select'),
      ('medication_stock','stock_select'),
      ('education_attendance','edatt_select'), ('education_grade','edgrade_select'),
      ('education_link','edlink_select'), ('health_confidential_change','hcc_select'),
      ('hospitalization','int_update'),
      ('hospitalization_companion','intacomp_insert'), ('hospitalization_companion','intacomp_update'),
      ('child_outing','child_outing_select'), ('outing_permission','op_select'),
      ('visit','visit_select'), ('family_stay','fs_select'), ('family_stay_note','fsn_select'),
      ('memory_photo_person','mpp_select'), ('kitchen_request','kr_select'),
      ('followup','fu_select'), ('ata_episode','episode_select'), ('statement','st_select')
    ) AS t(tabela, politica)
  LOOP
    SELECT qual, with_check INTO q, w FROM pg_policies
     WHERE schemaname = 'public' AND tablename = alvo.tabela AND policyname = alvo.politica;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'política % em % não existe', alvo.politica, alvo.tabela;
    END IF;
    nq := replace(q, 'app_pessoas_no_alcance()', 'app_criancas_que_a_casa_cuida()');
    nw := replace(w, 'app_pessoas_no_alcance()', 'app_criancas_que_a_casa_cuida()');
    IF nq IS NOT DISTINCT FROM q AND nw IS NOT DISTINCT FROM w THEN
      RAISE EXCEPTION 'política % em % não pergunta app_pessoas_no_alcance', alvo.politica, alvo.tabela;
    END IF;
    cmd := format('ALTER POLICY %I ON %I', alvo.politica, alvo.tabela);
    IF nq IS NOT NULL THEN cmd := cmd || format(' USING (%s)', nq); END IF;
    IF nw IS NOT NULL THEN cmd := cmd || format(' WITH CHECK (%s)', nw); END IF;
    EXECUTE cmd;
  END LOOP;
END $$;
