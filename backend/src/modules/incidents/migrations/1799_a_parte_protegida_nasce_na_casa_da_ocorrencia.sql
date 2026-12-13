-- A PARTE PROTEGIDA NASCE NA CASA DA OCORRÊNCIA (fase 375; achado da revisão do banco da 1796).
--
-- A gravação da fala espontânea e dos sinais (`incident_protected`) conferia o autor e a casa
-- da linha, mas não que a casa da linha é a da ocorrência: quem alcança duas casas gravava a
-- parte protegida da ocorrência de uma com a casa da outra, e a outra casa passava a lê-la.
-- A síntese já conferia (1700). E as leituras da 1796 voltam restritas ao papel da aplicação.
DROP POLICY IF EXISTS iprot_insert ON incident_protected;
CREATE POLICY iprot_insert ON incident_protected FOR INSERT TO rede_app WITH CHECK (
  author_id = app_current_user()
  AND house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
  AND EXISTS (SELECT 1 FROM incident i
               WHERE i.id = incident_protected.incident_id
                 AND i.house_id = incident_protected.house_id));

ALTER POLICY iprot_select ON incident_protected TO rede_app;
ALTER POLICY isyn_select ON incident_synthesis TO rede_app;
