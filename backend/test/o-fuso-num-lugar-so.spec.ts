/**
 * O FUSO NUM LUGAR SÓ (fase 339; o item 4 do relato da 332).
 *
 * O `-03:00` estava escrito à mão 101 vezes no servidor, na tela e no protótipo: a hora
 * digitada na Portaria, na internação e na ocorrência, o meio-dia de uma data no papel e na
 * tela, o horário de demonstração. Hoje é verdade, porque o Brasil não tem horário de verão
 * desde 2019; se ele voltar por decreto, como já voltou antes, cada um desses lugares erraria
 * uma hora, e a hora errada da ocorrência vai para o relatório.
 *
 * A conta mora no `kernel/common/tempo.ts` (`isoNaInstituicao`, `isoDoCampo`), medida pelo fuso,
 * e é lida pelo servidor, pela tela e pelo protótipo. O que se cobra aqui:
 *  - que ela devolve o mesmo texto que estava escrito à mão, nos dias de hoje;
 *  - que num dia de horário de verão (dezembro de 2018) ela diz -02:00, e o `-03:00` erraria;
 *  - que nenhum arquivo do sistema escreve o deslocamento à mão;
 *  - que toda caixa de data e hora lê e escreve pela hora de Porto Alegre. Cinco das doze liam
 *    pelo fuso do aparelho (`new Date(campo)`), as outras pelo `-03:00`: no tablet da casa as
 *    duas davam o mesmo, e no aparelho com o fuso trocado a hora da urgência, do episódio e da
 *    saída com a família ia errada.
 *
 * As suítes e a simulação continuam com datas fixas de 2026 escritas com `-03:00`: ali o
 * deslocamento é o dado do teste, e não uma conta do sistema.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { campoDoInstante, instanteNaInstituicao, isoDoCampo, isoNaInstituicao } from '../src/kernel/common/tempo';

const RAIZ = join(__dirname, '..', '..');
const ONDE_MORA = join('backend', 'src', 'kernel', 'common', 'tempo.ts');

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (n === 'node_modules' || n === 'dist') return [];
    return statSync(p).isDirectory() ? arquivos(p) : /\.(ts|tsx|mjs|js|sql)$/.test(n) ? [p] : [];
  });
}

describe('O fuso num lugar só', () => {
  it('devolve o mesmo texto que estava escrito à mão, nos dias de hoje', () => {
    expect(isoNaInstituicao('2026-12-02', '23:04')).toBe('2026-12-02T23:04:00-03:00');
    expect(isoNaInstituicao('2026-02-28')).toBe('2026-02-28T12:00:00-03:00');
    expect(isoNaInstituicao('2026-06-12T10:00:00Z', '4:5')).toBe('2026-06-12T04:05:00-03:00');
    expect(instanteNaInstituicao('2026-02-28', '23:55').toISOString()).toBe('2026-03-01T02:55:00.000Z');
  });

  it('o campo de data e hora é lido como hora de Porto Alegre, e vazio continua vazio', () => {
    expect(isoDoCampo('2026-12-02T07:15')).toBe('2026-12-02T07:15:00-03:00');
    expect(isoDoCampo('')).toBe('');
    /* E a caixa escreve o instante na mesma hora em que vai lê-lo. */
    expect(campoDoInstante('2026-03-01T02:55:00Z')).toBe('2026-02-28T23:55');
    expect(campoDoInstante('2018-12-02T01:00:00Z')).toBe('2018-12-01T23:00');
    for (const v of ['2026-12-02T00:00', '2026-12-02T23:59', '2018-12-01T23:00']) {
      expect(campoDoInstante(isoDoCampo(v))).toBe(v);
    }
  });

  it('no horário de verão, a conta diz -02:00, e o -03:00 escrito à mão erraria uma hora', () => {
    /* Em 1º de dezembro de 2018 Porto Alegre estava no horário de verão. */
    expect(isoNaInstituicao('2018-12-01', '23:00')).toBe('2018-12-01T23:00:00-02:00');
    const certo = instanteNaInstituicao('2018-12-01', '23:00').getTime();
    const aMao = new Date('2018-12-01T23:00:00-03:00').getTime();
    expect(aMao - certo).toBe(3_600_000);
    /* E o mesmo dia de 2019, já sem horário de verão, volta a -03:00. */
    expect(isoNaInstituicao('2019-12-01', '23:00')).toBe('2019-12-01T23:00:00-03:00');
  });

  it('nenhum arquivo do sistema escreve o deslocamento à mão', () => {
    const achados: string[] = [];
    for (const base of [join(RAIZ, 'backend', 'src'), join(RAIZ, 'frontend', 'src')]) {
      for (const f of arquivos(base)) {
        const rel = relative(RAIZ, f);
        if (rel === ONDE_MORA) continue;
        readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
          if (/[-+]0[23]:00\b/.test(l) && !/^\s*(\*|\/\/)/.test(l)) achados.push(`${rel}:${i + 1}: ${l.trim().slice(0, 120)}`);
        });
      }
    }
    expect(achados).toEqual([]);
  });

  it('toda caixa de data e hora lê pela hora de Porto Alegre, e nenhuma tela pergunta o fuso ao aparelho', () => {
    const telas = arquivos(join(RAIZ, 'frontend', 'src'));
    const semAConta: string[] = [];
    for (const f of telas) {
      const t = readFileSync(f, 'utf8');
      const rel = relative(RAIZ, f);
      if (/getTimezoneOffset/.test(t)) semAConta.push(`${rel}: pergunta o fuso ao aparelho`);
      if (/type="datetime-local"/.test(t) && !/\bisoDoCampo\(/.test(t)) semAConta.push(`${rel}: caixa de data e hora sem o isoDoCampo`);
    }
    expect(semAConta).toEqual([]);
  });
});
