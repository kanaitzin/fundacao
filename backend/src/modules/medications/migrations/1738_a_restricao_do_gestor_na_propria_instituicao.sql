-- A MUDANÇA DE RESTRIÇÃO DO REMÉDIO, PARA O GESTOR GERAL, SÓ DA PRÓPRIA INSTITUIÇÃO
-- (revisão do banco de 01/12). O `THEN true` vira as casas dele.
DROP POLICY prestr_select ON prescription_restriction_change;
CREATE POLICY prestr_select ON prescription_restriction_change FOR SELECT TO rede_app
  USING (house_id = ANY (ARRAY(SELECT app_casas_no_alcance())));
