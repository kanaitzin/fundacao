-- ============================================================
-- QUEM DISPENSOU FICA ESCRITO (fase 404)
-- ============================================================
-- Da revisão do banco de 23/12 sobre a 1809: o item dispensado e trazido depois perdia quem o
-- dispensou e quando; a casa de onde a criança já saiu ainda decidia o item antigo; e o FORCE
-- recusaria a própria cópia com um dono do banco que não seja superusuário.
-- ============================================================

ALTER TABLE routine_from_transfer
  ADD COLUMN dismissed_at timestamptz,
  ADD COLUMN dismissed_by uuid REFERENCES app_user(id),
  ADD CONSTRAINT ck_rotina_que_chegou_dispensa CHECK ((dismissed_at IS NULL) = (dismissed_by IS NULL));
CREATE INDEX ix_rotina_que_chegou_dispensou ON routine_from_transfer (dismissed_by);
UPDATE routine_from_transfer SET dismissed_at = decided_at, dismissed_by = decided_by
 WHERE decision = 'dispensado';
ALTER TABLE routine_from_transfer NO FORCE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION app_decide_a_rotina_que_chegou(p_id uuid, p_item uuid)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE f routine_from_transfer;
BEGIN
  SELECT * INTO f FROM routine_from_transfer WHERE id = p_id FOR UPDATE;
  IF f.id IS NULL OR NOT app_house_in_scope(f.to_house_id) THEN
    RAISE EXCEPTION 'item_que_chegou_inexistente' USING ERRCODE = 'no_data_found';
  END IF;
  IF coalesce(app_current_role()::text, '') NOT IN ('equipe_tecnica', 'coordenador') THEN
    RAISE EXCEPTION 'sem_permissao_rotina' USING ERRCODE = 'insufficient_privilege';
  END IF;
  -- O que chegou numa passagem de antes não se decide mais: a criança saiu, ou voltou com outra lista.
  IF NOT EXISTS (SELECT 1 FROM house_stay s
                  WHERE s.person_id = f.person_id AND s.house_id = f.to_house_id
                    AND s.status = 'ativa' AND f.arrived_at >= s.started_at) THEN
    RAISE EXCEPTION 'item_que_chegou_inexistente' USING ERRCODE = 'no_data_found';
  END IF;
  IF f.decision = 'entrou' OR (f.decision = 'dispensado' AND p_item IS NULL) THEN
    RAISE EXCEPTION 'item_que_chegou_ja_decidido' USING ERRCODE = 'check_violation';
  END IF;
  IF p_item IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM routine_item ri
     WHERE ri.id = p_item AND ri.house_id = f.to_house_id AND ri.person_id = f.person_id) THEN
    RAISE EXCEPTION 'item_de_outra_crianca' USING ERRCODE = 'check_violation';
  END IF;
  UPDATE routine_from_transfer
     SET decision = CASE WHEN p_item IS NULL THEN 'dispensado' ELSE 'entrou' END,
         routine_item_id = p_item, decided_at = now(), decided_by = app_current_user(),
         dismissed_at = CASE WHEN p_item IS NULL THEN now() ELSE dismissed_at END,
         dismissed_by = CASE WHEN p_item IS NULL THEN app_current_user() ELSE dismissed_by END
   WHERE id = f.id;
  RETURN f.to_house_id;
END $$;
