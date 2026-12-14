/**
 * A CRIANÇA CITADA NO REGISTRO DE OUTRA (fase 336; o caminho da 332, pauta F54c).
 *
 * No perfil de uma criança, o texto que cita o nome de outra criança da casa ganha um aviso
 * junto do campo: escrever *outro acolhido* e registrar o que é da outra no perfil dela. Só
 * aviso, nada fica guardado, nada é trocado sozinho.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { avisoDaCriancaCitada, outrasCriancasCitadas } from '../../frontend/src/crianca-citada';

const FRONT = join(__dirname, '..', '..', 'frontend', 'src');
const casa = [{ id: 'a', nome: 'Alice Souza' }, { id: 'b', nome: 'Bruno Lima' },
  { id: 'v', nome: 'Vitória Prado' }, { id: 'l', nome: 'Lara Dias' }];
const alice = casa[0];

describe('A criança citada no registro de outra', () => {
  it('acha a outra criança da casa pelo nome, e não a própria', () => {
    expect(outrasCriancasCitadas('A Alice brigou com o Bruno no lanche', alice, casa).map((c) => c.id)).toEqual(['b']);
    expect(outrasCriancasCitadas('Alice Souza dormiu bem', alice, casa)).toEqual([]);
    expect(outrasCriancasCitadas('Bruno e Lara chamaram a Alice', alice, casa).map((c) => c.id)).toEqual(['b', 'l']);
  });

  it('só o nome escrito como nome: vitória no meio da frase não é a Vitória', () => {
    expect(outrasCriancasCitadas('foi uma vitória no futebol', alice, casa)).toEqual([]);
    expect(outrasCriancasCitadas('jogou com a Vitória', alice, casa).map((c) => c.id)).toEqual(['v']);
  });

  it('o aviso diz de quem é o registro e sugere outro acolhido, sem travessão', () => {
    const r = avisoDaCriancaCitada(alice, [casa[1]]);
    expect(r).toMatch(/perfil de Alice e cita Bruno/);
    expect(r).toMatch(/outro acolhido/);
    expect(r).not.toMatch(/ — | – /);
  });

  it('a tela só avisa no perfil aberto, e o aviso só tem o Entendi', () => {
    const cuidado = readFileSync(join(FRONT, 'cuidado-com-as-palavras.tsx'), 'utf8');
    expect(cuidado).toMatch(/data-crianca-aberta/);
    expect(cuidado).toMatch(/outrasCriancasCitadas\(/);
    expect(readFileSync(join(FRONT, 'screens', 'perfil', 'perfil.tsx'), 'utf8')).toMatch(/data-crianca-aberta=\{personId\}/);
  });
});
