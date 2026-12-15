import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';

/*
 * O SERVIDOR DE MENTIRA DE UMA CASA, COMO TEXTO (fase 384). Até a 383 ele era um arquivo
 * só, o `mock-casa.ts`; desde a 384 as rotas moram em `rotas-da-casa/`, um arquivo por
 * assunto. O teste que lê o protótipo como texto lê os dois: o `mock-casa.ts` primeiro e as
 * rotas depois, na ordem do nome.
 */
const FRONT = join(__dirname, '..', '..', '..', 'frontend', 'src');

export const ARQUIVOS_DO_SERVIDOR_DE_MENTIRA: string[] = [
  join(FRONT, 'mock-casa.ts'),
  ...readdirSync(join(FRONT, 'rotas-da-casa')).filter((f) => f.endsWith('.ts')).sort()
    .map((f) => join(FRONT, 'rotas-da-casa', f)),
];

export function lerOServidorDeMentira(): string {
  return ARQUIVOS_DO_SERVIDOR_DE_MENTIRA.map((p) => readFileSync(p, 'utf8')).join('\n');
}
