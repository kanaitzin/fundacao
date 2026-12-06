/**
 * QUEM NÃO ENTRA (fase 356, escolhido pelo dono em 06/12; era o F19 da pauta).
 *
 *  1. A equipe técnica e a coordenação marcam, no contato da criança, que a pessoa NÃO PODE
 *     ENTRAR, com o motivo (obrigatório) e, se houver, até quando. O educador não marca, e a
 *     coordenação de outra casa nem acha o contato.
 *  2. A portaria vê, por casa, só o nome, a foto e até quando: nem a criança nem o motivo.
 *     A pessoa sai da lista de quem pode entrar.
 *  3. Ninguém entra nem aguarda por um contato impedido, por caminho nenhum: a entrada, a
 *     exceção da casa e a gravação direta na tabela são recusadas.
 *  4. No perfil, todos que leem os contatos veem a marca; o motivo, só técnica, coordenação e gestão.
 *  5. Nada se apaga: encerrar pede o motivo; o impedimento vencido deixa de valer sozinho; a
 *     auditoria leva a casa e nunca o motivo.
 *
 * Os contatos desta suíte são fictícios e ficam inativos no fim.
 */
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { Client } from 'pg';
import { AppModule } from '../src/app.module';
import { entrarPelaPrimeiraVez } from './setup/a-senha-dela';

const SENHA = 'senha-dev-123';
const adminUrl = process.env.DATABASE_URL
  ?? 'postgres://rede_admin:dev-only-change-me@127.0.0.1:5432/rede_acolher';
const MOTIVO = 'Medida protetiva de afastamento (fictícia).';

describe('Quem não entra', () => {
  let app: INestApplication, http: any, admin: Client;
  const t: Record<string, string> = {};
  const ids: Record<string, string> = {};
  const criados: string[] = [];

  const login = async (email: string) =>
    (await request(http).post('/api/v1/auth/login').send({ email, password: SENHA })).body.token as string;
  const auth = (k: string) => ({ Authorization: `Bearer ${t[k]}` });
  const get = (k: string, url: string) => request(http).get(`/api/v1${url}`).set(auth(k));
  const post = (k: string, url: string, body: any = {}) => request(http).post(`/api/v1${url}`).set(auth(k)).send(body);

  const visitante = async (nome: string, crianca?: string, cpf?: string) => {
    const { rows: [r] } = await admin.query(
      `INSERT INTO person_contact (person_id, name, bond, visit_authorized, visit_authorized_by,
                                   visit_authorized_at, visit_weekdays, visit_from, visit_to,
                                   created_by, updated_by, cpf)
       VALUES ($1, $2, 'tio', true, $3, now(), '{0,1,2,3,4,5,6}', '00:00', '23:59', $3, $3, $4)
       RETURNING id`, [crianca ?? ids.crianca, nome, ids.gestorId, cpf ?? null]);
    criados.push(r.id);
    return r.id as string;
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
    for (const [k, email] of Object.entries({
      gestor: 'gestor@paodospobres.dev', coord3: 'coord.ai3@paodospobres.dev',
      coord4: 'coord.ai4@paodospobres.dev', educador3: 'educador.ai3@paodospobres.dev',
      tecnica3: 'tecnica.ai3@paodospobres.dev',
    })) t[k] = await login(email);
    ({ rows: [{ id: ids.AI3 }] } = await admin.query(`SELECT id FROM house WHERE code='AI3'`));
    ({ rows: [{ id: ids.gestorId }] } = await admin.query(
      `SELECT id FROM app_user WHERE email='gestor@paodospobres.dev'`));
    ({ rows: [{ person_id: ids.crianca }] } = await admin.query(
      `SELECT person_id FROM house_stay
        WHERE house_id = $1 AND status = 'ativa' AND NOT app_ausente_da_casa(person_id, app_hoje())
        ORDER BY person_id LIMIT 2`, [ids.AI3]));
    ({ rows: [, { person_id: ids.irmao }] } = await admin.query(
      `SELECT person_id FROM house_stay
        WHERE house_id = $1 AND status = 'ativa' AND NOT app_ausente_da_casa(person_id, app_hoje())
        ORDER BY person_id LIMIT 2`, [ids.AI3]));
    const email = `portaria.356.${Date.now()}@paodospobres.dev`;
    const r = await post('coord3', '/staff',
      { nome: 'Porteiro de Quem Não Entra (fictício)', email, cargo: 'portaria', casaId: ids.AI3 });
    expect(r.status).toBe(201);
    ids.portariaId = r.body.id;
    t.portaria = await entrarPelaPrimeiraVez(http, email, r.body.senhaInicial);
    ids.v1 = await visitante('Padrasto Impedido (fictício)');
    ids.v2 = await visitante('Tio Liberado (fictício)');
    /* A mesma pessoa, pelo CPF, como contato de duas crianças da casa. */
    ids.v3 = await visitante('Pai Dos Dois (fictício)', ids.crianca, '52998224725');
    ids.v3irmao = await visitante('Pai Dos Dois (fictício)', ids.irmao, '52998224725');
    ids.v4 = await visitante('Tia Que Estava Dentro (fictícia)');
  });

  afterAll(async () => {
    await admin.query(`UPDATE visit SET ended_at = now(), ended_by = $2
                        WHERE contact_id = ANY($1::uuid[]) AND ended_at IS NULL`, [criados, ids.gestorId]);
    await admin.query(`UPDATE contact_bar SET ended_at = now(), ended_by = $2,
                              end_reason = 'Fim da conferência da fase 356.'
                        WHERE contact_id = ANY($1::uuid[]) AND ended_at IS NULL`, [criados, ids.gestorId]);
    await admin.query(`UPDATE person_contact SET visit_authorized = false, active = false,
                              ended_reason = 'Visitante fictício da conferência da fase 356.'
                        WHERE id = ANY($1::uuid[])`, [criados]);
    await app.close(); await admin.end();
  });

  it('o educador não marca; o motivo é obrigatório; a data não pode ter passado; a outra casa não acha', async () => {
    expect((await post('educador3', `/people/contacts/${ids.v1}/impedir`, { motivo: MOTIVO })).status).toBe(403);
    /* A portaria não alcança a criança: nem acha o contato. */
    expect([403, 404]).toContain((await post('portaria', `/people/contacts/${ids.v1}/impedir`, { motivo: MOTIVO })).status);
    expect((await post('tecnica3', `/people/contacts/${ids.v1}/impedir`, { motivo: 'curto' })).status).toBe(400);
    expect((await post('tecnica3', `/people/contacts/${ids.v1}/impedir`,
      { motivo: MOTIVO, ate: '2001-01-01' })).status).toBe(400);
    expect((await post('tecnica3', `/people/contacts/${ids.v1}/impedir`,
      { motivo: MOTIVO, ate: 'amanhã' })).status).toBe(400);
    expect((await post('coord4', `/people/contacts/${ids.v1}/impedir`, { motivo: MOTIVO })).status).toBe(404);
    /* O gestor lê o motivo, mas não marca. */
    expect((await post('gestor', `/people/contacts/${ids.v1}/impedir`, { motivo: MOTIVO })).status).toBe(403);
  });

  it('a técnica marca, e marcar de novo é recusado; a auditoria leva a casa e não o motivo', async () => {
    const r = await post('tecnica3', `/people/contacts/${ids.v1}/impedir`, { motivo: MOTIVO });
    expect(r.status).toBe(201);
    expect((await post('coord3', `/people/contacts/${ids.v1}/impedir`, { motivo: MOTIVO })).status).toBe(409);
    const { rows: [a] } = await admin.query(
      `SELECT house_id, detail::text AS detail FROM audit_event
        WHERE action = 'visita.impedimento' AND entity_id = $1 ORDER BY at DESC LIMIT 1`, [ids.v1]);
    expect(a.house_id).toBe(ids.AI3);
    expect(a.detail).not.toContain('protetiva');
  });

  it('a portaria vê só o nome, a foto e até quando, e a pessoa sai da lista de quem pode entrar', async () => {
    const r = await get('portaria', `/people/portaria/quem-nao-entra?houseId=${ids.AI3}`);
    expect(r.status).toBe(200);
    const p = r.body.pessoas.find((x: any) => x.contatoId === ids.v1);
    expect(p).toBeTruthy();
    expect(Object.keys(p).sort()).toEqual(['ate', 'contatoId', 'nome', 'nomeSocial', 'temFoto']);
    expect(JSON.stringify(r.body)).not.toContain('protetiva');
    const hoje = await get('portaria', `/people/portaria/hoje?houseId=${ids.AI3}`);
    const lista = hoje.body.visitantes.map((v: any) => v.contatoId);
    expect(lista).not.toContain(ids.v1);
    expect(lista).toContain(ids.v2);
    /* A foto do impedido ainda se confere no portão: sem foto, é o 404 de quem não tem foto. */
    const f = await get('portaria', `/people/portaria/visitante/${ids.v1}/foto`);
    expect(f.status).toBe(404);
    expect(f.body.message).toContain('ainda não tem foto');
    /* A equipe da casa, que também registra visita, lê a mesma lista; a outra casa, não. */
    expect((await get('educador3', `/people/portaria/quem-nao-entra?houseId=${ids.AI3}`)).status).toBe(200);
    expect([403, 404]).toContain((await get('coord4', `/people/portaria/quem-nao-entra?houseId=${ids.AI3}`)).status);
  });

  it('ninguém entra nem aguarda por um contato impedido, nem pela exceção da casa', async () => {
    const e = await post('portaria', '/people/portaria/visitas', { contatoId: ids.v1, documento: 'RG' });
    expect(e.status).toBe(403);
    expect(e.body.message).toContain('não pode entrar');
    const x = await post('coord3', '/people/portaria/visitas',
      { contatoId: ids.v1, documento: 'RG', excecao: 'Exceção da coordenação (fictícia).' });
    expect(x.status).toBe(403);
    /* Nem gravando direto na tabela. */
    await expect(admin.query(
      `INSERT INTO visit (house_id, person_id, contact_id, document_checked, started_by)
       VALUES ($1, $2, $3, 'RG', $4)`, [ids.AI3, ids.crianca, ids.v1, ids.gestorId]))
      .rejects.toThrow(/nao_pode_entrar/);
    await expect(admin.query(
      `INSERT INTO visit_wait (house_id, person_id, contact_id, document_checked, arrived_by)
       VALUES ($1, $2, $3, 'RG', $4)`, [ids.AI3, ids.crianca, ids.v1, ids.gestorId]))
      .rejects.toThrow(/nao_pode_entrar/);
  });

  it('no perfil, a marca para quem lê os contatos; o motivo só para a técnica, a coordenação e a gestão', async () => {
    const ed = await get('educador3', `/people/${ids.crianca}/contacts`);
    const c1 = ed.body.find((c: any) => c.id === ids.v1);
    expect(c1.naoPodeEntrar).toBeTruthy();
    expect(c1.naoPodeEntrar.motivo).toBeNull();
    expect(c1.podeMarcarQueNaoEntra).toBe(false);
    expect(ed.body.find((c: any) => c.id === ids.v2).naoPodeEntrar).toBeNull();
    for (const k of ['tecnica3', 'coord3', 'gestor']) {
      const r = await get(k, `/people/${ids.crianca}/contacts`);
      expect(r.body.find((c: any) => c.id === ids.v1).naoPodeEntrar.motivo).toBe(MOTIVO);
    }
    expect((await get('tecnica3', `/people/${ids.crianca}/contacts`)).body
      .find((c: any) => c.id === ids.v1).podeMarcarQueNaoEntra).toBe(true);
  });

  it('o impedimento vencido deixa de valer, e um novo fecha o vencido', async () => {
    await admin.query(`UPDATE contact_bar SET valid_to = app_hoje() - 1 WHERE contact_id = $1 AND ended_at IS NULL`, [ids.v1]);
    const hoje = await get('portaria', `/people/portaria/hoje?houseId=${ids.AI3}`);
    expect(hoje.body.visitantes.map((v: any) => v.contatoId)).toContain(ids.v1);
    const amanha = (await admin.query(`SELECT (app_hoje() + 1)::text AS d`)).rows[0].d;
    const r = await post('coord3', `/people/contacts/${ids.v1}/impedir`, { motivo: MOTIVO, ate: amanha });
    expect(r.status).toBe(201);
    const { rows } = await admin.query(
      `SELECT ended_at IS NULL AS aberto, valid_to::text AS ate FROM contact_bar WHERE contact_id = $1 ORDER BY created_at`, [ids.v1]);
    expect(rows.length).toBe(2);
    expect(rows[0].aberto).toBe(false);
    expect(rows[1]).toEqual({ aberto: true, ate: amanha });
    const q = await get('portaria', `/people/portaria/quem-nao-entra?houseId=${ids.AI3}`);
    expect(q.body.pessoas.find((x: any) => x.contatoId === ids.v1).ate).toBe(amanha);
  });

  it('encerrar pede o motivo e é da técnica e da coordenação; depois a pessoa entra', async () => {
    expect((await post('educador3', `/people/contacts/${ids.v1}/impedimento/encerrar`,
      { motivo: 'A medida foi revogada (fictício).' })).status).toBe(403);
    expect((await post('coord3', `/people/contacts/${ids.v1}/impedimento/encerrar`, { motivo: 'curto' })).status).toBe(400);
    expect((await post('coord3', `/people/contacts/${ids.v2}/impedimento/encerrar`,
      { motivo: 'A medida foi revogada (fictício).' })).status).toBe(404);
    const r = await post('coord3', `/people/contacts/${ids.v1}/impedimento/encerrar`,
      { motivo: 'A medida foi revogada (fictício).' });
    expect(r.status).toBe(201);
    const { rows: [b] } = await admin.query(
      `SELECT count(*)::int AS n FROM contact_bar WHERE contact_id = $1`, [ids.v1]);
    expect(b.n).toBe(2);
    const e = await post('portaria', '/people/portaria/visitas', { contatoId: ids.v1, documento: 'RG' });
    expect(e.status).toBe(201);
  });

  it('as revisões: o corpo com tipo errado, o CPF, a mesma pessoa no contato do irmão, a espera e a folha', async () => {
    expect((await post('tecnica3', `/people/contacts/${ids.v3}/impedir`, { motivo: 12345678901 })).status).toBe(400);
    /* Quem aguardava a casa vai embora quando é impedido. */
    const { rows: [w] } = await admin.query(
      `INSERT INTO visit_wait (house_id, person_id, contact_id, document_checked, arrived_by)
       VALUES ($1, $2, $3, 'RG', $4) RETURNING id`, [ids.AI3, ids.crianca, ids.v3, ids.portariaId]);
    expect((await post('tecnica3', `/people/contacts/${ids.v3}/impedir`, { motivo: MOTIVO })).status).toBe(201);
    const { rows: [fim] } = await admin.query(`SELECT outcome FROM visit_wait WHERE id = $1`, [w.id]);
    expect(fim.outcome).toBe('foi_embora');
    /* O mesmo CPF, como contato do irmão na mesma casa, também não entra. */
    const irmao = await post('portaria', '/people/portaria/visitas', { contatoId: ids.v3irmao, documento: 'RG' });
    expect(irmao.status).toBe(403);
    const hoje = await get('portaria', `/people/portaria/hoje?houseId=${ids.AI3}`);
    expect(hoje.body.visitantes.map((v: any) => v.contatoId)).not.toContain(ids.v3irmao);
    /* O CPF inteiro de quem não entra não se abre no portão. */
    expect((await post('portaria', `/people/portaria/visitante/${ids.v3}/cpf`)).status).toBe(404);
    /* A folha em papel da guarita não lista quem não entra. */
    const folha = await get('coord3', `/people/portaria/folha?houseId=${ids.AI3}`);
    expect(folha.status).toBe(200);
    expect(JSON.stringify(folha.body)).not.toContain('Pai Dos Dois');
    expect(JSON.stringify(folha.body)).toContain('Tio Liberado');
  });

  it('quem foi impedido com a visita aberta continua no portão até a saída, e a portaria não lê a criança', async () => {
    const e = await post('portaria', '/people/portaria/visitas', { contatoId: ids.v4, documento: 'RG' });
    expect(e.status).toBe(201);
    expect((await post('coord3', `/people/contacts/${ids.v4}/impedir`, { motivo: MOTIVO })).status).toBe(201);
    const hoje = await get('portaria', `/people/portaria/hoje?houseId=${ids.AI3}`);
    const v = hoje.body.visitantes.find((x: any) => x.contatoId === ids.v4);
    expect(v?.visitaAberta?.id).toBeTruthy();
    expect(v.foraDoCombinado).toMatch(/Não pode entrar/);
    const dia = await get('portaria', `/people/portaria/visitas-do-dia?houseId=${ids.AI3}`);
    const linha = (dia.body.visitas ?? dia.body).find((x: any) => x.visitante === 'Tia Que Estava Dentro (fictícia)');
    expect(linha).toBeTruthy();
    expect(linha.acolhido).toBeNull();
    expect((await post('portaria', `/people/portaria/visitas/${v.visitaAberta.id}/saida`, {})).status).toBe(201);
    const depois = await get('portaria', `/people/portaria/hoje?houseId=${ids.AI3}`);
    expect(depois.body.visitantes.map((x: any) => x.contatoId)).not.toContain(ids.v4);
  });

  it('a aplicação não lê nem escreve a tabela direto', async () => {
    const { rows } = await admin.query(
      `SELECT has_table_privilege('rede_app', 'contact_bar', 'SELECT') AS le,
              has_table_privilege('rede_app', 'contact_bar', 'INSERT') AS escreve,
              has_function_privilege('rede_app', 'app_marca_quem_nao_entra(uuid)', 'EXECUTE') AS ajudante,
              has_function_privilege('rede_app', 'app_contato_impedido(uuid)', 'EXECUTE') AS sim_ou_nao`);
    /* O sim ou não do impedimento é da aplicação desde a revisão da 356: a folha em papel o usa. */
    expect(rows[0]).toEqual({ le: false, escreve: false, ajudante: false, sim_ou_nao: true });
  });
});
