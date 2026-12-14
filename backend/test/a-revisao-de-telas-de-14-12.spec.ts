/**
 * A REVISÃO DE TELAS DE 14/12, REFEITA (fase 379, pedidos do dono: *refaz a revisão de telas
 * daqui*, *vai consertando oq achamos* e *pode fazer os quatro, junta a janta e sobe os
 * pedidos*). O que cada conserto prometeu, cobrado onde dá para cobrar sem abrir a tela.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { chamadaPendente, juntarRefeicaoEChamada, type LinhaDoDia } from '../../frontend/src/refeicao-e-chamada';

const TELA = join(__dirname, '..', '..', 'frontend', 'src');
const ler = (p: string) => readFileSync(join(TELA, p), 'utf8');

const ev = (id: string, kind: string, title: string, at: string, extra: object = {}): LinhaDoDia =>
  ({ id, kind, title, at, state: 'Agendada', ...extra });

describe('A revisão de telas de 14/12', () => {
  it('a janta e a chamada da janta viram uma linha só, e a chamada sem atividade fica', () => {
    const lista = [
      ev('activity:1', 'refeicao', 'Janta', '2026-12-14T21:30:00Z'),
      ev('check:9', 'refeicao', 'Janta', '2026-12-14T21:30:00Z', { state: 'Chamada aberta, 0 de 14', feito: false }),
      ev('check:8', 'refeicao', 'Ceia', '2026-12-15T00:00:00Z'),
      ev('activity:2', 'refeicao', 'Almoço', '2026-12-14T14:30:00Z'),
      /* Mesmo nome a mais de uma hora e meia: são refeições diferentes. */
      ev('check:7', 'refeicao', 'Almoço', '2026-12-14T19:30:00Z'),
    ];
    const juntas = juntarRefeicaoEChamada(lista);
    expect(juntas.map((e) => e.id)).toEqual(['activity:1', 'check:8', 'activity:2', 'check:7']);
    expect(juntas[0].chamada?.id).toBe('check:9');
    /* A atividade concluída continua esperando enquanto a chamada dela não foi confirmada. */
    expect(chamadaPendente({ ...juntas[0], feito: true })).toBe(true);
    expect(chamadaPendente(juntas[1])).toBe(false);
  });

  it('o Dia junta a refeição, sobe os pedidos de substituição e diz Do plantão ao lado da criança', () => {
    const dia = ler('screens/Dia.tsx');
    expect(dia).toMatch(/juntarRefeicaoEChamada\(dados\?\.eventos/);
    expect(dia).toMatch(/ev\.personName \? 'Do plantão' : 'Coletivo'/);
    /* A linha junta só aparece como feita quando a chamada dela também foi (o ensaio:uso achou). */
    expect(dia).toMatch(/className=\{`ev \$\{categoriaDe\(ev\.kind\)\.classe\} \$\{chamadaPendente\(ev\) \? ''/);
    /* Os pedidos vêm antes da linha do dia, e não depois. */
    expect(dia.indexOf('chave="pedidos-de-substituicao"')).toBeGreaterThan(0);
    expect(dia.indexOf('chave="pedidos-de-substituicao"')).toBeLessThan(dia.indexOf('<ol className="linha">'));
  });

  it('a barra do pé acende o Mais em toda porta, e o Você está na… só aparece sem o botão da casa', () => {
    const app = ler('App.tsx');
    expect(app).toMatch(/OUTRAS\.has\(abaEfetiva\) \|\| PORTAS\.some\(\(p\) => p\.aba === abaEfetiva\)/);
    expect(app).toMatch(/!casa && casaAtual && houses\.length <= 1 && TELAS_DA_CASA/);
    /* O teste do sem sinal mora na barra do Ver como, que só o protótipo tem. */
    const troca = app.slice(app.indexOf('function TrocaCargo'), app.indexOf('function BotaoSemSinal'));
    expect(troca).toMatch(/<BotaoSemSinal \/>/);
  });

  it('a Enfermagem vê o dia das casas pelo remédio e a saúde', () => {
    const tela = ler('screens/DiaDasUnidades.tsx');
    expect(tela).toMatch(/useState\(temTrabalho\)/);
    expect(tela).toMatch(/eDoTrabalhoDoCargo\(papel/);
    expect(ler('App.tsx')).toMatch(/<DiaDasUnidades papel=\{me\.role\} \/>/);
  });
});
