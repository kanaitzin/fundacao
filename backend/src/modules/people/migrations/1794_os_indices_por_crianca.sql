-- OS ÍNDICES POR CRIANÇA (fase 373, a revisão do banco da fase 372). O porquê está na identity/1790.

CREATE INDEX IF NOT EXISTS ix_convivencia_pessoa ON family_stay (person_id);
CREATE INDEX IF NOT EXISTS ix_outing_pessoa ON outing_permission (person_id);
