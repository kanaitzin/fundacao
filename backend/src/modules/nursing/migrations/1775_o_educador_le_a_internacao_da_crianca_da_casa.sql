-- O EDUCADOR LÊ A INTERNAÇÃO DAS CRIANÇAS QUE ESTÃO NA CASA DELE (fase 370, revisão do banco
-- sobre a 1773).
--
-- A 1773 filtrava pela casa da internação. Depois de uma transferência, o educador da casa de
-- antes continuava lendo o hospital e o motivo de uma criança que não cuida mais, para sempre,
-- e o da casa nova não lia nada. A decisão do dono (09/12) foi "as crianças da casa dele":
-- agora vale a internação feita na casa dele, de uma criança que está na casa dele hoje.
--
-- Se o educador da casa nova deve ler também a internação que a criança teve na casa de antes
-- fica com o dono (a técnica e a coordenação da casa nova também não a leem hoje).
--
-- O resto da 1773 não muda: o diário, a medicação e os anexos seguem a
-- `app_pode_ver_internacao`, e o acompanhante lê a dele.
DROP POLICY int_select ON hospitalization;
CREATE POLICY int_select ON hospitalization FOR SELECT TO rede_app
  USING (
    CASE
      WHEN app_current_role() IN ('equipe_tecnica','coordenador','gestor_geral',
                                  'lider_diurno','lider_noturno_geral','enfermagem')
        THEN house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
      WHEN app_current_role() = 'educador'
        THEN (house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
              AND person_id IN (SELECT app_pessoas_no_alcance()))
          OR EXISTS (SELECT 1 FROM hospitalization_companion c
                      WHERE c.hospitalization_id = hospitalization.id
                        AND c.user_id = app_current_user())
      ELSE EXISTS (SELECT 1 FROM hospitalization_companion c
                    WHERE c.hospitalization_id = hospitalization.id
                      AND c.user_id = app_current_user())
    END);
