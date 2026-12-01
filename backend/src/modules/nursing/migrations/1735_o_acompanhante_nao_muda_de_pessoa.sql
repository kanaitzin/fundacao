-- O ACOMPANHANTE NÃO MUDA DE PESSOA (revisão do banco de 01/12 sobre a 1725).
--
-- A 1725 recusava a cozinha e a portaria como acompanhante só no INSERT. O papel da
-- aplicação tinha UPDATE em todas as colunas de `hospitalization_companion`, e a
-- coordenação trocava o `user_id` de um acompanhante para a cozinha, que passava a ler a
-- internação (provado num banco à parte). O servidor só muda o `to_date`; o banco passa a
-- deixar só isso, e o gatilho confere também a troca de pessoa.
REVOKE UPDATE ON hospitalization_companion FROM rede_app;
GRANT UPDATE (to_date) ON hospitalization_companion TO rede_app;

DROP TRIGGER trg_acompanhante_acompanha_crianca ON hospitalization_companion;
CREATE TRIGGER trg_acompanhante_acompanha_crianca
  BEFORE INSERT OR UPDATE OF user_id ON hospitalization_companion
  FOR EACH ROW EXECUTE FUNCTION app_acompanhante_acompanha_crianca();

-- A conta desativada não lê a internação como acompanhante (a regra da 1717/1718: conta
-- desativada não faz nada). Até quando o ex-acompanhante lê depois do fim é pergunta à Fundação.
CREATE OR REPLACE FUNCTION public.app_pode_ver_internacao(p_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public', 'pg_temp'
AS $function$
  SELECT coalesce((
SELECT
    CASE
      WHEN app_current_role() IN ('equipe_tecnica','coordenador','gestor_geral',
                                  'lider_diurno','lider_noturno_geral','enfermagem')
        THEN EXISTS (SELECT 1 FROM hospitalization h
                      WHERE h.id = p_id AND app_house_in_scope(h.house_id))
      ELSE EXISTS (SELECT 1 FROM hospitalization_companion c
                     JOIN app_user u ON u.id = c.user_id AND u.active
                    WHERE c.hospitalization_id = p_id
                      AND c.user_id = app_current_user())
    END
  ), false)
$function$;
