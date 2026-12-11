-- O SIGILO CHEGA TAMBÉM AO RELATÓRIO APROVADO (fase 371, conserto da 1776).
--
-- A 1776 marca `contem_sigilo` nos relatórios guardados que podem ter um registro de saúde
-- marcado sigiloso depois. O relatório aprovado não muda (`report_guard`, 0490): a marca
-- batia na trava, a marcação do sigilo inteira voltava erro, e a Enfermagem, a técnica ou a
-- coordenação não conseguiam marcar o registro sempre que havia um relatório aprovado
-- cobrindo aquele dia. A suíte no GitHub achou (outra ordem de suítes deixou um relatório
-- aprovado na casa); aqui ela passava por acaso.
--
-- O relatório aprovado continua sem mudar: a única troca aceita é a marca passar de falso a
-- verdadeiro, com todo o resto igual. Ela não muda o que o relatório diz, só quem o abre.
CREATE OR REPLACE FUNCTION report_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public, pg_temp
AS $$
BEGIN
  IF OLD.status = 'aprovado' AND NEW.status <> 'substituido' THEN
    IF NEW.contem_sigilo AND NOT OLD.contem_sigilo
       AND (to_jsonb(NEW) - 'contem_sigilo') = (to_jsonb(OLD) - 'contem_sigilo') THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'relatorio_aprovado_e_imutavel'
      USING ERRCODE = 'integrity_constraint_violation';
  END IF;
  RETURN NEW;
END $$;

-- A 1776 marcou só o que conseguiu: num banco com relatório aprovado e sigilo posterior, a
-- volta dela pararia na trava. A marca do que já está guardado, de novo, agora com a trava
-- aceitando a marca.
UPDATE report_document r SET contem_sigilo = true
  FROM health_confidential_change hc
 WHERE NOT r.contem_sigilo AND hc.confidential AND hc.created_at > r.created_at
   AND (r.person_id = hc.person_id
        OR (r.person_id IS NULL AND (r.house_id = hc.house_id OR r.house_id IS NULL)))
   AND (r.period_start IS NULL OR r.period_start <= (hc.created_at AT TIME ZONE app_fuso())::date
        OR EXISTS (SELECT 1 FROM health_evolution e WHERE e.id = hc.evolution_id
                    AND (e.happened_at AT TIME ZONE app_fuso())::date BETWEEN r.period_start AND coalesce(r.period_end, r.period_start))
        OR EXISTS (SELECT 1 FROM health_encounter e WHERE e.id = hc.encounter_id
                    AND (e.happened_at AT TIME ZONE app_fuso())::date BETWEEN r.period_start AND coalesce(r.period_end, r.period_start)));
