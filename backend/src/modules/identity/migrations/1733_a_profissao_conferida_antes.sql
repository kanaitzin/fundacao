-- A PROFISSÃO CONFERIDA ANTES DE GRAVAR (o que a revisão do banco achou na 1722, fechado em 01/12).
--
-- 1. A `app_definir_profissao` mandava o valor direto ao UPDATE, que roda como dono: um
--    valor fora da lista caía no CHECK, e o PostgreSQL punha no erro e no log a linha
--    inteira de `app_user`, com o e-mail, o nome e o começo do hash da senha. O servidor
--    filtra antes, mas a função não pode depender disso: o valor é conferido aqui, antes,
--    com uma recusa que não leva a linha.
-- 2. A própria pessoa não diz a própria profissão: quem diz é quem administra a conta
--    (a técnica continua dizendo a da colega, como a `app_update_staff` já deixa).
CREATE OR REPLACE FUNCTION public.app_definir_profissao(p_user uuid, p_profissao text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE v_me uuid; v_role role_code;
        v_alvo app_user%ROWTYPE; v_tem boolean; v_casa uuid; v_prof text;
BEGIN
  v_me := app_current_user();
  v_role := app_current_role();
  IF v_me IS NULL OR coalesce(v_role::text, '') = '' THEN RAISE EXCEPTION 'sem_identidade'; END IF;
  v_prof := nullif(btrim(coalesce(p_profissao, '')), '');
  IF v_prof IS NOT NULL AND v_prof NOT IN
     ('assistente_social', 'psicologa', 'psicologo', 'psicopedagoga', 'psicopedagogo') THEN
    RAISE EXCEPTION 'profissao_invalida' USING ERRCODE = '22023';
  END IF;
  IF p_user = v_me THEN RAISE EXCEPTION 'nao_administra_a_si_mesmo'; END IF;
  SELECT * INTO v_alvo FROM app_user WHERE id = p_user FOR UPDATE;
  IF v_alvo.id IS NULL THEN RAISE EXCEPTION 'usuario_inexistente'; END IF;
  IF v_alvo.role IS DISTINCT FROM 'equipe_tecnica'::role_code THEN
    RAISE EXCEPTION 'profissao_so_da_tecnica';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM staff_role_grant
                  WHERE creator_role = v_role AND grantable_role = 'equipe_tecnica') THEN
    RAISE EXCEPTION 'cargo_nao_pode_editar:%', v_alvo.role::text;
  END IF;
  SELECT tem_casa, casa INTO v_tem, v_casa FROM app_casa_da_conta_no_alcance(p_user);
  IF v_tem AND v_casa IS NULL THEN RAISE EXCEPTION 'fora_de_escopo'; END IF;
  IF v_alvo.institution_id IS DISTINCT FROM (SELECT institution_id FROM app_user WHERE id = v_me) THEN
    RAISE EXCEPTION 'fora_de_escopo';
  END IF;

  UPDATE app_user SET profissao = v_prof, updated_at = now() WHERE id = p_user;

  INSERT INTO audit_event (actor_id, house_id, action, entity, entity_id, detail)
  VALUES (v_me, v_casa, 'staff.profissao', 'app_user', p_user,
          jsonb_build_object('antes', v_alvo.profissao, 'depois', v_prof));
  RETURN true;
END $function$;
