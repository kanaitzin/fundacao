-- A HISTÓRIA DA CRIANÇA FICA COM QUEM A GERA (fase 369).
--
-- O relatório "História da criança em ordem de data" traz o que foi trabalhado em cada
-- atendimento da equipe técnica, que só a técnica, a coordenação e a gestão leem (fase 218).
-- O relatório fica guardado em `report_document`, e a Enfermagem lê os relatórios guardados:
-- sem esta linha, ela leria pelo relatório o que não lê no perfil. Os outros tipos continuam
-- como estavam.
ALTER POLICY rep_select ON report_document USING (
  ((house_id IS NULL) OR (house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))))
  AND ((person_id IS NULL) OR (person_id IN (SELECT app_pessoas_no_alcance())))
  AND ((kind <> 'beneficios') OR (app_current_role() = ANY (ARRAY['coordenador'::role_code, 'gestor_geral'::role_code])))
  AND ((kind <> 'historia') OR (app_current_role() = ANY (ARRAY['equipe_tecnica'::role_code, 'coordenador'::role_code, 'gestor_geral'::role_code])))
  AND (app_current_role() = ANY (ARRAY['equipe_tecnica'::role_code, 'coordenador'::role_code, 'gestor_geral'::role_code, 'enfermagem'::role_code]))
);

-- E o tipo novo entra na lista dos tipos de relatório.
ALTER TABLE report_document DROP CONSTRAINT report_document_kind_check;
ALTER TABLE report_document ADD CONSTRAINT report_document_kind_check CHECK (kind = ANY (ARRAY[
  'diario', 'semanal', 'mensal', 'periodo', 'individual', 'medicamentos', 'atividades',
  'ocorrencias', 'reuniao_tecnica', 'audiencia', 'judiciario', 'mensal_da_casa',
  'atas_consolidadas', 'alimentacao', 'historico', 'saude', 'beneficios', 'desenvolvimento',
  'historia']));
