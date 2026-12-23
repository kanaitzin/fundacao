/**
 * O QUE A REVISÃO DE SEGURANÇA DE 23/12 FECHOU (fase 404), cada item provado antes do conserto:
 *
 *  - 24 KB comprimidos, sem conta nenhuma, paravam o servidor por três segundos; e o corpo
 *    grande com um cabeçalho inventado também;
 *  - a conta da cozinha lia pela API o nome civil, o remédio e a ATA da casa inteira;
 *  - um registro que não entra segurava para sempre a fila sem internet do aparelho;
 *  - o Gestor Geral gravava pela fila o que a porta direta recusa;
 *  - um PDF de 330 bytes levava quase 2 GB para desenhar;
 *  - sem as duas chaves, o servidor de produção subia com as de desenvolvimento.
 */
import { randomUUID } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { Client } from 'pg';
import { AppModule } from '../src/app.module';
import { ConferenciaDeArranque } from '../src/kernel/database/conferencia-de-arranque';
import { paginasDoPdf } from '../src/kernel/documentos/paginas-do-pdf';
import { aCozinhaAbre } from '../src/modules/identity/o-que-a-cozinha-abre.regra';
import { TIPOS_OFFLINE } from '../src/modules/sync/tipos-offline';

const adminUrl = process.env.DATABASE_URL
  ?? 'postgres://rede_admin:dev-only-change-me@127.0.0.1:5432/rede_acolher';

describe('A revisão de segurança de 23/12', () => {
  let app: INestApplication, servidor: any, admin: Client, AI3 = '', AI4 = '';
  const t: Record<string, string> = {};
  const aut = (k: string) => ({ Authorization: `Bearer ${t[k]}` });

  beforeAll(async () => {
    admin = new Client({ connectionString: adminUrl });
    await admin.connect();
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    app.setGlobalPrefix('api/v1');
    await app.listen(0, '127.0.0.1');
    servidor = app.getHttpServer();
    ({ rows: [{ id: AI3 }] } = await admin.query(`SELECT id FROM house WHERE code='AI3'`));
    ({ rows: [{ id: AI4 }] } = await admin.query(`SELECT id FROM house WHERE code='AI4'`));
    for (const [k, email] of Object.entries({
      gestor: 'gestor@paodospobres.dev', cozinha: 'cozinha.ai3@paodospobres.dev',
      educador4: 'educador.ai4@paodospobres.dev', tecnica: 'tecnica.ai3@paodospobres.dev',
    })) {
      t[k] = (await request(servidor).post('/api/v1/auth/login').send({ email, password: 'senha-dev-123' })).body.token;
      expect(t[k]).toBeTruthy();
    }
  });
  afterAll(async () => { await app.close(); await admin.end(); });

  describe('o corpo grande', () => {
    /** Diz o tamanho, manda só o começo e espera a resposta: quem recusa antes de ler responde na hora. */
    const soOComeco = (cabecalhos: Record<string, string>) => new Promise<{ status: number; corpo: any }>((ok, erro) => {
      const req = http.request({
        host: '127.0.0.1', port: (servidor.address() as AddressInfo).port, method: 'POST', path: '/api/v1/auth/login',
        headers: { 'content-type': 'application/json', ...cabecalhos }, timeout: 5000,
      }, (res) => {
        let s = ''; res.on('data', (d) => { s += d; });
        res.on('end', () => { ok({ status: res.statusCode!, corpo: JSON.parse(s) }); req.destroy(); });
      });
      req.on('timeout', () => { req.destroy(); erro(new Error('o servidor ficou esperando o corpo inteiro')); });
      req.on('error', (e) => erro(e));
      req.write('{"email":"');
    });

    it('comprimido é recusado sem abrir', async () => {
      const bomba = gzipSync(Buffer.from(`{"a":[${'1,'.repeat(200_000)}1]}`));
      expect(bomba.length).toBeLessThan(4000);
      const r = await request(servidor).post('/api/v1/auth/login')
        .set({ 'Content-Type': 'application/json', 'Content-Encoding': 'gzip' }).send(bomba as any);
      expect(r.status).toBe(415);
      expect(r.body.message).toMatch(/comprimido/);
    });

    it('sem sessão, ou com uma inventada, é recusado sem ser lido', async () => {
      const grande = { 'content-length': String(20 * 1024 * 1024) };
      for (const cab of [grande, { ...grande, authorization: 'Bearer inventado' }, { 'transfer-encoding': 'chunked' }]) {
        const r = await soOComeco(cab as Record<string, string>);
        expect(r.status).toBe(401);
        expect(r.corpo.message).toMatch(/sessão terminou/);
      }
    });

    it('acima do limite, a recusa fala do tamanho, com sessão ou sem', async () => {
      const r = await soOComeco({ 'content-length': String(30 * 1024 * 1024) });
      expect([r.status, /grande demais/.test(r.corpo.message)]).toEqual([413, true]);
    });

    it('de quem entrou, chega à rota', async () => {
      const r = await request(servidor).post('/api/v1/sync/push').set(aut('tecnica'))
        .send({ operacoes: [], enche: 'x'.repeat(2 * 1024 * 1024) });
      expect(r.status).toBe(400);
      expect(r.body.message).toBe('Nada a sincronizar.');
    });
  });

  describe('a conta da cozinha', () => {
    const rotas = () => ((app.getHttpAdapter().getInstance() as any).router.stack as any[])
      .filter((l) => l.route)
      .flatMap((l) => Object.keys(l.route.methods).map((m) => ({ metodo: m, caminho: String(l.route.path) })));

    it('só abre a parte dela: toda outra rota do servidor recusa', async () => {
      const semSessao = /\/health$|\/auth\/(login|primeiro-acesso|esqueci-a-senha|convite\/)/;
      const todas = rotas().filter((r) => ['get', 'post', 'patch', 'put', 'delete'].includes(r.metodo) && !semSessao.test(r.caminho)
        && r.caminho !== '/api/v1');
      expect(todas.length).toBeGreaterThan(400);
      const abertas: string[] = [];
      let fechadas = 0;
      for (const r of todas) {
        const url = r.caminho.replace(/:[A-Za-z]+/g, randomUUID());
        if (aCozinhaAbre(url)) continue;
        const res = await (request(servidor) as any)[r.metodo](`${url}?houseId=${AI3}`).set(aut('cozinha')).send(r.metodo === 'get' ? undefined : {});
        if (res.status === 403 && /conta da cozinha/.test(res.body.message)) fechadas++;
        else abertas.push(`${r.metodo} ${r.caminho} ${res.status}`);
      }
      expect(abertas).toEqual([]);
      expect(fechadas).toBeGreaterThan(350);
    });

    it('e a parte dela abre: os pedidos, a restrição sem o motivo, o plano do dia e os encontros', async () => {
      for (const url of ['/users/me', '/houses', '/notifications', `/people/kitchen-requests?houseId=${AI3}`,
        `/reports/kitchen?houseId=${AI3}`, `/reports/period/kitchen-plan?houseId=${AI3}`,
        `/alignments/funcionario-do-mes?houseId=${AI3}`]) {
        const r = await request(servidor).get(`/api/v1${url}`).set(aut('cozinha'));
        expect([url, r.status]).toEqual([url, 200]);
      }
    });

    it('nenhum jeito de escrever o endereço passa pela lista', () => {
      for (const u of ['/api/v1/people/kitchen-requests/../x/dossie', '/api/v1/people', '/api/v1/people/kitchen-requestsx',
        '/api/v1/reports/period', '/api/v1/houses/x', '/api/v1/api/v1/houses/x/y']) {
        const real = new URL(u, 'http://x').pathname;
        expect([u, aCozinhaAbre(real)]).toEqual([u, false]);
      }
    });
  });

  describe('a fila sem internet', () => {
    const ocorrencia = (houseId: string, extra: any = {}) => ({
      clientOpId: randomUUID(), kind: 'incident.open', houseId, happenedAt: new Date().toISOString(),
      queuedAt: new Date().toISOString(),
      payload: { categoria: 'conflito_agressao', quando: new Date().toISOString(), fato: 'Registro fictício da fila.', medidasImediatas: 'Nenhuma.', ...extra },
    });
    const manda = (k: string, operacoes: any[]) =>
      request(servidor).post('/api/v1/sync/push').set(aut(k)).send({ operacoes });

    it('o que não entra não segura o seguinte, e volta com frase', async () => {
      const deAntes = ocorrencia(AI3); // o educador é da AI4: escreveu na casa de antes
      const boa = ocorrencia(AI4);
      const r = await manda('educador4', [deAntes, null, 'x', { ...ocorrencia(AI4), happenedAt: 'ontem' },
        { ...ocorrencia(AI4), houseId: 'AI4' }, boa]);
      expect(r.status).toBe(201);
      const s = r.body.resultados.map((x: any) => x.status);
      expect(s.slice(0, 5)).toEqual(Array(5).fill('rejeitada'));
      expect([r.body.resultados[5].motivo, s[5]]).toEqual([undefined, 'aplicada']);
      expect(r.body.podeLimpar).toEqual([boa.clientOpId]);
      expect(r.body.resultados[0].motivo).toMatch(/continua neste aparelho/);
      expect(JSON.stringify(r.body)).not.toMatch(/row-level|violates|invalid input|relation|sync_conflict/i);
      const { rows } = await admin.query(`SELECT status FROM offline_operation WHERE client_op_id = $1`, [deAntes.clientOpId]);
      expect(rows).toEqual([{ status: 'rejeitada' }]);
    });

    it('o Gestor Geral também só lê por aqui', async () => {
      const kinds = TIPOS_OFFLINE.filter((x) => x.oGestorSoLe).map((x) => x.kind);
      const r = await manda('gestor', kinds.map((kind) => ({
        clientOpId: randomUUID(), kind, houseId: AI3, happenedAt: new Date().toISOString(), payload: {} })));
      expect(r.body.resultados.map((x: any) => x.status)).toEqual(kinds.map(() => 'rejeitada'));
      expect(r.body.resultados.every((x: any) => /acompanha esta parte e não registra/.test(x.motivo))).toBe(true);
    });

    it('a marca da fila é a mesma da rota direta', () => {
      const rota: Record<string, [string, string]> = {
        'ata.note': ['shifts/shifts', "@Post('ata/:ataId/notes')"],
        'activity.record': ['activities/activities', "@Post(':id/record')"],
        'activity.acknowledge': ['activities/activities', "@Post(':id/acknowledge')"],
        'check.mark': ['checks/checks', "@Post(':id/mark')"],
        'handover.sign': ['shifts/shifts', "@Post(':id/handover')"],
        'handover.receipt': ['shifts/shifts', "@Post(':id/receipt')"],
        'health.evolution': ['nursing/nursing', "@Post('evolutions')"],
        'incident.open': ['incidents/incidents', '@Post()'],
        'medication.confirm': ['medications/medications', "/confirm')"],
      };
      for (const tipo of TIPOS_OFFLINE) {
        const [arquivo, marca] = rota[tipo.kind] ?? ['', ''];
        expect([tipo.kind, !!arquivo]).toEqual([tipo.kind, true]);
        const codigo = readFileSync(join(__dirname, `../src/modules/${arquivo}.controller.ts`), 'utf8');
        const i = codigo.indexOf(marca);
        expect([tipo.kind, i > 0]).toEqual([tipo.kind, true]);
        expect([tipo.kind, codigo.slice(i, i + marca.length + 30).includes('@OGestorSoLe()')]).toEqual([tipo.kind, tipo.oGestorSoLe]);
      }
    });
  });

  it('a página que se diz enorme é desenhada num tamanho que cabe', async () => {
    const pdf = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n'
      + '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 14400 14400]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF');
    const r = await paginasDoPdf(pdf, 1);
    expect(r).toMatchObject({ total: 1 });
    expect(r.falhou).toBeUndefined();
    /* A largura e a altura, do cabeçalho do PNG. */
    expect(r.paginas[0].readUInt32BE(16) * r.paginas[0].readUInt32BE(20)).toBeLessThan(6_100_000);
  });

  it('em produção, sem as duas chaves próprias o servidor não sobe', async () => {
    const antes = { ...process.env };
    const conferir = () => new ConferenciaDeArranque({ query: async () => { throw new Error('passou das chaves'); } } as any).onApplicationBootstrap();
    try {
      process.env.NODE_ENV = 'production';
      delete process.env.SESSION_PEPPER; delete process.env.CREDENTIAL_KEY;
      await expect(conferir()).rejects.toThrow(/SESSION_PEPPER, CREDENTIAL_KEY/);
      process.env.SESSION_PEPPER = 'um-valor-proprio-bem-comprido';
      process.env.CREDENTIAL_KEY = 'troque-este-valor-em-producao-e-guarde-fora-do-backup';
      await expect(conferir()).rejects.toThrow(/CREDENTIAL_KEY sem um valor próprio/);
      process.env.CREDENTIAL_KEY = 'outro-valor-proprio-bem-comprido';
      await expect(conferir()).rejects.toThrow('passou das chaves');
    } finally {
      for (const k of ['NODE_ENV', 'SESSION_PEPPER', 'CREDENTIAL_KEY']) {
        if (antes[k] === undefined) delete process.env[k]; else process.env[k] = antes[k];
      }
    }
  });
});
