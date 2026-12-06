-- =============================================================================
-- 1766 — O IDENTIFICADOR DA FILA NA OCORRÊNCIA É DE QUEM ABRIU (fase 358)
--
-- Desde a 358 a ocorrência sobe pela fila do aparelho, e o `client_op_id` que já
-- existia (0320) era único na instituição inteira: o de outra pessoa colidia, a
-- ocorrência de quem envia era respondida como "já registrada" e sumia do
-- aparelho, e quem soubesse o identificador de outra pessoa descobria se ele
-- existia, até em outra casa (as duas revisões da 358). Único por quem abriu, a
-- colisão só acontece com a própria ocorrência, que é o reenvio.
-- =============================================================================

ALTER TABLE incident DROP CONSTRAINT IF EXISTS incident_client_op_id_key;
CREATE UNIQUE INDEX IF NOT EXISTS uq_incident_autor_client_op ON incident (opened_by, client_op_id)
  WHERE client_op_id IS NOT NULL;
