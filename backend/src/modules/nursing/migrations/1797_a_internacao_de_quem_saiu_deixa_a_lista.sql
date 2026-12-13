-- A INTERNAÇÃO ABERTA DE QUEM FOI PARA OUTRA CASA DEIXA A LISTA DA CASA DE ANTES (fase 375,
-- decisão do dono em 13/12).
--
-- A lista das internações da casa perguntava pela estadia ativa da criança em outra casa, e o
-- RLS da `house_stay` esconde de quem é da casa de antes a estadia da casa nova: a pergunta
-- respondia sempre não, e a internação ficava nas duas listas. Esta função responde só sim ou
-- não, sobre uma internação de uma casa que quem pergunta alcança.

CREATE OR REPLACE FUNCTION app_internacao_foi_com_a_crianca(p_internacao uuid, p_casa uuid)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
  SELECT coalesce(
    app_house_in_scope(p_casa)
    AND EXISTS (
      SELECT 1 FROM hospitalization h
        JOIN house_stay s ON s.person_id = h.person_id AND s.status = 'ativa'
       WHERE h.id = p_internacao AND h.house_id = p_casa AND h.status = 'em_andamento'
         AND s.house_id <> p_casa),
    false)
$$;
REVOKE ALL ON FUNCTION app_internacao_foi_com_a_crianca(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_internacao_foi_com_a_crianca(uuid, uuid) TO rede_app;
