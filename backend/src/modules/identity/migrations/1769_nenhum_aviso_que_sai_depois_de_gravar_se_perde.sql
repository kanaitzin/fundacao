-- ============================================================================
-- 1769 · NENHUM AVISO QUE SAI DEPOIS DE GRAVAR SE PERDE (fase 365)
--
-- A 1767 e a 1768 guardaram o aviso da ocorrência. Os outros avisos que saem
-- depois de uma gravação (a dose que não foi dada, a internação, o conflito da
-- fila, a pendência da ATA, a espera no portão, o relato pedido, os prazos do
-- relógio) e a cópia do documento fechado continuavam indo só pelo barramento,
-- que é do processo: o ouvinte que falha (o banco que recusa por um instante, a
-- conexão que cai) levava o aviso junto, e só o log sabia.
--
-- Aqui o barramento guarda o evento ANTES de entregar, marca quando ele saiu, e
-- a varredura do servidor entrega de novo o que ficou. Vale para os três
-- eventos que têm ouvinte: o escalonamento, o aviso direto e o documento
-- fechado. Entregar de novo não repete (notifications/1770): o escalonamento é
-- único pela entidade, pelo nível e pelo DIA DO EVENTO, e não pelo dia da
-- entrega; o aviso direto é único pelo identificador do evento; e o documento
-- fechado é único por versão no arquivo. A entrega original fica reservada por
-- cinco minutos, e a varredura espera a reserva vencer.
--
-- O que fica: o nome do evento e o corpo (os identificadores, o título e o
-- texto do aviso, que pode ter o nome da criança, como o aviso da receita que
-- vence: o mesmo texto que vai para a caixa de quem recebe) até sair; depois,
-- só o metadado: quando saiu, quantas vezes tentou, ou quando a varredura
-- desistiu. As linhas ficam, como as da fila do aviso no celular.
--
-- Quem escreve e lê é só o servidor, sem identidade: numa transação de usuário
-- as três funções recusam.
-- ============================================================================

CREATE TABLE IF NOT EXISTS evento_a_sair (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome          text NOT NULL CHECK (nome IN ('escalation.requested', 'notice.requested', 'document.closed')),
  corpo         jsonb CHECK (corpo IS NULL OR octet_length(corpo::text) <= 65536),
  house_id      uuid REFERENCES house(id),
  actor_id      uuid REFERENCES app_user(id),
  criado_em     timestamptz NOT NULL DEFAULT clock_timestamp(),
  saiu_em       timestamptz,
  tentativas    integer NOT NULL DEFAULT 0,
  reservado_ate timestamptz,
  desistido_em  timestamptz,
  CHECK (saiu_em IS NULL OR corpo IS NULL)
);
COMMENT ON TABLE evento_a_sair IS
  'Os eventos do barramento que têm ouvinte, guardados antes da entrega (fase 365). Saiu: o corpo é apagado e fica só o metadado. Não saiu: a varredura do servidor entrega de novo, até três dias.';
COMMENT ON COLUMN evento_a_sair.corpo IS
  'O que o ouvinte recebe: identificadores, o título e o texto do aviso, o mesmo que vai para a caixa de quem recebe. Vira NULL quando o evento sai, ou quando a varredura desiste.';

CREATE INDEX IF NOT EXISTS ix_evento_a_sair_aberto ON evento_a_sair (criado_em)
  WHERE saiu_em IS NULL AND desistido_em IS NULL;
CREATE INDEX IF NOT EXISTS ix_evento_a_sair_casa ON evento_a_sair (house_id);
CREATE INDEX IF NOT EXISTS ix_evento_a_sair_autor ON evento_a_sair (actor_id);

ALTER TABLE evento_a_sair ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON evento_a_sair FROM PUBLIC;
REVOKE ALL ON evento_a_sair FROM rede_app;

-- Guardar, antes de entregar.
CREATE OR REPLACE FUNCTION app_guardar_evento(p_nome text, p_corpo jsonb, p_casa uuid, p_autor uuid)
RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE v_id uuid;
BEGIN
  IF app_current_user() IS NOT NULL THEN
    RAISE EXCEPTION 'so_o_servidor' USING ERRCODE = 'insufficient_privilege';
  END IF;
  /* A entrega de agora fica reservada por cinco minutos: a varredura não a pega no meio. */
  INSERT INTO evento_a_sair (nome, corpo, house_id, actor_id, reservado_ate)
  VALUES (p_nome, coalesce(p_corpo, '{}'::jsonb), p_casa, p_autor, clock_timestamp() + interval '5 minutes')
  RETURNING id INTO v_id;
  RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION app_guardar_evento(text, jsonb, uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_guardar_evento(text, jsonb, uuid, uuid) TO rede_app;

-- Saiu: o corpo vai embora, fica o metadado.
CREATE OR REPLACE FUNCTION app_evento_saiu(p_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF app_current_user() IS NOT NULL THEN
    RAISE EXCEPTION 'so_o_servidor' USING ERRCODE = 'insufficient_privilege';
  END IF;
  UPDATE evento_a_sair
     SET saiu_em = coalesce(saiu_em, clock_timestamp()), corpo = NULL, reservado_ate = NULL
   WHERE id = p_id AND desistido_em IS NULL;
END $$;
REVOKE ALL ON FUNCTION app_evento_saiu(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_evento_saiu(uuid) TO rede_app;

-- A varredura: desiste do que passou de três dias (o corpo vai embora também) e
-- reserva o que espera há mais de p_segundos, para outra varredura, de outro
-- processo, não pegar o mesmo evento. A reserva cresce a cada tentativa (cinco
-- minutos, depois o dobro, até uma hora), e quem tentou menos vem primeiro: o
-- evento que sempre falha não prende os outros na frente da fila.
CREATE OR REPLACE FUNCTION app_eventos_por_reenviar(p_segundos integer)
RETURNS TABLE (id uuid, nome text, corpo jsonb, house_id uuid, actor_id uuid,
               criado_em timestamptz, abandonado boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF app_current_user() IS NOT NULL THEN
    RAISE EXCEPTION 'so_o_servidor' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN QUERY
    WITH desistiu AS (
      UPDATE evento_a_sair e SET desistido_em = clock_timestamp(), corpo = NULL, reservado_ate = NULL
       WHERE e.saiu_em IS NULL AND e.desistido_em IS NULL
         AND e.criado_em <= clock_timestamp() - interval '3 days'
      RETURNING e.id, e.nome, e.house_id, e.actor_id, e.criado_em
    ), vez AS (
      UPDATE evento_a_sair e
         SET tentativas = e.tentativas + 1,
             reservado_ate = clock_timestamp()
               + greatest(interval '5 minutes', least(interval '1 minute' * power(2, least(e.tentativas, 7)), interval '1 hour'))
       WHERE e.id IN (
               SELECT a.id FROM evento_a_sair a
                WHERE a.saiu_em IS NULL AND a.desistido_em IS NULL
                  AND (a.reservado_ate IS NULL OR a.reservado_ate < clock_timestamp())
                  AND a.criado_em < clock_timestamp() - make_interval(secs => greatest(p_segundos, 30))
                  AND a.criado_em > clock_timestamp() - interval '3 days'
                ORDER BY a.tentativas, a.criado_em
                LIMIT 200
                FOR UPDATE SKIP LOCKED)
      RETURNING e.id, e.nome, e.corpo, e.house_id, e.actor_id, e.criado_em
    )
    SELECT v.id, v.nome, v.corpo, v.house_id, v.actor_id, v.criado_em, false FROM vez v
    UNION ALL
    SELECT d.id, d.nome, NULL::jsonb, d.house_id, d.actor_id, d.criado_em, true FROM desistiu d;
END $$;
REVOKE ALL ON FUNCTION app_eventos_por_reenviar(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_eventos_por_reenviar(integer) TO rede_app;
