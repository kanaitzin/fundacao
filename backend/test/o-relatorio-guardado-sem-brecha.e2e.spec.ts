/**
 * O RELATÓRIO GUARDADO SEM BRECHA (fase 370, a revisão do banco sobre as fases 367 a 369).
 *
 * O que esta suíte guarda:
 *  - o registro de saúde marcado sigiloso DEPOIS de a história ser gerada: o Gestor Geral,
 *    que não lê o sigilo, deixa de abrir o relatório guardado; a técnica continua abrindo;
 *  - a aplicação só muda a situação do relatório, e nunca o tipo nem a aprovação;
 *  - a história não leva quem estava na ocorrência (nomes de outras crianças);
 *  - o educador lê a internação só da criança que está hoje na casa dele;
 *  - a folha do período de uma casa não leva a memória escrita noutra casa;
 *  - a prévia recusa a data que não é data, e a criança que já não está no alcance.
 */
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { Client } from 'pg';
import { AppModule } from '../src/app.module';
import { hojeNaInstituicao, isoNaInstituicao } from '../src/kernel/common/tempo';

const SENHA = 'senha-dev-123';
const adminUrl = process.env.DATABASE_URL
  ?? 'postgres://rede_admin:dev-only-change-me@127.0.0.1:5432/rede_acolher';

function diasAtras(n: number): string {
  const d = new Date(`${hojeNaInstituicao()}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

describe('O relatório guardado sem brecha', () => {
  let app: INestApplication, http: any, admin: Client;
  const t: Record<string, string> = {};
  const u: Record<string, string> = {};
  let AI3 = '', AI4 = '', crianca = '', transferida = false;
  const INGRESSO = diasAtras(200);
  const auth = (x: string) => ({ Authorization: `Bearer ${x}` });
  const post = (tok: string, url: string, body: any) =>
    request(http).post(`/api/v1${url}`).set(auth(tok)).send(body);
  const get = (tok: string, url: string) => request(http).get(`/api/v1${url}`).set(auth(tok));
  const textoDoPapel = async (tok: string, id: string) => {
    const p = await post(tok, `/reports/${id}/preview`, {});
    expect(p.status).toBe(201);
    return (p.body.secoes as { paragrafos?: string[] }[]).map((s) => (s.paragrafos ?? []).join('\n')).join('\n');
  };
  /** Uma consulta com a identidade de uma conta, como o papel da aplicação, desfeita no fim. */
  const como = async <T>(quem: string, fn: (c: Client) => Promise<T>, antes?: (c: Client) => Promise<void>) => {
    await admin.query('BEGIN');
    try {
      if (antes) await antes(admin);
      await admin.query('SET LOCAL ROLE rede_app');
      await admin.query(`SELECT set_config('app.user_id', $1, true)`, [quem]);
      return await fn(admin);
    } finally { await admin.query('ROLLBACK'); }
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
    ({ rows: [{ id: AI3 }] } = await admin.query(`SELECT id FROM house WHERE code='AI3'`));
    ({ rows: [{ id: AI4 }] } = await admin.query(`SELECT id FROM house WHERE code='AI4'`));
    for (const [k, email] of Object.entries({
      tecnica: 'tecnica.ai3@paodospobres.dev', educador: 'educador.ai3@paodospobres.dev',
      lider: 'lider.ai3@paodospobres.dev', enfermagem: 'enfermagem@paodospobres.dev',
      gestor: 'gestor@paodospobres.dev', coord: 'coord.ai3@paodospobres.dev',
      coord4: 'coord.ai4@paodospobres.dev', educador4: 'educador.ai4@paodospobres.dev',
    })) {
      t[k] = (await request(http).post('/api/v1/auth/login').send({ email, password: SENHA })).body.token;
      u[k] = (await admin.query(`SELECT id FROM app_user WHERE email = $1`, [email])).rows[0].id;
    }
    const nova = await post(t.tecnica, '/people/admission', {
      houseId: AI3,
      pessoa: { fullName: 'Criança do Relatório Guardado (fictícia)', socialName: 'Guardado', birthDate: '2012-03-03' },
      acolhimento: { admittedOn: INGRESSO, broughtBy: 'Conselho Tutelar',
                     provisionalReason: 'Fixture de teste, sem documentos.',
                     capacityReason: 'Fixture de teste automatizado do relatório guardado.' },
      judicial: { reasonCategory: 'negligencia', determiningBody: 'vara_da_infancia' },
    });
    expect(nova.status).toBe(201);
    crianca = nova.body.personId;
    expect((await post(t.educador, '/nursing/evolutions', {
      personId: crianca, houseId: AI3, tipo: 'consulta', local: 'UBS Fictícia do Guardado',
      quandoAconteceu: isoNaInstituicao(diasAtras(30), '10:00'),
      estadoRetorno: 'Texto de saúde que vai ficar sigiloso depois (fictício).',
    })).status).toBe(201);
    expect((await post(t.educador, '/nursing/evolutions', {
      personId: crianca, houseId: AI3, tipo: 'consulta', local: 'UBS Fictícia, a segunda',
      quandoAconteceu: isoNaInstituicao(diasAtras(25), '15:00'),
      estadoRetorno: 'Relato que segue aberto e espera a Enfermagem (fictício).',
    })).status).toBe(201);
    expect((await post(t.educador, '/nursing/evolutions', {
      personId: crianca, houseId: AI3, tipo: 'consulta', local: 'UBS Fictícia, a terceira',
      quandoAconteceu: isoNaInstituicao(diasAtras(22), '11:00'),
      estadoRetorno: 'Consulta que fica sigilosa depois do relatório aprovado (fictício).',
    })).status).toBe(201);
    expect((await post(t.lider, '/incidents', {
      houseId: AI3, categoria: 'desorganizacao_relevante', quando: isoNaInstituicao(diasAtras(20), '21:00'),
      acolhidos: [crianca], fato: 'Fato da ocorrência que entra na história (fictício).',
      presentes: 'Nomes de outras crianças da casa (fictício)',
      contatos: 'Quem foi avisado pelo telefone (fictício)',
      medidasImediatas: 'Conversa na sala (fictício).',
    })).status).toBe(201);
  });

  afterAll(async () => {
    const r = await post(transferida ? t.coord4 : t.tecnica, `/people/${crianca}/discharge`,
      { motivo: 'Encerramento de fixture de teste' });
    expect([200, 201]).toContain(r.status);
    await app.close(); await admin.end();
  });

  it('o sigilo marcado depois tira o relatório guardado de quem não lê o sigilo', async () => {
    const g = await post(t.tecnica, '/reports', {
      kind: 'historia', personId: crianca, de: INGRESSO, ate: hojeNaInstituicao(),
      finalidade: 'Suíte do relatório guardado, o sigilo depois (fictício)',
    });
    expect(g.status).toBe(201);
    expect(await textoDoPapel(t.gestor, g.body.id)).toContain('Texto de saúde que vai ficar sigiloso depois');

    const h = await get(t.tecnica, `/nursing/history/${crianca}`);
    const evo = h.body.evolucoes.find((e: any) => String(e.estadoRetorno ?? '').startsWith('Texto de saúde'));
    expect(evo).toBeTruthy();
    expect((await post(t.enfermagem, `/nursing/health-records/${evo.id}/confidential`,
      { qual: 'atendimento', sigiloso: true })).status).toBe(201);

    expect([403, 404]).toContain((await post(t.gestor, `/reports/${g.body.id}/preview`, {})).status);
    const lista = await get(t.gestor, `/reports?personId=${crianca}`);
    expect((lista.body ?? []).some((x: any) => x.id === g.body.id)).toBe(false);
    /* Quem lê o sigilo continua lendo o que estava guardado. */
    expect(await textoDoPapel(t.tecnica, g.body.id)).toContain('Texto de saúde que vai ficar sigiloso depois');
  });

  it('o sigilo chega também ao relatório aprovado, e a marcação não falha por ele', async () => {
    /* O relatório aprovado não muda (report_guard): a marca do sigilo batia na trava, e a
       marcação inteira voltava 500 sempre que havia um aprovado cobrindo o dia (fase 371). */
    const g = await post(t.tecnica, '/reports', {
      kind: 'historia', personId: crianca, de: INGRESSO, ate: hojeNaInstituicao(),
      finalidade: 'Suíte do relatório guardado, o aprovado (fictício)',
    });
    expect(g.status).toBe(201);
    expect((await post(t.tecnica, `/reports/${g.body.id}/submit`, {})).status).toBe(201);
    expect((await post(t.coord, `/reports/${g.body.id}/approve`, {})).status).toBe(201);
    expect(await textoDoPapel(t.gestor, g.body.id)).toContain('Consulta que fica sigilosa depois do relatório aprovado');

    const h = await get(t.tecnica, `/nursing/history/${crianca}`);
    const evo = h.body.evolucoes.find((e: any) => String(e.estadoRetorno ?? '').startsWith('Consulta que fica sigilosa'));
    expect(evo).toBeTruthy();
    expect((await post(t.enfermagem, `/nursing/health-records/${evo.id}/confidential`,
      { qual: 'atendimento', sigiloso: true })).status).toBe(201);

    expect([403, 404]).toContain((await post(t.gestor, `/reports/${g.body.id}/preview`, {})).status);
    /* O que o relatório aprovado diz não mudou: a técnica lê o mesmo texto, e ele continua aprovado. */
    expect(await textoDoPapel(t.tecnica, g.body.id)).toContain('Consulta que fica sigilosa depois do relatório aprovado');
    const { rows: [r] } = await admin.query(
      `SELECT status, contem_sigilo FROM report_document WHERE id = $1`, [g.body.id]);
    expect(r).toEqual({ status: 'aprovado', contem_sigilo: true });
  });

  it('a aplicação só muda a situação do relatório', async () => {
    const { rows } = await admin.query(
      `SELECT column_name FROM information_schema.column_privileges
        WHERE table_name = 'report_document' AND grantee = 'rede_app' AND privilege_type = 'UPDATE'`);
    expect(rows.map((r) => r.column_name)).toEqual(['status']);
    /* E não grava a própria aprovação pela situação. */
    const { rows: [rel] } = await admin.query(
      `SELECT id FROM report_document WHERE person_id = $1 AND status = 'rascunho' LIMIT 1`, [crianca]);
    await expect(como(u.tecnica, (c) => c.query(
      `UPDATE report_document SET status = 'aprovado' WHERE id = $1`, [rel.id]))).rejects.toThrow(/row-level security/);
  });

  it('a história não leva quem estava na ocorrência, nem quem foi avisado', async () => {
    const g = await post(t.tecnica, '/reports', {
      kind: 'historia', personId: crianca, de: INGRESSO, ate: hojeNaInstituicao(),
      finalidade: 'Suíte do relatório guardado, a ocorrência (fictício)',
    });
    expect(g.status).toBe(201);
    const tudo = await textoDoPapel(t.tecnica, g.body.id);
    expect(tudo).toContain('Fato da ocorrência que entra na história');
    expect(tudo).toContain('Conversa na sala');
    expect(tudo).not.toContain('Nomes de outras crianças da casa');
    expect(tudo).not.toContain('Quem foi avisado pelo telefone');
    /* O relato que a Enfermagem ainda não conferiu entra, e o papel diz que não foi conferido. */
    expect(tudo).toContain('Relato que segue aberto e espera a Enfermagem');
    expect(tudo).toContain('Relato ainda sem a conferência da Enfermagem');
  });

  it('o educador lê a internação da criança que está hoje na casa dele, e a casa de antes deixa de ler', async () => {
    const conta = (quem: string, transferir: boolean) => como(quem, async (c) => {
      const { rows: [r] } = await c.query(
        `SELECT count(*)::int AS n FROM hospitalization WHERE hospital = 'Hospital Fictício da Suíte 370'`);
      return r.n as number;
    }, async (c) => {
      await c.query(
        `INSERT INTO hospitalization (person_id, house_id, hospital, reason, started_at, opened_by, status, ended_at, outcome)
         VALUES ($1, $2, 'Hospital Fictício da Suíte 370', 'Motivo fictício', now() - interval '20 days', $3,
                 'encerrada', now() - interval '10 days', 'alta')`, [crianca, AI3, u.coord]);
      if (transferir) {
        await c.query(`UPDATE house_stay SET status = 'encerrada', ended_at = now() - interval '1 hour',
                         end_reason = 'transferencia' WHERE person_id = $1 AND status = 'ativa'`, [crianca]);
        await c.query(`INSERT INTO house_stay (episode_id, person_id, house_id, started_at, created_by)
                       SELECT episode_id, person_id, $2, now() - interval '1 hour', $3 FROM house_stay
                        WHERE person_id = $1 ORDER BY started_at DESC LIMIT 1`, [crianca, AI4, u.coord4]);
      }
    });
    expect(await conta(u.educador, false)).toBe(1);
    expect(await conta(u.educador, true)).toBe(0);
    /* Na transferência, a casa nova vê tudo o que é da criança (decisão do dono, 11/12, fase 372). */
    expect(await conta(u.educador4, true)).toBe(1);
  });

  it('a folha do período de uma casa não leva a memória escrita noutra casa', async () => {
    const linhas = await como(u.coord, (c) => c.query(
      `SELECT texto FROM app_periodo_da_casa_linhas($1, $2::date, $3::date, $4) WHERE secao = 'memoria'`,
      [AI3, INGRESSO, hojeNaInstituicao(), crianca]), async (c) => {
      await c.query(`UPDATE house_stay SET status = 'encerrada', ended_at = now() - interval '3 days',
                       end_reason = 'transferencia' WHERE person_id = $1 AND status = 'ativa'`, [crianca]);
      await c.query(`INSERT INTO house_stay (episode_id, person_id, house_id, started_at, created_by)
                     SELECT episode_id, person_id, $2, now() - interval '3 days', $3 FROM house_stay
                      WHERE person_id = $1 ORDER BY started_at DESC LIMIT 1`, [crianca, AI4, u.coord4]);
      await c.query(`INSERT INTO memory_record (person_id, event_type, happened_on, description, created_by)
                     VALUES ($1, 'outro', app_hoje() - 1, 'Memória escrita na casa nova (fictício)', $2)`,
                    [crianca, u.coord4]);
    });
    expect(linhas.rows.map((r) => r.texto)).not.toContain('Memória escrita na casa nova (fictício)');
  });

  it('a prévia recusa a data que não é data, e a casa nova lê o que a casa de antes registrou', async () => {
    expect((await post(t.tecnica, '/reports/historia/previa', { personId: crianca, de: '2026-02-30' })).status).toBe(400);
    expect((await post(t.tecnica, '/reports/historia/previa', { personId: crianca, ate: 'ontem' })).status).toBe(400);

    /* A criança passa para a Casa 04, como dono (a transferência pela tela é de outra suíte). */
    await admin.query(`UPDATE house_stay SET status = 'encerrada', ended_at = now() - interval '1 hour',
                         end_reason = 'transferencia' WHERE person_id = $1 AND status = 'ativa'`, [crianca]);
    await admin.query(`INSERT INTO house_stay (episode_id, person_id, house_id, started_at, created_by)
                       SELECT episode_id, person_id, $2, now() - interval '1 hour', $3 FROM house_stay
                        WHERE person_id = $1 ORDER BY started_at DESC LIMIT 1`, [crianca, AI4, u.coord4]);
    transferida = true;

    /* A casa de antes não monta mais a prévia; a nova lê também o que a casa de antes registrou
       (fase 372: na transferência, a casa nova vê tudo o que é da criança). */
    expect((await post(t.coord, '/reports/historia/previa', { personId: crianca })).status).toBe(404);
    const p = await post(t.coord4, '/reports/historia/previa', { personId: crianca });
    expect(p.status).toBe(201);
    expect(p.body.registros.some((r: any) => r.tipo === 'ocorrencias')).toBe(true);
    const g = await post(t.coord4, '/reports', {
      kind: 'historia', personId: crianca, de: p.body.de, ate: p.body.ate,
      finalidade: 'Suíte do relatório guardado, a casa nova (fictício)',
    });
    expect(g.status).toBe(201);
    expect(await textoDoPapel(t.coord4, g.body.id)).toContain('Fato da ocorrência que entra na história');
  });
});
