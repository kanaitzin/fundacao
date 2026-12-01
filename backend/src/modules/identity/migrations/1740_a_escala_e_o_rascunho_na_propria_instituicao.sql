-- A ESCALA E O RASCUNHO NA PRÓPRIA INSTITUIÇÃO (fase 328, o que a suíte achou na 1736).
--
-- O gatilho da 1729 serve à escala (`shift_assignment`, que tem `house_id`) e ao rascunho do
-- mês (`shift_draft_item`, que chega à casa pelo `draft_id`). A 1736 leu `NEW.house_id` nos
-- dois, e todo rascunho dava erro. A casa do rascunho sai do próprio rascunho.
CREATE OR REPLACE FUNCTION public.app_escala_so_de_quem_cuida()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE v_casa uuid;
BEGIN
  IF EXISTS (SELECT 1 FROM app_user u WHERE u.id = NEW.user_id AND u.role::text IN ('cozinha', 'portaria')) THEN
    RAISE EXCEPTION 'escala: a cozinha e a portaria não entram na escala de plantão. Elas veem a própria tela ao entrar, e a equipe da casa imprime o que precisarem.'
      USING ERRCODE = 'check_violation';
  END IF;
  IF TG_TABLE_NAME = 'shift_draft_item' THEN
    SELECT d.house_id INTO v_casa FROM shift_draft d WHERE d.id = NEW.draft_id;
  ELSE
    v_casa := NEW.house_id;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM app_user u JOIN house h ON h.id = v_casa
                  WHERE u.id = NEW.user_id AND u.institution_id = h.institution_id) THEN
    RAISE EXCEPTION 'escala: esta pessoa não é da instituição da casa.'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $function$;
