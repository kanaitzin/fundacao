/**
 * A ACOLHE+AI DIZ POR QUE NÃO CONSIGO, E O QUE ELA NÃO ENTENDEU CHEGA À EQUIPE
 * (fase 334; o caminho da 332, pauta F54b e F54e).
 *
 *  - *Por que não consigo abrir X?* tem resposta lida da MESMA regra do menu e do servidor
 *    (`identity/alcance.ts`): quem abre a tela e a quem pedir. Nunca diz que o cargo deveria ter.
 *  - O pedido que ela não entendeu vira uma sugestão que a pessoa confere antes de mandar, sem o
 *    nome das crianças da casa: quem lê a sugestão é a coordenação, a Coordenação Geral, o Gestor
 *    e a TI, e o que interessa ali é o jeito de pedir.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { areaDoPedido, pedidoSemNomes, porQueNaoConsigo, quemAbre, sugestaoDoNaoEntendido }
  from '../../frontend/src/acolhe-por-que';
import { ALCANCE_POR_CARGO } from '../src/modules/identity/alcance';
import { responderPeloGuia } from '../../frontend/src/acolhe-guia';

const telasDe = (cargo: string) => ALCANCE_POR_CARGO.find((a) => a.cargo === cargo)!.areas.map((x) => x.area);

describe('A Acolhe+AI diz por que não consigo', () => {
  it('acha a tela de que se fala, pelo título ou por outro nome dela', () => {
    expect(areaDoPedido('por que não consigo abrir o cofre?')).toBe('cofre');
    expect(areaDoPedido('não aparece a escala pra mim')).toBe('escala');
    expect(areaDoPedido('por que não vejo o ranking das casas')).toBe('ranking');
    expect(areaDoPedido('por que eu não posso dar o remédio')).toBe('saude');
  });

  it('a quem não tem a tela, diz quem tem, pela regra do alcance', () => {
    const r = porQueNaoConsigo('por que não consigo abrir o cofre?', 'educador', telasDe('educador'))!;
    expect(r).toMatch(/Cofre de acessos abre para estes cargos: /);
    for (const nome of quemAbre('cofre')) expect(r).toContain(nome);
    expect(r).not.toMatch(/Educador social/);
    expect(r).toMatch(/coordenação da casa/);
  });

  it('o ranking é da Coordenação Geral, e não da coordenação da casa, a quem se manda pedir', () => {
    expect(quemAbre('ranking')).toContain('Coordenação Geral');
    expect(quemAbre('ranking')).not.toContain('Coordenação');
    const r = porQueNaoConsigo('por que não vejo o ranking das casas', 'coordenador', telasDe('coordenador').filter((x) => x !== 'ranking'))!;
    expect(r).toMatch(/a Coordenação Geral pode fazer/);
  });

  it('a quem tem a tela, dá o link e a regra do servidor para o cargo', () => {
    const r = porQueNaoConsigo('por que não consigo mudar a escala?', 'educador', telasDe('educador'))!;
    expect(r).toMatch(/\]\(tela:escala\)/);
    expect(r).toMatch(/quem monta a escala é a coordenação/);
  });

  it('sem a tela no pedido, pergunta qual; e o que não é a pergunta fica de fora', () => {
    expect(porQueNaoConsigo('por que não consigo?', 'educador', telasDe('educador'))).toMatch(/nome da tela/);
    expect(porQueNaoConsigo('quero abrir o cofre', 'educador', telasDe('educador'))).toBeNull();
    expect(porQueNaoConsigo('a Alice não consegue dormir', 'educador', telasDe('educador'))).toBeNull();
  });

  it('escreve como colega: sem travessão nem lista, e nunca diz que o cargo deveria ter', () => {
    for (const a of ALCANCE_POR_CARGO) {
      for (const t of ['por que não consigo abrir o cofre', 'por que não vejo a escala', 'não aparece a saúde pra mim',
        'por que não consigo o ranking das casas', 'sem acesso à equipe']) {
        const r = porQueNaoConsigo(t, a.cargo, a.areas.map((x) => x.area))!;
        expect(r).toBeTruthy();
        expect(r).not.toMatch(/ — | – |\n\s*[-*•] /);
        expect(r).not.toMatch(/deveria|devia ter/);
      }
    }
  });
});

describe('O pedido que ela não entendeu chega à equipe', () => {
  const criancas = [{ nome: 'Alice Souza' }, { nome: 'Bruno Lima' }];

  it('o nome das crianças sai do texto antes de a pessoa conferir', () => {
    expect(pedidoSemNomes('cadê o boletim da Alice e do Bruno Lima', criancas))
      .toBe('cadê o boletim da criança e da criança');
    const s = sugestaoDoNaoEntendido('quero o negócio da Alice', criancas, 'Acolhidos');
    expect(s).toMatch(/^A Acolhe\+AI não entendeu este pedido, na tela Acolhidos: /);
    expect(s).not.toMatch(/Alice/);
  });

  it('o guia marca quando não entendeu, e só então', () => {
    const TELAS = [{ chave: 'dia', titulo: 'O Dia da Casa', frase: 'a linha do dia' }];
    expect(responderPeloGuia('xyzzy plim plom', TELAS as any, false).naoEntendi).toBe(true);
    expect(responderPeloGuia('oi', TELAS as any, false).naoEntendi).toBeFalsy();
    expect(responderPeloGuia('me leva para o dia da casa', TELAS as any, false).naoEntendi).toBeFalsy();
  });

  it('a tela oferece a sugestão com o texto sem nomes, e ela só vai com o Confirmar', () => {
    const fonte = readFileSync(join(__dirname, '..', '..', 'frontend', 'src', 'acolhe.tsx'), 'utf8');
    expect(fonte).toMatch(/r\.naoEntendi[\s\S]{0,600}sugestaoDoNaoEntendido/);
    expect(fonte).toMatch(/porQueNaoConsigo\(/);
  });
});
