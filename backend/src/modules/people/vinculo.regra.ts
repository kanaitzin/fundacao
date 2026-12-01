/**
 * O VÍNCULO DO FAMILIAR (fase 92; no gênero da pessoa desde a fase 330).
 *
 * O avô aparecia como *Avô Nestor · Avó ou avô de Bruno*, e a tia como *Tia ou tio de Felipe*:
 * o vínculo é sabido quando se cadastra, e a tela o escreve no gênero da pessoa. As opções
 * neutras de antes (`irmao`, `avo`, `tio`) continuam valendo para o contato já cadastrado,
 * com o rótulo de sempre, e saem da lista de escolha: o contato novo diz Avó ou Avô.
 *
 * O vínculo diz quem é, não quem vale mais. Este arquivo não importa nada: o servidor, a
 * tela e o protótipo leem a mesma lista, e o banco repete os códigos no CHECK da
 * `person_contact.bond` (people/1744), com teste que confere os dois.
 */
export const VINCULOS_DO_CONTATO = [
  { code: 'genitora', label: 'Genitora' },
  { code: 'genitor', label: 'Genitor' },
  { code: 'irma', label: 'Irmã' },
  { code: 'irmao_m', label: 'Irmão' },
  { code: 'avo_f', label: 'Avó' },
  { code: 'avo_m', label: 'Avô' },
  { code: 'tia', label: 'Tia' },
  { code: 'tio_m', label: 'Tio' },
  { code: 'padrinho', label: 'Padrinho' },
  { code: 'madrinha', label: 'Madrinha' },
  { code: 'vinculo_comunitario', label: 'Vínculo comunitário' },
  { code: 'servico_da_rede', label: 'Serviço da rede' },
  { code: 'outro', label: 'Outro' },
];

/** Os de antes da fase 330, sem o gênero: valem para o contato já cadastrado, e não se escolhem. */
export const VINCULOS_DE_ANTES = [
  { code: 'irmao', label: 'Irmão ou irmã' },
  { code: 'avo', label: 'Avó ou avô' },
  { code: 'tio', label: 'Tia ou tio' },
];

/** Todo código que o banco aceita. */
export const TODOS_OS_VINCULOS = [...VINCULOS_DO_CONTATO, ...VINCULOS_DE_ANTES];

export function rotuloDoVinculo(bond: string, outro?: string | null): string {
  return bond === 'outro' ? (outro ?? 'Outro')
    : (TODOS_OS_VINCULOS.find((v) => v.code === bond)?.label ?? bond);
}
