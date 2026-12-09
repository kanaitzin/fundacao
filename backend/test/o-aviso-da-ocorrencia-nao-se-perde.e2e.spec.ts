/**
 * O AVISO DA OCORRÊNCIA NÃO SE PERDE, E SAI UMA VEZ (fase 364, incidents/1767 e 1768).
 *
 * A ocorrência era gravada numa transação e o aviso saía depois, pelo barramento do
 * processo. Se o servidor caísse entre as duas coisas, ou o ouvinte falhasse, a
 * ocorrência ficava registrada e ninguém era avisado. Hoje a abertura anota a
 * pendência na mesma transação, cada destinatário (a pessoa que teve o relato pedido,
 * o nível do escalonamento) é marcado quando o aviso dele sai, e a varredura do
 * servidor manda o que falta, só a quem falta.
 *
 * A queda se provoca trocando o `publish` do barramento por um que diz que falhou sem
 * chamar ninguém: é o que a pessoa vive quando o servidor cai antes de avisar. Provocar
 * a falha no ouvinte de verdade reprovaria a suíte pelo `ouvinte-nao-falha-calado`.
 */
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { Client } from 'pg';
import { randomUUID } from 'node:crypto';
import { AppModule } from '../src/app.module';
import { EventBus } from '../src/kernel/events/event-bus.service';
import { IncidentsService } from '../src/modules/incidents';

const SENHA = 'senha-dev-123';
const adminUrl = process.env.DATABASE_URL
  ?? 'postgres://rede_admin:dev-only-change-me@127.0.0.1:5432/rede_acolher';

const hoje = () => new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
}).format(new Date());

describe('O aviso da ocorrência não se perde', () => {
  let app: INestApplication, http: any, admin: Client;
  const tokens: Record<string, string> = {};
  let AI3 = '', educador = '', educador2 = '', lider = '';
  const ocorrencias: string[] = [];
  const escalas: string[] = [];
  const auth = (k: string) => ({ Authorization: `Bearer ${tokens[k]}` });
  const varrer = () => app.get(IncidentsService).avisarOQueFicou(30);

  async function abrir(categoria: string, extra: Record<string, unknown> = {}) {
    const r = await request(http).post('/api/v1/incidents').set(auth('lider')).send({
      houseId: AI3, categoria, quando: new Date().toISOString(),
      fato: 'Fato fictício registrado pela suíte do aviso que não se perde, com detalhe suficiente.', ...extra,
    });
    expect([r.status, r.body.message]).toEqual([201, undefined]);
    if (!ocorrencias.includes(r.body.id)) ocorrencias.push(r.body.id);
    return r.body.id as string;
  }

  /** Troca o `publish` por um que diz que falhou, para os eventos que `falha` escolher. */
  function quedaNo(falha: (nome: string, corpo: any) => boolean) {
    const bus = app.get(EventBus);
    const publicar = bus.publish.bind(bus);
    const chamadas: { nome: string; corpo: any }[] = [];
    const espia = jest.spyOn(bus, 'publish').mockImplementation((async (nome: string, corpo: any, ctx: any) => {
      chamadas.push({ nome, corpo });
      return falha(nome, corpo) ? { falhas: ['o servidor caiu antes de avisar'] } : publicar(nome as any, corpo, ctx);
    }) as any);
    return { chamadas, fim: () => espia.mockRestore() };
  }

  const avisosDe = async (k: string, id: string, titulo: RegExp) =>
    ((await request(http).get('/api/v1/notifications').set(auth(k)).expect(200)).body as any[])
      .filter((n) => n.entidadeId === id && titulo.test(n.titulo));

  const pendencia = async (id: string) => (await admin.query(
    `SELECT sent_at, attempts, claimed_until, gave_up_at,
            (SELECT array_agg(kind || ':' || target ORDER BY kind, target) FROM incident_notice_sent s WHERE s.incident_id = p.incident_id) AS saidos
       FROM incident_notice_pending p WHERE incident_id = $1`, [id])).rows[0];

  const envelhecer = (id: string, intervalo = '2 minutes') => admin.query(
    `UPDATE incident_notice_pending SET created_at = clock_timestamp() - $2::interval, claimed_until = NULL WHERE incident_id = $1`,
    [id, intervalo]);

  /** Roda como o papel da aplicação, com a identidade dada (ou nenhuma), e desfaz tudo. */
  async function comoAplicacao<T>(usuario: string | null, f: () => Promise<T>): Promise<T> {
    await admin.query('BEGIN');
    try {
      await admin.query('SET LOCAL ROLE rede_app');
      await admin.query(`SELECT set_config('app.user_id', $1, true)`, [usuario ?? '']);
      return await f();
    } finally { await admin.query('ROLLBACK'); }
  }

  beforeAll(async () => {
    admin = new Client({ connectionString: adminUrl });
    await admin.connect();
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    app.setGlobalPrefix('api/v1');
    await app.init();
    http = app.getHttpServer();
    for (const [k, email] of Object.entries({
      lider: 'lider.ai3@paodospobres.dev', tecnica: 'tecnica.ai3@paodospobres.dev',
      educador: 'educador.ai3@paodospobres.dev', educador2: 'educador2.ai3@paodospobres.dev',
    })) tokens[k] = (await request(http).post('/api/v1/auth/login').send({ email, password: SENHA })).body.token;
    ({ rows: [{ id: AI3 }] } = await admin.query(`SELECT id FROM house WHERE code='AI3'`));
    ({ rows: [{ id: educador }] } = await admin.query(`SELECT id FROM app_user WHERE email='educador.ai3@paodospobres.dev'`));
    ({ rows: [{ id: educador2 }] } = await admin.query(`SELECT id FROM app_user WHERE email='educador2.ai3@paodospobres.dev'`));
    ({ rows: [{ id: lider }] } = await admin.query(`SELECT id FROM app_user WHERE email='lider.ai3@paodospobres.dev'`));
    /* Os dois educadores estão no turno de agora, de dia ou de noite: é deles o relato pedido. */
    for (const quem of [educador, educador2]) {
      for (const periodo of ['diurno', 'noturno']) {
        const { rows } = await admin.query(
          `INSERT INTO shift_assignment (house_id, user_id, on_date, period, created_by)
           VALUES ($1,$2,$3::date,$4,$2)
           ON CONFLICT (house_id, user_id, on_date, period) WHERE revoked_at IS NULL
           DO NOTHING RETURNING id`, [AI3, quem, hoje(), periodo]);
        if (rows[0]) escalas.push(rows[0].id);
      }
    }
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    if (escalas.length) {
      await admin.query(
        `UPDATE shift_assignment SET revoked_at = now(), revoked_by = created_by,
                revoke_reason = 'Escala fictícia criada pela suíte de teste.'
          WHERE id = ANY($1::uuid[])`, [escalas]);
    }
    /* A cobrança é estado vivo: a pendência fictícia não fica na tela de ninguém. */
    if (ocorrencias.length) {
      await admin.query(`DELETE FROM statement_request WHERE entity_id = ANY($1::uuid[])`, [ocorrencias]);
    }
    await app?.close(); await admin?.end();
  });

  it('a ocorrência aberta anota a pendência, marca cada nível e termina', async () => {
    const id = await abrir('desorganizacao_relevante');
    const p = await pendencia(id);
    expect(p.sent_at).not.toBeNull();
    expect(p.saidos).toEqual(['nivel:lider', 'nivel:tecnica_coordenacao']);
    expect(await avisosDe('tecnica', id, /^Ocorrência aberta/)).toHaveLength(1);
  });

  it('o aviso que não saiu sai pela varredura, uma vez só', async () => {
    const queda = quedaNo(() => true);
    const id = await abrir('contencao');
    queda.fim();
    expect(await avisosDe('tecnica', id, /^Ocorrência aberta/)).toHaveLength(0);
    expect(await avisosDe('educador', id, /relato foi pedido/)).toHaveLength(0);
    expect((await pendencia(id)).sent_at).toBeNull();

    /* A pendência recém-nascida ainda pode estar saindo pela própria abertura. */
    await varrer();
    expect((await pendencia(id)).sent_at).toBeNull();

    await envelhecer(id);
    expect(await varrer()).toBeGreaterThanOrEqual(1);
    expect(await avisosDe('tecnica', id, /^Ocorrência aberta/)).toHaveLength(1);
    expect(await avisosDe('educador', id, /relato foi pedido/)).toHaveLength(1);
    expect(await avisosDe('educador2', id, /relato foi pedido/)).toHaveLength(1);
    // Quem abriu já está nela, e não recebe o aviso do próprio relato.
    expect(await avisosDe('lider', id, /relato foi pedido/)).toHaveLength(0);
    expect((await pendencia(id)).sent_at).not.toBeNull();

    await envelhecer(id);
    await varrer();
    expect(await avisosDe('tecnica', id, /^Ocorrência aberta/)).toHaveLength(1);
    expect(await avisosDe('educador', id, /relato foi pedido/)).toHaveLength(1);
  });

  it('a queda no meio da lista: quem já foi avisado não recebe de novo, e o nível que saiu não sai de novo', async () => {
    /* O aviso ao educador2 e o nível da Subgerência falham; o resto sai. */
    const queda = quedaNo((nome, corpo) =>
      (nome === 'notice.requested' && corpo.userId === educador2)
      || (nome === 'escalation.requested' && corpo.level === 'coordenacao_geral'));
    const id = await abrir('contencao');
    queda.fim();
    expect(await avisosDe('educador', id, /relato foi pedido/)).toHaveLength(1);
    expect(await avisosDe('educador2', id, /relato foi pedido/)).toHaveLength(0);
    expect((await pendencia(id)).saidos).toEqual(expect.arrayContaining(['nivel:lider', 'nivel:tecnica_coordenacao', `relato:${educador}`]));

    await envelhecer(id);
    const conta = quedaNo(() => false);
    await varrer();
    conta.fim();
    /* Só o que faltava saiu: um aviso de relato (o educador2) e um nível (a Subgerência). */
    const desta = conta.chamadas.filter((c) => c.corpo?.entityId === id);
    expect(desta.map((c) => c.nome === 'notice.requested' ? `relato:${c.corpo.userId}` : `nivel:${c.corpo.level}`).sort())
      .toEqual(['nivel:coordenacao_geral', `relato:${educador2}`].sort());
    expect(await avisosDe('educador', id, /relato foi pedido/)).toHaveLength(1);
    expect(await avisosDe('educador2', id, /relato foi pedido/)).toHaveLength(1);
    expect((await pendencia(id)).sent_at).not.toBeNull();
  });

  it('o reenvio da fila manda o aviso de relato que nunca saiu, e não fecha antes', async () => {
    const clientOpId = randomUUID();
    const queda = quedaNo(() => true);
    const id = await abrir('contencao', { clientOpId });
    queda.fim();
    expect(await avisosDe('educador', id, /relato foi pedido/)).toHaveLength(0);

    /* O aparelho reenvia a mesma operação antes da varredura. */
    const de = await request(http).post('/api/v1/incidents').set(auth('lider')).send({
      houseId: AI3, categoria: 'contencao', quando: new Date().toISOString(), clientOpId,
      fato: 'Fato fictício registrado pela suíte do aviso que não se perde, com detalhe suficiente.',
    });
    expect([de.status, de.body.id, de.body.duplicada]).toEqual([201, id, true]);
    expect(await avisosDe('educador', id, /relato foi pedido/)).toHaveLength(1);
    expect(await avisosDe('tecnica', id, /^Ocorrência aberta/)).toHaveLength(1);
    expect((await pendencia(id)).sent_at).not.toBeNull();
  });

  it('o reenvio avisa pelo que está gravado, e não pela casa e a categoria do pedido (revisão de segurança da 364)', async () => {
    const clientOpId = randomUUID();
    const queda = quedaNo(() => true);
    const id = await abrir('desorganizacao_relevante', { clientOpId });
    queda.fim();
    const { rows: [{ id: AI4 }] } = await admin.query(`SELECT id FROM house WHERE code='AI4'`);

    /* O mesmo identificador, com outra casa, outra categoria e a marca de saúde. */
    const conta = quedaNo(() => false);
    const de = await request(http).post('/api/v1/incidents').set(auth('lider')).send({
      houseId: AI4, categoria: 'violencia_ou_suspeita', saude: true, quando: new Date().toISOString(), clientOpId,
      fato: 'Fato fictício registrado pela suíte do aviso que não se perde, com detalhe suficiente.',
    });
    conta.fim();
    expect([de.status, de.body.id, de.body.duplicada]).toEqual([201, id, true]);
    const desta = conta.chamadas.filter((c) => c.corpo?.entityId === id && c.nome === 'escalation.requested');
    expect(desta.map((c) => c.corpo.level).sort()).toEqual(['lider', 'tecnica_coordenacao']);
    expect(desta.every((c) => c.corpo.priority === 'alta' && /Desorganização/i.test(c.corpo.title))).toBe(true);
    const { rows } = await admin.query(`SELECT DISTINCT house_id FROM escalation WHERE entity_id = $1`, [id]);
    expect(rows.map((r: any) => r.house_id)).toEqual([AI3]);
  });

  it('duas varreduras não pegam a mesma pendência, e a de três dias é abandonada com aviso no log', async () => {
    const queda = quedaNo(() => true);
    const id = await abrir('desorganizacao_relevante');
    queda.fim();
    await envelhecer(id);
    const pega = async () => (await admin.query(`SELECT incident_id FROM app_ocorrencias_por_avisar(30)`)).rows
      .map((r: any) => r.incident_id).filter((x: string) => x === id);
    expect(await pega()).toEqual([id]);
    expect(await pega()).toEqual([]);
    expect((await pendencia(id)).claimed_until).not.toBeNull();

    const velha = quedaNo(() => true);
    const outra = await abrir('desorganizacao_relevante');
    velha.fim();
    await envelhecer(outra, '4 days');
    await varrer();
    const p = await pendencia(outra);
    expect(p.gave_up_at).not.toBeNull();
    expect(p.sent_at).toBeNull();
    expect(await avisosDe('tecnica', outra, /^Ocorrência aberta/)).toHaveLength(0);
    /* A reservada termina na próxima varredura que a pegar. */
    await envelhecer(id);
    await varrer();
    expect((await pendencia(id)).sent_at).not.toBeNull();
  });

  it('só o servidor varre, só quem abriu anota e marca, e só na transação que abriu', async () => {
    const id = ocorrencias[0];
    for (const [quem, sql] of [
      [lider, `SELECT * FROM app_ocorrencias_por_avisar(30)`],
      [lider, `SELECT app_ocorrencia_a_avisar('${id}')`],
      [educador, `SELECT app_ocorrencia_a_avisar('${id}')`],
      [educador, `SELECT app_ocorrencia_avisada('${id}', 'nivel', 'lider')`],
      [educador, `SELECT app_ocorrencia_concluida('${id}')`],
      [educador, `SELECT * FROM app_aviso_da_ocorrencia('${id}')`],
    ] as const) {
      await comoAplicacao(quem, async () => {
        await expect(admin.query(sql)).rejects.toThrow(/so_o_servidor|fora_de_escopo/);
      });
    }
    /* E a aplicação não lê nem escreve as tabelas direto. */
    for (const tabela of ['incident_notice_pending', 'incident_notice_sent']) {
      await comoAplicacao(lider, async () => {
        await expect(admin.query(`SELECT count(*) FROM ${tabela}`)).rejects.toThrow(/permission denied/);
      });
    }
  });
});
