-- O ENCONTRO LIDO PELO CARGO DO DIA (o que a revisão do banco achou na 1721, fechado em 01/12).
--
-- "A coordenação da casa não lê o encontro de uma coordenação" era decidido pelo cargo de
-- HOJE da pessoa: quem foi coordenação e voltou a ser educador tinha os encontros com a
-- Coordenação Geral, sobre o trabalho de coordenadora, abertos à coordenação da casa; e quem
-- foi promovido a coordenação sumia do histórico de quem já lia. A linha passa a guardar o
-- cargo da pessoa no dia do encontro (o cargo da época, 1620), e a leitura pergunta por ele.
-- O resto da regra (a conta desativada não lê, 1723) fica como está.

ALTER TABLE staff_alignment ADD COLUMN subject_role role_code;
UPDATE staff_alignment a
   SET subject_role = coalesce(
         app_user_cargo_em(a.subject_id, (a.met_on + time '12:00') AT TIME ZONE 'America/Sao_Paulo')::role_code,
         (SELECT u.role FROM app_user u WHERE u.id = a.subject_id));
ALTER TABLE staff_alignment ALTER COLUMN subject_role SET NOT NULL;
COMMENT ON COLUMN staff_alignment.subject_role IS
  'O cargo da pessoa no dia do encontro: decide se a coordenação da casa lê (não lê o encontro de uma coordenação), e não muda quando o cargo dela muda depois.';

CREATE OR REPLACE FUNCTION app_le_o_alinhamento(p_subject uuid, p_house uuid, p_autor uuid, p_cargo role_code)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT coalesce(
    EXISTS (SELECT 1 FROM app_user me WHERE me.id = app_current_user() AND me.active)
    AND (
      p_subject = app_current_user() OR p_autor = app_current_user()
      OR EXISTS (
        SELECT 1 FROM app_user me, app_user s
         WHERE me.id = app_current_user() AND me.active AND me.role = 'coordenador'
           AND s.id = p_subject AND s.institution_id = me.institution_id
           AND (me.todas_as_casas
                OR (p_house IS NOT NULL AND p_house IN (SELECT app_user_house_ids())
                    AND p_cargo IS DISTINCT FROM 'coordenador'::role_code)))),
    false)
$$;
REVOKE ALL ON FUNCTION app_le_o_alinhamento(uuid, uuid, uuid, role_code) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_le_o_alinhamento(uuid, uuid, uuid, role_code) TO rede_app;

DROP POLICY salign_select ON staff_alignment;
CREATE POLICY salign_select ON staff_alignment FOR SELECT TO rede_app
  USING (app_le_o_alinhamento(subject_id, house_id, written_by, subject_role));
DROP FUNCTION app_le_o_alinhamento(uuid, uuid, uuid);

-- O registro grava o cargo da pessoa no dia do encontro.
CREATE OR REPLACE FUNCTION public.app_registrar_alinhamento(p_subject uuid, p_periodicidade text, p_dia date, p_positivos text, p_melhorar text, p_combinados text, p_proximo date)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
DECLARE
  v_dia   date := coalesce(p_dia, app_hoje());
  v_house uuid;
  v_inst  uuid;
  v_cargo role_code;
  v_id    uuid;
BEGIN
  IF NOT coalesce(app_alinha_com(p_subject), false) THEN
    RAISE EXCEPTION 'alinhamento_sem_alcance' USING ERRCODE = '42501';
  END IF;
  IF p_periodicidade IS NULL OR p_periodicidade NOT IN ('mensal', 'trimestral', 'semestral', 'anual') THEN
    RAISE EXCEPTION 'alinhamento_sem_periodicidade' USING ERRCODE = '22023';
  END IF;
  IF v_dia > app_hoje() THEN
    RAISE EXCEPTION 'alinhamento_no_futuro' USING ERRCODE = '22023';
  END IF;
  IF length(btrim(coalesce(p_positivos, ''))) < 10 THEN
    RAISE EXCEPTION 'alinhamento_sem_positivos' USING ERRCODE = '22023';
  END IF;
  IF p_proximo IS NOT NULL AND p_proximo <= v_dia THEN
    RAISE EXCEPTION 'alinhamento_proximo_antes' USING ERRCODE = '22023';
  END IF;

  SELECT u.institution_id,
         coalesce(app_user_cargo_em(u.id, (v_dia + time '12:00') AT TIME ZONE 'America/Sao_Paulo')::role_code, u.role)
    INTO v_inst, v_cargo FROM app_user u WHERE u.id = p_subject;
  SELECT a.house_id INTO v_house
    FROM user_house_assignment a
   WHERE a.user_id = p_subject AND a.valid_to IS NULL
   ORDER BY (a.house_id IN (SELECT app_user_house_ids())) DESC, a.valid_from
   LIMIT 1;

  INSERT INTO staff_alignment (institution_id, subject_id, subject_role, house_id, periodicity, met_on,
                               positives, to_improve, agreements, next_on, written_by)
  VALUES (v_inst, p_subject, v_cargo, v_house, p_periodicidade, v_dia, btrim(p_positivos),
          nullif(btrim(coalesce(p_melhorar, '')), ''), nullif(btrim(coalesce(p_combinados, '')), ''),
          p_proximo, app_current_user())
  RETURNING id INTO v_id;
  RETURN v_id;
END $function$;
