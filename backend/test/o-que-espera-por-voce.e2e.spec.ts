/**
 * ESPERANDO POR VOCÊ (fase 385, escolhido pelo dono em 15/12): a aba dos Avisos
 * com os pedidos da equipe e o que está para aprovar.
 *
 * Tudo na Casa 04, com uma técnica criada pela suíte e desativada no fim. Os
 * registros nascem pelo banco (cada tipo tem a sua suíte de rota) e saem
 * decididos no fim, porque nada se apaga.
 *
 * Cobra-se:
 *  - a coordenação encontra os oito tipos, e a técnica só os três que a regra
 *    dela deixa decidir (`O_QUE_ESPERA_CADA_CARGO`);
 *  - desde a fase 391, o Líder Diurno e o Líder Noturno Geral encontram a
 *    substituição e o pedido para escrever na ATA do turno DELES (o Líder Diurno
 *    também a leitura da linha restrita), e nada do turno do outro;
 *  - o que a própria pessoa pediu ou escreveu não entra;
 *  - a linha não leva o conteúdo: nem o motivo do pedido, nem o texto da
 *    comunicação, nem o que a palavra quer dizer;
 *  - quem é de outra casa não vê, o educador recebe a lista vazia;
 *  - o item sai quando alguém decide.
 */
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { Client } from 'pg';
import { AppModule } from '../src/app.module';
import { entrarPelaPrimeiraVez } from './setup/a-senha-dela';
import { O_QUE_ESPERA_CADA_CARGO } from '../src/modules/reports/esperando-por-voce.regra';

const SENHA = 'senha-dev-123';
const adminUrl = process.env.DATABASE_URL
  ?? 'postgres://rede_admin:dev-only-change-me@127.0.0.1:5432/rede_acolher';

describe('Esperando por você', () => {
  let app: INestApplication, http: any, admin: Client;
  const t: Record<string, string> = {};
  const ids: Record<string, string> = {};
  /* As contas ficam fora de `ids`: `ids` é o que a suíte criou e procura na aba. */
  const pessoas: Record<string, string> = {};
  const casas: Record<string, string> = {};
  const rodada = Date.now().toString(36);
  const MOTIVO = `Motivo que não sai na linha ${rodada}`;

  const login = async (email: string) => {
    const r = await request(http).post('/api/v1/auth/login').send({ email, password: SENHA });
    if (r.status !== 201) throw new Error(`login ${email}: ${r.status}`);
    return r.body.token as string;
  };
  const auth = (tk: string) => ({ Authorization: `Bearer ${tk}` });
  const espera = async (tk: string) => {
    const r = await request(http).get('/api/v1/reports/esperando-por-voce').set(auth(tk));
    expect(r.status).toBe(200);
    return r.body as { tipo: string; id: string; sobre: string; quem: string | null; em: string; casa: string | null }[];
  };
  const daSuite = <T extends { id: string }>(lista: T[]): T[] => {
    const meus = new Set(Object.values(ids));
    return lista.filter((x) => meus.has(x.id));
  };

  beforeAll(async () => {
    admin = new Client({ connectionString: adminUrl });
    await admin.connect();
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    app.setGlobalPrefix('api/v1');
    await app.init();
    http = app.getHttpServer();
    const { rows } = await admin.query(`SELECT code, id FROM house`);
    for (const r of rows) casas[r.code] = r.id;
    const um = async (email: string) =>
      (await admin.query(`SELECT id FROM app_user WHERE email = $1`, [email])).rows[0].id as string;
    pessoas.coord = await um('coord.ai4@paodospobres.dev');
    pessoas.educador = await um('educador.ai4@paodospobres.dev');
    t.coord = await login('coord.ai4@paodospobres.dev');
    t.educador = await login('educador.ai4@paodospobres.dev');
    t.coord3 = await login('coord.ai3@paodospobres.dev');
    /* O Líder Noturno Geral da semente atende as oito casas, a Casa 04 inclusive. */
    t.liderNoite = await login('lider.noturno@paodospobres.dev');

    const email = `tecnica.espera.${rodada}@paodospobres.dev`;
    const r = await request(http).post('/api/v1/staff').set(auth(t.coord))
      .send({ nome: 'Técnica da Aba que Espera', email, cargo: 'equipe_tecnica',
        casaId: casas.AI4, profissao: 'psicologa', senhaInicial: 'Senha-espera-1!' });
    expect(r.status).toBe(201);
    pessoas.tecnica = r.body.id;
    t.tecnica = await entrarPelaPrimeiraVez(http, email, 'Senha-espera-1!');
    /* A semente não tem Líder Diurno na Casa 04: a suíte cria um e o desativa no fim. */
    const emailLider = `lider.espera.${rodada}@paodospobres.dev`;
    const rl = await request(http).post('/api/v1/staff').set(auth(t.coord))
      .send({ nome: 'Líder da Aba que Espera', email: emailLider, cargo: 'lider_diurno',
        casaId: casas.AI4, senhaInicial: 'Senha-espera-1!' });
    expect(rl.status).toBe(201);
    pessoas.liderDia = rl.body.id;
    t.liderDia = await entrarPelaPrimeiraVez(http, emailLider, 'Senha-espera-1!');
    const casa = casas.AI4;
    const crianca = (await admin.query(
      `SELECT s.person_id FROM house_stay s WHERE s.house_id = $1 AND s.ended_at IS NULL LIMIT 1`, [casa]))
      .rows[0].person_id as string;

    const um1 = async (sql: string, p: unknown[]) => (await admin.query(sql, p)).rows[0].id as string;
    /* Uma atividade de cada turno, com a hora escrita (fase 392): o líder decide só a
       substituição do turno dele, e a hora de agora não pode escolher o turno do teste. */
    const atividade = await um1(
      `INSERT INTO activity (house_id, kind, title, scheduled_at)
       VALUES ($1, 'rotina', $2, ((app_hoje() + 400) + time '15:00') AT TIME ZONE app_fuso()) RETURNING id`,
      [casa, `Atividade da aba que espera ${rodada}`]);
    ids.sub = await um1(
      `INSERT INTO substitution_request (activity_id, house_id, requested_by, reason)
       VALUES ($1, $2, $3, $4) RETURNING id`, [atividade, casa, pessoas.educador, MOTIVO]);
    const atividadeNoite = await um1(
      `INSERT INTO activity (house_id, kind, title, scheduled_at)
       VALUES ($1, 'rotina', $2, ((app_hoje() + 400) + time '22:00') AT TIME ZONE app_fuso()) RETURNING id`,
      [casa, `Atividade da noite da aba que espera ${rodada}`]);
    ids.subNoite = await um1(
      `INSERT INTO substitution_request (activity_id, house_id, requested_by, reason)
       VALUES ($1, $2, $3, $4) RETURNING id`, [atividadeNoite, casa, pessoas.educador, MOTIVO]);
    const turno = await um1(
      `INSERT INTO shift (house_id, period, on_date, opened_by, opened_at)
       VALUES ($1, 'noturno', app_hoje() - 405, $2, now()) RETURNING id`, [casa, pessoas.coord]);
    const ata = await um1(
      `INSERT INTO ata (shift_id, house_id, on_date, period, status)
       VALUES ($1, $2, app_hoje() - 405, 'noturno', 'rascunho') RETURNING id`, [turno, casa]);
    ids.escrita = await um1(
      `INSERT INTO ata_write_request (ata_id, house_id, requested_by, request_reason)
       VALUES ($1, $2, $3, $4) RETURNING id`, [ata, casa, pessoas.educador, MOTIVO]);
    /* Uma ATA diurna também, para provar que cada líder só vê o turno dele. */
    const turnoDia = await um1(
      `INSERT INTO shift (house_id, period, on_date, opened_by, opened_at)
       VALUES ($1, 'diurno', app_hoje() - 406, $2, now()) RETURNING id`, [casa, pessoas.coord]);
    const ataDia = await um1(
      `INSERT INTO ata (shift_id, house_id, on_date, period, status)
       VALUES ($1, $2, app_hoje() - 406, 'diurno', 'rascunho') RETURNING id`, [turnoDia, casa]);
    ids.escritaDia = await um1(
      `INSERT INTO ata_write_request (ata_id, house_id, requested_by, request_reason)
       VALUES ($1, $2, $3, $4) RETURNING id`, [ataDia, casa, pessoas.educador, MOTIVO]);
    ids.leitura = await um1(
      `INSERT INTO ata_read_request (ata_id, house_id, requested_by, request_reason)
       VALUES ($1, $2, $3, $4) RETURNING id`, [ata, casa, pessoas.educador, MOTIVO]);
    ids.acomp = await um1(
      `INSERT INTO followup (person_id, house_id, episode_id, kind, period_start, period_end, status,
                             written_by, submitted_at)
       VALUES ($1, $2, (SELECT id FROM care_episode WHERE person_id = $1 ORDER BY started_at DESC LIMIT 1),
               'mensal', app_hoje() - 430, app_hoje() - 400, 'em_aprovacao', $3, now()) RETURNING id`,
      [crianca, casa, pessoas.tecnica]);
    ids.relatorio = await um1(
      `INSERT INTO report_document (house_id, person_id, kind, period_start, period_end, purpose, format,
                                    status, created_by)
       VALUES ($1, $2, 'judiciario', app_hoje() - 430, app_hoje() - 400, $3, 'documento',
               'em_aprovacao', $4) RETURNING id`, [casa, crianca, MOTIVO, pessoas.tecnica]);
    const comunicacao = (autor: string) => um1(
      `INSERT INTO external_communication (house_id, organ, recipient_role, channel, summary,
                                           responsible_id, created_by, status)
       VALUES ($1, 'conselho_tutelar', 'Conselho Tutelar fictício', 'oficio', $2, $3, $3, 'em_revisao')
       RETURNING id`, [casa, MOTIVO, autor]);
    ids.comTecnica = await comunicacao(pessoas.tecnica);
    ids.comCoord = await comunicacao(pessoas.coord);
    ids.palavra = await um1(
      `INSERT INTO assistant_word (author_id, house_id, says, means)
       VALUES ($1, $2, $3, $4) RETURNING id`, [pessoas.educador, casa, `bergamota${rodada}`, MOTIVO]);
    /* A linha da aba é por criança (fase 402): o id dela é o da criança. */
    ids.rotinaDeAntes = crianca;
    for (const titulo of ['Leitura', 'Banho']) {
      await admin.query(
        `INSERT INTO routine_from_transfer (person_id, from_house_id, to_house_id, kind, title,
                                            start_time, weekdays, arrived_by)
         VALUES ($1, $2, $3, 'outro', $4, '20:00', '{1}', $5)`,
        [crianca, casas.AI3, casa, titulo, pessoas.coord]);
    }
  });

  afterAll(async () => {
    const p = pessoas;
    await admin.query(`UPDATE routine_from_transfer SET decision = 'dispensado', decided_at = now(), decided_by = $2
                        WHERE person_id = $1 AND decision IS NULL`, [ids.rotinaDeAntes, p.coord]);
    /* Nada se apaga: cada item sai decidido. */
    await admin.query(`UPDATE substitution_request SET status = 'recusada', authorized_by = $2,
                         decided_at = now(), decision_note = 'Decisão fictícia da suíte.'
                        WHERE id = ANY($1::uuid[]) AND status = 'solicitada'`,
      [[ids.sub, ids.subNoite], p.coord]);
    for (const [tabela, id] of [['ata_write_request', ids.escrita], ['ata_write_request', ids.escritaDia],
                                ['ata_read_request', ids.leitura]]) {
      await admin.query(`UPDATE ${tabela} SET granted = false, decided_by = $2, decided_at = now(),
                           decision_reason = 'Decisão fictícia da suíte.' WHERE id = $1 AND granted IS NULL`,
        [id, p.coord]);
    }
    await admin.query(`UPDATE followup SET status = 'aprovado', approved_by = $2, approved_at = now()
                        WHERE id = $1 AND status = 'em_aprovacao'`, [ids.acomp, p.coord]);
    await admin.query(`UPDATE report_document SET status = 'aprovado', approved_by = $2, approved_at = now()
                        WHERE id = $1 AND status = 'em_aprovacao'`, [ids.relatorio, p.coord]);
    await admin.query(`UPDATE external_communication SET status = 'aprovado', approved_by = $2, approved_at = now()
                        WHERE id = $1 AND status = 'em_revisao'`, [ids.comTecnica, p.coord]);
    await admin.query(`UPDATE external_communication SET status = 'aprovado', approved_by = $2, approved_at = now()
                        WHERE id = $1 AND status = 'em_revisao'`, [ids.comCoord, p.tecnica]);
    await admin.query(`INSERT INTO assistant_word_decision (word_id, decided_by, decision, reason)
                       SELECT $1, $2, 'recusada', 'Palavra fictícia da suíte.'
                        WHERE NOT EXISTS (SELECT 1 FROM assistant_word_decision WHERE word_id = $1)`,
      [ids.palavra, p.coord]);
    if (p?.tecnica) {
      await request(http).post(`/api/v1/staff/${p.tecnica}/deactivate`).set(auth(t.coord))
        .send({ motivo: 'Conta fictícia da suíte da aba que espera.' });
    }
    if (p?.liderDia) {
      await request(http).post(`/api/v1/staff/${p.liderDia}/deactivate`).set(auth(t.coord))
        .send({ motivo: 'Conta fictícia da suíte da aba que espera.' });
    }
    await app.close(); await admin.end();
  });

  it('a coordenação encontra os sete tipos, menos a comunicação que ela mesma escreveu', async () => {
    const meus = daSuite(await espera(t.coord));
    expect([...new Set(meus.map((x) => x.tipo))].sort()).toEqual([
      'acompanhamento', 'comunicacao_externa', 'escrever_na_ata', 'ler_a_linha_restrita',
      'palavra', 'relatorio', 'rotina_da_casa_de_antes', 'substituicao',
    ]);
    expect(meus.find((x) => x.tipo === 'rotina_da_casa_de_antes')!.sobre).toMatch(/: 2 itens para decidir$/);
    expect(meus.find((x) => x.tipo === 'comunicacao_externa')!.id).toBe(ids.comTecnica);
    expect(meus.every((x) => x.casa === 'AI4')).toBe(true);
    const sub = meus.find((x) => x.tipo === 'substituicao')!;
    expect(sub.sobre).toBe(`Atividade da aba que espera ${rodada}`);
    expect(sub.quem).toBeTruthy();
    expect(meus.find((x) => x.tipo === 'comunicacao_externa')!.sobre).toBe('Conselho Tutelar');
    expect(meus.find((x) => x.id === ids.escrita)!.sobre).toMatch(/^ATA noturna de \d\d\/\d\d$/);
    expect(meus.find((x) => x.id === ids.escritaDia)!.sobre).toMatch(/^ATA diurna de \d\d\/\d\d$/);
    expect(meus.find((x) => x.tipo === 'relatorio')!.sobre).toMatch(/^Judiciário de .+, de \d\d\/\d\d a \d\d\/\d\d$/);
    expect(meus.find((x) => x.tipo === 'acompanhamento')!.sobre).toMatch(/^Acompanhamento mensal de /);
  });

  it('a técnica encontra só o que a regra dela deixa decidir, e nada que ela escreveu', async () => {
    const meus = daSuite(await espera(t.tecnica));
    const tipos = [...new Set(meus.map((x) => x.tipo))].sort();
    expect(tipos).toEqual([...O_QUE_ESPERA_CADA_CARGO.equipe_tecnica].sort());
    expect(meus.find((x) => x.tipo === 'comunicacao_externa')!.id).toBe(ids.comCoord);
  });

  it('o Líder Diurno encontra a substituição, a ATA diurna e a leitura restrita, e não a ATA da noite', async () => {
    const meus = daSuite(await espera(t.liderDia));
    expect([...new Set(meus.map((x) => x.tipo))].sort()).toEqual([...O_QUE_ESPERA_CADA_CARGO.lider_diurno].sort());
    expect(meus.filter((x) => x.tipo === 'escrever_na_ata').map((x) => x.id)).toEqual([ids.escritaDia]);
    expect(meus.find((x) => x.tipo === 'ler_a_linha_restrita')!.id).toBe(ids.leitura);
  });

  it('o Líder Noturno Geral encontra a substituição e a ATA da noite, e não a diurna nem a leitura restrita', async () => {
    const meus = daSuite(await espera(t.liderNoite));
    expect([...new Set(meus.map((x) => x.tipo))].sort()).toEqual([...O_QUE_ESPERA_CADA_CARGO.lider_noturno_geral].sort());
    expect(meus.filter((x) => x.tipo === 'escrever_na_ata').map((x) => x.id)).toEqual([ids.escrita]);
    expect(meus.filter((x) => x.tipo === 'substituicao').map((x) => x.id)).toEqual([ids.subNoite]);
  });

  it('cada líder decide só a substituição do turno dele, e a recusa diz quem decide (fase 392)', async () => {
    const dia = daSuite(await espera(t.liderDia));
    expect(dia.filter((x) => x.tipo === 'substituicao').map((x) => x.id)).toEqual([ids.sub]);
    const coord = daSuite(await espera(t.coord)).filter((x) => x.tipo === 'substituicao').map((x) => x.id);
    expect(coord.sort()).toEqual([ids.sub, ids.subNoite].sort());

    /* O líder do outro turno não decide, nem pelo servidor nem por fora dele. */
    for (const [quem, pedido] of [[t.liderDia, ids.subNoite], [t.liderNoite, ids.sub]] as const) {
      const r = await request(http).post(`/api/v1/activities/substitutions/${pedido}/decline`)
        .set(auth(quem)).send({ motivo: 'Recusa que não devia passar.' });
      expect(r.status).toBe(403);
      expect(r.body.message).toMatch(/outro turno/);
      /* E ao designar também (fase 394): o `FOR UPDATE` passa pela política de UPDATE, a linha
         sumia, e o líder lia *Pedido não encontrado* sobre um pedido que estava na tela dele. */
      const d = await request(http).post(`/api/v1/activities/substitutions/${pedido}/assign`)
        .set(auth(quem)).send({ substitutoId: pessoas.educador });
      expect(d.body.message).toMatch(/outro turno/);
      expect(d.status).toBe(403);
    }
    const ainda = await admin.query(`SELECT status FROM substitution_request WHERE id = ANY($1::uuid[])`,
      [[ids.sub, ids.subNoite]]);
    expect(ainda.rows.map((r) => r.status)).toEqual(['solicitada', 'solicitada']);

    /* E por fora do servidor: como o papel da aplicação, o UPDATE do líder do outro turno
       não acha a linha (a política pergunta o `app_decide_substituicao`). */
    const quem = (await admin.query(`SELECT id FROM app_user WHERE email = 'lider.noturno@paodospobres.dev'`)).rows[0].id;
    await admin.query('BEGIN');
    try {
      await admin.query('SET LOCAL ROLE rede_app');
      await admin.query(`SELECT set_config('app.user_id', $1, true)`, [quem]);
      const mudou = await admin.query(`UPDATE substitution_request SET status = 'recusada', decision_note = 'Por fora.'
                                        WHERE id = $1`, [ids.sub]);
      expect(mudou.rowCount).toBe(0);
    } finally { await admin.query('ROLLBACK'); }

    /* A lista do plantão diz a cada pessoa se ela decide aquele pedido. */
    const lista = await request(http).get(`/api/v1/activities/substitutions?houseId=${casas.AI4}`).set(auth(t.liderDia));
    const doPedido = (id: string) => lista.body.find((x: any) => x.id === id);
    expect(doPedido(ids.sub).podeDecidir).toBe(true);
    expect(doPedido(ids.subNoite).podeDecidir).toBe(false);
    expect(doPedido(ids.subNoite).motivo).toBeNull();
  });

  it('a linha não leva o conteúdo: nem o motivo, nem o texto, nem o que a palavra quer dizer', async () => {
    const tudo = JSON.stringify([...(await espera(t.coord)), ...(await espera(t.tecnica)),
      ...(await espera(t.liderDia)), ...(await espera(t.liderNoite))]);
    expect(tudo).not.toContain(MOTIVO);
  });

  it('o educador recebe a lista vazia, e a coordenação de outra casa não vê nada da Casa 04', async () => {
    expect(await espera(t.educador)).toEqual([]);
    expect(daSuite(await espera(t.coord3))).toEqual([]);
  });

  it('por fora do servidor, o pedido nasce aberto, se decide uma vez e no nome de quem decide (fase 396)', async () => {
    const idDe = async (email: string) => (await admin.query(`SELECT id FROM app_user WHERE email = $1`, [email])).rows[0].id as string;
    const noturno = await idDe('lider.noturno@paodospobres.dev');
    const atividade = (await admin.query(`SELECT activity_id FROM substitution_request WHERE id = $1`, [ids.sub])).rows[0].activity_id;
    /* Cada tentativa numa transação desfeita, como o papel da aplicação e com a identidade da pessoa. */
    const tenta = async (quem: string, comandos: [string, unknown[]][]) => {
      await admin.query('BEGIN');
      try {
        await admin.query('SET LOCAL ROLE rede_app');
        await admin.query(`SELECT set_config('app.user_id', $1, true)`, [quem]);
        let linhas = 0;
        for (const [sql, p] of comandos) linhas = (await admin.query(sql, p)).rowCount ?? 0;
        return linhas;
      } catch (e: any) { return e.code as string; } finally { await admin.query('ROLLBACK'); }
    };
    const DESIGNA = 'INSERT INTO activity_assignment (activity_id, user_id, assigned_by) VALUES ($1, $2, $3)';
    const { coord, educador } = pessoas;
    expect(await tenta(educador, [[DESIGNA, [atividade, educador, educador]]])).toBe('42501');
    expect(await tenta(noturno, [[DESIGNA, [atividade, educador, noturno]]])).toBe('42501');
    expect(await tenta(coord, [[DESIGNA, [atividade, educador, educador]]])).toBe('42501');
    expect(await tenta(coord, [[DESIGNA, [atividade, educador, coord]]])).toBe(1);

    expect(await tenta(educador, [[`INSERT INTO substitution_request
        (activity_id, house_id, requested_by, reason, status, authorized_by) VALUES ($1, $2, $3, 'Nasceu decidido.', 'atribuida', $4)`,
      [atividade, casas.AI4, educador, coord]]])).toBe('42501');
    expect(await tenta(educador, [[`INSERT INTO substitution_request (activity_id, house_id, requested_by, reason)
        VALUES ($1, $2, $3, 'Pedido de sempre.')`, [atividade, casas.AI4, educador]]])).toBe(1);

    const RECUSA: [string, unknown[]] = [`UPDATE substitution_request SET status = 'recusada', authorized_by = $2, decided_at = now()
        WHERE id = $1`, [ids.sub, coord]];
    expect(await tenta(coord, [RECUSA])).toBe(1);
    expect(await tenta(coord, [RECUSA, RECUSA])).toBe(0);   // o decidido não se decide de novo
    expect(await tenta(coord, [[RECUSA[0], [ids.sub, educador]]])).toBe('42501');   // nem em nome de outra pessoa
    expect(await tenta(coord, [[`UPDATE substitution_request SET reason = 'Outro motivo.' WHERE id = $1`, [ids.sub]]])).toBe('42501');
  });

  it('quem pede a substituição não decide o próprio pedido: decide outra pessoa (fase 397)', async () => {
    const atividade = (await admin.query(`SELECT activity_id FROM substitution_request WHERE id = $1`, [ids.sub])).rows[0].activity_id;
    const meu = (await admin.query(`INSERT INTO substitution_request (activity_id, house_id, requested_by, reason)
      VALUES ($1, $2, $3, $4) RETURNING id`, [atividade, casas.AI4, pessoas.coord, MOTIVO])).rows[0].id as string;
    const naLista = async (quem: string) => (await request(http)
      .get(`/api/v1/activities/substitutions?houseId=${casas.AI4}`).set(auth(quem))).body.find((x: any) => x.id === meu);
    expect(await naLista(t.coord)).toMatchObject({ podeDecidir: false, pedidoPorMim: true, motivo: MOTIVO });
    expect(await naLista(t.tecnica)).toMatchObject({ podeDecidir: true, pedidoPorMim: false });

    for (const [acao, corpo] of [['decline', { motivo: 'Recusa do próprio pedido.' }],
      ['assign', { substitutoId: pessoas.educador }]] as const) {
      const r = await request(http).post(`/api/v1/activities/substitutions/${meu}/${acao}`).set(auth(t.coord)).send(corpo);
      expect(r.body.message).toMatch(/quem decide é outra pessoa/);
      expect(r.status).toBe(403);
    }
    /* Por fora do servidor, a política não acha a linha de quem pediu, e acha para outra pessoa. */
    const porFora = async (quem: string) => {
      await admin.query('BEGIN');
      try {
        await admin.query('SET LOCAL ROLE rede_app');
        await admin.query(`SELECT set_config('app.user_id', $1, true)`, [quem]);
        return (await admin.query(`UPDATE substitution_request SET status = 'recusada', authorized_by = $2,
          decided_at = now() WHERE id = $1`, [meu, quem])).rowCount;
      } finally { await admin.query('ROLLBACK'); }
    };
    expect(await porFora(pessoas.coord)).toBe(0);
    expect(await porFora(pessoas.tecnica)).toBe(1);

    const outra = await request(http).post(`/api/v1/activities/substitutions/${meu}/decline`)
      .set(auth(t.tecnica)).send({ motivo: 'Decisão fictícia de outra pessoa.' });
    expect(outra.status).toBeLessThan(300);
  });

  it('o item sai quando alguém decide', async () => {
    const p = pessoas;
    await admin.query(`UPDATE substitution_request SET status = 'recusada', authorized_by = $2,
                         decided_at = now(), decision_note = 'Decisão fictícia da suíte.'
                        WHERE id = ANY($1::uuid[]) AND status = 'solicitada'`,
      [[ids.sub, ids.subNoite], p.coord]);
    await admin.query(`INSERT INTO assistant_word_decision (word_id, decided_by, decision)
                       VALUES ($1, $2, 'aprovada')`, [ids.palavra, p.coord]);
    const tipos = daSuite(await espera(t.coord)).map((x) => x.tipo);
    expect(tipos).not.toContain('substituicao');
    expect(tipos).not.toContain('palavra');
    expect(tipos).toContain('relatorio');
  });
});
