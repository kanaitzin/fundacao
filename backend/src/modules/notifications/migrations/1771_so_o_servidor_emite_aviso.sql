-- ============================================================================
-- 1771 · SÓ O SERVIDOR EMITE AVISO (fase 366)
--
-- As duas funções que escrevem na caixa de quem recebe (`app_emit_notification`,
-- `app_emit_escalation`) são SECURITY DEFINER e o papel da aplicação as executa.
-- Quem as chama de verdade é só o ouvinte do barramento, pela conexão sem
-- identidade; mas nada impedia uma transação de usuário de chamá-las, e com
-- isso escrever um aviso na caixa de outra pessoa, de outra casa, com o título
-- que quisesse. A revisão do banco da 1769 achou: o comentário dizia que a fila
-- seguia a convenção delas, e elas não tinham a guarda.
--
-- Agora recusam quando há identidade, como as da fila (1769) e a varredura da
-- ocorrência (1768). O corpo é o da 1770, com a guarda no começo.
-- ============================================================================

CREATE OR REPLACE FUNCTION app_emit_notification(
  p_user uuid, p_house uuid, p_title text, p_body text, p_priority text,
  p_entity text, p_entity_id uuid, p_evento uuid DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_id uuid;
BEGIN
  /* Só o servidor, sem identidade (1771): numa transação de usuário, ninguém escreve
     aviso na caixa de outra pessoa nem escalonamento em nome do sistema. */
  IF app_current_user() IS NOT NULL THEN
    RAISE EXCEPTION 'so_o_servidor' USING ERRCODE = 'insufficient_privilege';
  END IF;
  INSERT INTO notification (user_id, house_id, safe_title, title, body, priority, entity, entity_id, evento_id)
  VALUES (p_user, p_house, 'Há uma pendência na Rede Acolher', p_title, p_body,
          coalesce(p_priority,'normal'), p_entity, p_entity_id, p_evento)
  ON CONFLICT (evento_id) WHERE evento_id IS NOT NULL DO NOTHING
  RETURNING id INTO v_id;
  IF v_id IS NULL AND p_evento IS NOT NULL THEN
    SELECT n.id INTO v_id FROM notification n WHERE n.evento_id = p_evento;
  END IF;
  RETURN v_id;
END $$;

CREATE OR REPLACE FUNCTION app_emit_escalation(
  p_house uuid, p_entity text, p_entity_id uuid, p_level text, p_reason text,
  p_title text, p_body text, p_priority text, p_group_key text, p_quando timestamptz DEFAULT NULL
) RETURNS integer
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_n integer := 0; v_user uuid;
BEGIN
  /* Só o servidor, sem identidade (1771): numa transação de usuário, ninguém escreve
     aviso na caixa de outra pessoa nem escalonamento em nome do sistema. */
  IF app_current_user() IS NOT NULL THEN
    RAISE EXCEPTION 'so_o_servidor' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM escalation_level WHERE level = p_level) THEN
    RAISE EXCEPTION 'nivel_escalonamento_desconhecido:%', p_level;
  END IF;

  /* O dia da chave é o do evento (fase 365): entregar de novo depois da meia-noite não repete.
     Um instante no futuro não vale: fica o de agora. */
  INSERT INTO escalation (house_id, entity, entity_id, level, reason, at)
  VALUES (p_house, p_entity, p_entity_id, p_level, p_reason,
          CASE WHEN p_quando IS NULL OR p_quando > clock_timestamp() THEN now() ELSE p_quando END)
  ON CONFLICT (entity, entity_id, level, on_date) DO NOTHING;
  GET DIAGNOSTICS v_n = ROW_COUNT;
  IF v_n = 0 THEN RETURN 0; END IF;   -- já escalonado naquele dia: idempotente no dia

  v_n := 0;
  FOR v_user IN SELECT t.user_id FROM app_escalation_targets(p_house, p_level) t LOOP
    INSERT INTO notification (user_id, house_id, safe_title, title, body, priority, entity, entity_id, group_key)
    VALUES (v_user, p_house, 'Há uma pendência na Rede Acolher', p_title, p_body,
            coalesce(p_priority,'normal'), p_entity, p_entity_id, p_group_key)
    ON CONFLICT (user_id, group_key) WHERE group_key IS NOT NULL AND read_at IS NULL
    DO UPDATE SET title = EXCLUDED.title, body = EXCLUDED.body, created_at = now();
    v_n := v_n + 1;
  END LOOP;
  RETURN v_n;
END $$;

REVOKE ALL ON FUNCTION app_emit_notification(uuid, uuid, text, text, text, text, uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_emit_notification(uuid, uuid, text, text, text, text, uuid, uuid) TO rede_app;
REVOKE ALL ON FUNCTION app_emit_escalation(uuid, text, uuid, text, text, text, text, text, text, timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_emit_escalation(uuid, text, uuid, text, text, text, text, text, text, timestamptz) TO rede_app;
