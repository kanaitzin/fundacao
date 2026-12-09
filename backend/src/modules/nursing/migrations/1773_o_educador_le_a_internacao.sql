-- O EDUCADOR LÊ A INTERNAÇÃO DA CASA (fase 369, decidido pelo dono em 09/12, item 59(b)).
--
-- Até aqui o educador só lia a internação que ele acompanhava: no perfil de uma criança que
-- passou três semanas no hospital, a aba Saúde não dizia nada a ele, e ele recebe a criança
-- de volta no plantão. Agora ele lê a internação das crianças da casa dele: o hospital, o
-- motivo, quando foi e quando voltou, e o desfecho.
--
-- O diário, a medicação do hospital e os anexos continuam com quem os lia: a Enfermagem, a
-- técnica, a coordenação, os líderes e o acompanhante. A pergunta feita ao dono foi "ver que
-- esteve internada, sem o diário", e o diário é conteúdo de saúde. Por isso as tabelas
-- filhas seguem a `app_pode_ver_internacao`, que não muda: escrever no diário também passa
-- por ela, e o educador que não acompanha continua sem escrever.
--
-- O acompanhante de OUTRA casa (1571) continua lendo a dele.
DROP POLICY int_select ON hospitalization;
CREATE POLICY int_select ON hospitalization FOR SELECT TO rede_app
  USING (
    CASE
      WHEN app_current_role() IN ('equipe_tecnica','coordenador','gestor_geral',
                                  'lider_diurno','lider_noturno_geral','enfermagem')
        THEN house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
      WHEN app_current_role() = 'educador'
        THEN house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
          OR EXISTS (SELECT 1 FROM hospitalization_companion c
                      WHERE c.hospitalization_id = hospitalization.id
                        AND c.user_id = app_current_user())
      ELSE EXISTS (SELECT 1 FROM hospitalization_companion c
                    WHERE c.hospitalization_id = hospitalization.id
                      AND c.user_id = app_current_user())
    END);
