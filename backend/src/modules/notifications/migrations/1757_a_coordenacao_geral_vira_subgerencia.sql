-- A COORDENAÇÃO GERAL PASSA A SE CHAMAR SUBGERÊNCIA (fase 350, pedido do dono em 05/12).
--
-- Só o nome muda: o cargo continua sendo coordenador com a marca todas_as_casas
-- (1634), com as mesmas permissões. O nível de escalonamento tem a descrição
-- escrita em texto, que é o único lugar do banco onde o nome aparece fora de
-- comentário.

UPDATE escalation_level
   SET descricao = 'Subgerência: só os graves das oito casas (decisão de 28/09)'
 WHERE level = 'coordenacao_geral';
