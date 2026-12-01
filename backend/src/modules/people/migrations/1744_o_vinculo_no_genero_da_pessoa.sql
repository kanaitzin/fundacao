-- O VÍNCULO NO GÊNERO DA PESSOA (fase 330, revisão de cuidado de 01/12, correção pedida pelo
-- dono em 01/12).
--
-- O avô aparecia como *Avó ou avô*, e a tia como *Tia ou tio*. Entram os vínculos no gênero
-- (irmã, irmão, avó, avô, tia, tio); os neutros de antes continuam aceitos para o contato já
-- cadastrado. A lista é a de `people/vinculo.regra.ts`, com teste que confere as duas.
ALTER TABLE person_contact DROP CONSTRAINT person_contact_bond_check;
ALTER TABLE person_contact ADD CONSTRAINT person_contact_bond_check CHECK (bond IN (
  'genitora', 'genitor', 'irma', 'irmao_m', 'avo_f', 'avo_m', 'tia', 'tio_m',
  'padrinho', 'madrinha', 'vinculo_comunitario', 'servico_da_rede', 'outro',
  'irmao', 'avo', 'tio'));
