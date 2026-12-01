-- A LINHA DA ATA, PARA O GESTOR GERAL, SÓ DA PRÓPRIA INSTITUIÇÃO (revisão do banco de 01/12).
-- O `THEN true` vira as casas dele, que o `app_casas_no_alcance` já devolve.
DROP POLICY note_select ON ata_note;
CREATE POLICY note_select ON ata_note FOR SELECT TO rede_app
  USING (house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
         AND ((NOT restricted) OR app_le_ata_restrita() OR app_tem_liberacao_da_ata(ata_id)));
