-- A ESCALA E A AUDITORIA DENTRO DA PRÓPRIA INSTITUIÇÃO (revisão do banco de 01/12).
--
-- 1. A escala aceitava gente de outra instituição (`app_escalar`, o rascunho, a
--    substituição, o repetir o mês e o publicar não conferiam), e quem está na escala entra
--    na cobrança de relatos da casa. O gatilho da 1729, que já é a porta única da tabela,
--    passa a recusar quem não é da instituição da casa. Se a escala pode levar gente de
--    OUTRA casa da mesma instituição é pergunta à Fundação, e fica como está.
-- 2. A linha da escala nasce com quem a gravou de verdade (`created_by`).
-- 3. O Gestor Geral, a Enfermagem e o Líder Noturno Geral liam a escala de toda
--    instituição, e o Gestor Geral e a TI a auditoria de toda instituição: o `THEN true`
--    vira as casas da própria instituição (o `app_casas_no_alcance` já devolve isso a eles).
CREATE OR REPLACE FUNCTION public.app_escala_so_de_quem_cuida()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
BEGIN
  IF EXISTS (SELECT 1 FROM app_user u WHERE u.id = NEW.user_id AND u.role::text IN ('cozinha', 'portaria')) THEN
    RAISE EXCEPTION 'escala: a cozinha e a portaria não entram na escala de plantão. Elas veem a própria tela ao entrar, e a equipe da casa imprime o que precisarem.'
      USING ERRCODE = 'check_violation';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM app_user u JOIN house h ON h.id = NEW.house_id
                  WHERE u.id = NEW.user_id AND u.institution_id = h.institution_id) THEN
    RAISE EXCEPTION 'escala: esta pessoa não é da instituição da casa.'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $function$;

DROP POLICY sa_insert ON shift_assignment;
CREATE POLICY sa_insert ON shift_assignment FOR INSERT TO rede_app
  WITH CHECK (app_current_role() = ANY (ARRAY['lider_diurno'::role_code, 'equipe_tecnica'::role_code,
                                              'coordenador'::role_code, 'gestor_geral'::role_code])
              AND house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
              AND created_by = app_current_user());

DROP POLICY sa_select ON shift_assignment;
CREATE POLICY sa_select ON shift_assignment FOR SELECT TO rede_app
  USING (house_id = ANY (ARRAY(SELECT app_casas_no_alcance())));

-- A auditoria: a linha da própria instituição; a linha sem instituição, pela casa (e a
-- linha sem casa nem instituição continua como estava, porque não diz de quem é).
DROP POLICY audit_select ON audit_event;
CREATE POLICY audit_select ON audit_event FOR SELECT TO rede_app
  USING (CASE
    WHEN app_current_role() = ANY (ARRAY['gestor_geral'::role_code, 'admin_tecnico'::role_code])
      THEN (institution_id = app_minha_instituicao()
            OR (institution_id IS NULL
                AND (house_id IS NULL OR house_id = ANY (ARRAY(SELECT app_casas_no_alcance())))))
    WHEN app_current_role() = 'coordenador'::role_code
      THEN house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
    ELSE false
  END);
