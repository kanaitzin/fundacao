-- O ACOMPANHANTE ESCREVE NO PERÍODO DELE (fase 375; decisão do dono em 13/12).
--
-- Quem acompanha a criança no hospital sem ser da equipe técnica, da coordenação, dos
-- líderes ou da Enfermagem escrevia no diário, na medicação do hospital e nos anexos
-- enquanto houvesse a linha dele em `hospitalization_companion`, mesmo depois de o
-- período dele acabar (`to_date` no passado). A revisão do banco da 372 achou o caso do
-- educador da casa de antes, que continuava gravando depois da transferência. Decidido:
-- o acompanhante para de escrever quando o período dele termina, e continua LENDO o que
-- acompanhou (a leitura é da `app_internacoes_cujo_diario_leio`, que não muda).
--
-- Esta função só responde quem GRAVA (as políticas de INSERT do diário, da medicação e
-- dos anexos) e quem administra os leitores autorizados; o corpo é o da 1791 com a data.
CREATE OR REPLACE FUNCTION app_pode_ver_internacao(p_id uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT coalesce((
    SELECT CASE
      WHEN coalesce(app_current_role()::text, '') IN ('equipe_tecnica','coordenador','gestor_geral',
                                  'lider_diurno','lider_noturno_geral','enfermagem')
        THEN EXISTS (SELECT 1 FROM hospitalization h
                      WHERE h.id = p_id
                        AND (h.house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
                             OR h.person_id IN (SELECT app_criancas_que_a_casa_cuida())))
      ELSE EXISTS (SELECT 1 FROM hospitalization_companion c
                     JOIN app_user u ON u.id = c.user_id AND u.active
                    WHERE c.hospitalization_id = p_id
                      AND c.user_id = app_current_user()
                      AND (c.to_date IS NULL OR c.to_date >= app_hoje()))
    END
  ), false)
$$;
