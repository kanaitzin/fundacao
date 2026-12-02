/**
 * A NOTA QUE SE COMPLETA, SE CORRIGE E SE RETIRA (fase 342; decidido pelo dono em 02/12:
 * *quero que seja possível alterar, remover e adicionar novos custos* e *quantas fotos quiserem
 * das notas e comprovantes e DACTEs ou DANFEs*).
 *
 * O que se cobra aqui:
 *  - o que estava em branco se completa sem motivo, e o que tinha valor só se troca com o motivo,
 *    com o antes guardado; o item trocado fica no banco, marcado;
 *  - a nota retirada sai das somas e fica na lista, com quem e o motivo; a certa se lança depois,
 *    e a retirada não volta por cima dela;
 *  - a nota, o DANFE, o DACTE e o comprovante entram quantos forem, no lançamento ou depois; o
 *    papel tirado sai da nota e o arquivo fica;
 *  - a chave do DANFE é conferida pelo dígito, e o CNPJ e o número que ela diz valem;
 *  - a mesma nota noutra casa avisa e segue com a confirmação;
 *  - a aplicação não escreve nas tabelas novas por fora das funções.
 */
import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { Client } from 'pg';
import JSZip from 'jszip';
import { AppModule } from '../src/app.module';
import { montarChave, numeroDaNota } from '../src/kernel/common/chave-da-nota.regra';
import { hojeNaInstituicao } from '../src/kernel/common/tempo';

const SENHA = 'senha-dev-123';
const adminUrl = process.env.DATABASE_URL
  ?? 'postgres://rede_admin:dev-only-change-me@127.0.0.1:5432/rede_acolher';
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/58BAwAI/AL+hc2rNAAAAABJRU5ErkJggg==';
/* Um CNPJ válido que nenhuma outra suíte usa, com letras. */
const CNPJ = '12ABC34501DE35';

describe('A nota que se completa, se corrige e se retira', () => {
  let app: INestApplication, http: any, admin: Client, coord = '', coord4 = '', AI3 = '', AI4 = '';
  const auth = (t: string) => ({ Authorization: `Bearer ${t}` });
  const base = 600_000_000 + Math.floor(Math.random() * 99_999_999);
  let seq = 0;
  const numero = () => String(base + (seq += 7));
  const hoje = hojeNaInstituicao();
  const lancar = (t: string, house: string, extra: Record<string, unknown>) =>
    request(http).post('/api/v1/medications/purchases').set(auth(t))
      .send({ houseId: house, em: hoje, itens: 'Dipirona 500mg, 2 caixas.', ...extra });
  const lista = async () => (await request(http)
    .get(`/api/v1/medications/purchases?houseId=${AI3}&de=${hoje}&ate=${hoje}`).set(auth(coord)).expect(200)).body;

  beforeAll(async () => {
    admin = new Client({ connectionString: adminUrl });
    await admin.connect();
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = mod.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    app.setGlobalPrefix('api/v1');
    await app.init();
    http = app.getHttpServer();
    const entrar = async (email: string) => (await request(http).post('/api/v1/auth/login')
      .send({ email, password: SENHA })).body.token as string;
    coord = await entrar('coord.ai3@paodospobres.dev');
    coord4 = await entrar('coord.ai4@paodospobres.dev');
    ({ rows: [{ id: AI3 }] } = await admin.query(`SELECT id FROM house WHERE code='AI3'`));
    ({ rows: [{ id: AI4 }] } = await admin.query(`SELECT id FROM house WHERE code='AI4'`));
  });
  afterAll(async () => { await app?.close(); await admin?.end(); });

  it('o número da nota se compara do mesmo jeito no banco e na regra', async () => {
    for (const n of ['Nº 000.123', 'NF 123', '0123', '123', 'NFC-e 00045', 'nro. 9', 'A-12', '', '000']) {
      const { rows: [r] } = await admin.query(`SELECT app_numero_da_nota($1) AS n`, [n]);
      expect([n, numeroDaNota(n)]).toEqual([n, r.n]);
    }
  });

  it('a chave do DANFE é conferida, e o CNPJ e o número que ela diz completam a nota', async () => {
    const n = numero();
    const aamm = hoje.slice(2, 4) + hoje.slice(5, 7);
    const chave = montarChave({ aamm, cnpj: CNPJ, numero: n });
    const errada = chave.slice(0, 43) + String((Number(chave[43]) + 1) % 10);
    expect((await lancar(coord, AI3, { chave: errada })).body.message).toMatch(/não confere/);
    expect((await lancar(coord, AI3, { chave, cnpj: '11.222.333/0001-81' })).body.message).toMatch(/A chave diz o CNPJ/);
    expect((await lancar(coord, AI3, { chave, nota: '999' })).body.message).toMatch(/A chave diz a nota número/);
    expect((await lancar(coord, AI3, { chave: chave.slice(0, 40) })).body.message).toMatch(/44 caracteres/);
    /* Com a chave em blocos, como está no papel, e sem CNPJ nem número: ela completa. */
    const r = await lancar(coord, AI3, { chave: chave.replace(/(.{4})/g, '$1 ') });
    expect([r.status, r.body.message]).toEqual([201, undefined]);
    const { rows: [g] } = await admin.query(
      `SELECT supplier_cnpj, invoice_ref, access_key FROM medication_purchase WHERE id = $1`, [r.body.id]);
    expect(g).toEqual({ supplier_cnpj: CNPJ, invoice_ref: n, access_key: chave });
    /* A mesma chave de novo, com o número escrito de outro jeito: repetida. */
    expect((await lancar(coord, AI3, { chave, nota: `Nº 000${n}` })).status).toBe(409);
    const l = (await lista()).linhas.find((x: any) => x.id === r.body.id);
    expect(l.chave).toBe(chave.replace(/(.{4})/g, '$1 ').trim());
  });

  it('a mesma nota noutra casa avisa, e segue com a confirmação', async () => {
    const n = numero();
    expect((await lancar(coord, AI3, { cnpj: CNPJ, nota: n })).status).toBe(201);
    const aviso = await lancar(coord4, AI4, { cnpj: CNPJ, nota: `NF ${n}` });
    expect(aviso.status).toBe(409);
    expect(aviso.body.notaNoutraCasa).toBe(true);
    expect(aviso.body.message).toMatch(/noutra casa/);
    expect(aviso.body.message).not.toMatch(/AI3|Casa 03/);
    const segue = await lancar(coord4, AI4, { cnpj: CNPJ, nota: `NF ${n}`, mesmoNoutraCasa: true });
    expect(segue.status).toBe(201);
  });

  it('o que estava em branco se completa sem motivo, e o que tinha valor só muda com o motivo', async () => {
    const r = await lancar(coord, AI3, {});
    const id = r.body.id;
    const corrigir = (body: any) => request(http).post(`/api/v1/medications/purchases/${id}/corrigir`)
      .set(auth(coord)).send(body);
    /* Completar: o total que faltou, o CNPJ e o número. */
    const c1 = await corrigir({ campos: { totalCentavos: 4590, cnpj: '11.222.333/0001-81', nota: numero() } });
    expect([c1.status, c1.body.message]).toEqual([201, undefined]);
    /* Trocar o que tinha valor sem motivo é recusado; com o motivo, passa. */
    expect((await corrigir({ campos: { totalCentavos: 4950 } })).body.message).toMatch(/motivo/);
    expect((await corrigir({ campos: { totalCentavos: 4950 }, motivo: 'Digitei 45,90 e a nota diz 49,50.' })).status).toBe(201);
    /* Apagar o que está lançado não é corrigir. */
    expect((await corrigir({ campos: { totalCentavos: null }, motivo: 'tirar o valor' })).body.message).toMatch(/Retirar a nota/);
    expect((await corrigir({ campos: { totalCentavos: 4950 }, motivo: 'de novo o mesmo' })).body.message).toMatch(/Nada mudou/);
    expect((await corrigir({ campos: { houseId: AI4 } })).status).toBe(400);
    /* Os itens: os de antes ficam no banco, marcados. */
    const itens = [{ medicamento: 'Dipirona 500mg', quantidade: 2, valorUnitarioCentavos: 1000 }];
    expect((await corrigir({ campos: { itensDaNota: itens } })).status).toBe(201);
    const c2 = await corrigir({ campos: { itensDaNota: [{ medicamento: 'Dipirona 500mg', quantidade: 3, valorUnitarioCentavos: 1650 }] },
      motivo: 'Eram três caixas, como está na nota.' });
    expect([c2.status, c2.body.totalDosItensCentavos]).toEqual([201, 4950]);
    const { rows } = await admin.query(
      `SELECT quantity::float AS q, replaced_at IS NOT NULL AS trocado FROM medication_purchase_item
        WHERE purchase_id = $1 ORDER BY added_at`, [id]);
    expect(rows).toEqual([{ q: 2, trocado: true }, { q: 3, trocado: false }]);

    const l = (await lista()).linhas.find((x: any) => x.id === id);
    expect(l.totalCentavos).toBe(4950);
    expect(l.itensDaNota.map((i: any) => i.quantidade)).toEqual([3]);
    expect(l.mudancas.map((m: any) => m.tipo)).toEqual(['completada', 'corrigida', 'completada', 'corrigida']);
    expect(l.mudancas[1]).toMatchObject({ antes: { totalCentavos: 4590 }, depois: { totalCentavos: 4950 },
      motivo: 'Digitei 45,90 e a nota diz 49,50.' });
    expect(l.mudancas[1].por).toBeTruthy();
  });

  it('a nota retirada sai das somas e fica na lista, e a certa se lança depois', async () => {
    const n = numero();
    const r = await lancar(coord, AI3, { cnpj: CNPJ, nota: n, totalCentavos: 777_00 });
    const antes = await lista();
    const retirar = (id: string, body: any) => request(http).post(`/api/v1/medications/purchases/${id}/retirar`)
      .set(auth(coord)).send(body);
    expect((await retirar(r.body.id, { retirar: true })).body.message).toMatch(/motivo/);
    expect((await retirar(r.body.id, { retirar: true, motivo: 'Lancei a nota da outra semana.' })).status).toBe(201);
    const depois = await lista();
    expect(depois.gastoCentavos).toBe(antes.gastoCentavos - 777_00);
    expect(depois.retiradas).toBe(antes.retiradas + 1);
    const l = depois.linhas.find((x: any) => x.id === r.body.id);
    expect(l.retirada).toMatchObject({ motivo: 'Lancei a nota da outra semana.' });
    expect(l.retirada.por).toBeTruthy();
    /* Retirada, ela não se corrige. */
    expect((await request(http).post(`/api/v1/medications/purchases/${r.body.id}/corrigir`).set(auth(coord))
      .send({ campos: { totalCentavos: 1 }, motivo: 'qualquer coisa' })).body.message).toMatch(/retirada/);
    /* A certa, com o mesmo número, entra; e a retirada não volta por cima dela. */
    const certa = await lancar(coord, AI3, { cnpj: CNPJ, nota: n, totalCentavos: 77_00 });
    expect(certa.status).toBe(201);
    expect((await retirar(r.body.id, { retirar: false, motivo: 'Retirei por engano.' })).status).toBe(409);
    /* O Word não soma a retirada e a diz numa parte própria. */
    const w = await request(http).post('/api/v1/medications/purchases/export').set(auth(coord))
      .send({ houseId: AI3, de: hoje, ate: hoje, finalidade: 'Conferência das notas do dia.' });
    const zip = await JSZip.loadAsync(Buffer.from(w.body.conteudoBase64, 'base64'));
    const texto = (await zip.file('word/document.xml')!.async('string')).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    expect(texto).toMatch(/Notas retiradas/);
    expect(texto).toMatch(/Lancei a nota da outra semana/);
  });

  it('a nota, o DANFE, o DACTE e o comprovante entram quantos forem, e o papel tirado fica guardado', async () => {
    const r = await lancar(coord, AI3, {
      papeis: [{ tipo: 'nota', conteudo: PNG, nomeArquivo: 'nota.png' },
               { tipo: 'comprovante', conteudo: PNG, nomeArquivo: 'pix.png' }],
    });
    expect([r.status, r.body.message]).toEqual([201, undefined]);
    expect((await request(http).post(`/api/v1/medications/purchases/${r.body.id}/papeis`).set(auth(coord))
      .send({ tipo: 'boleto', conteudo: PNG })).status).toBe(400);
    for (const tipo of ['danfe', 'dacte']) {
      const p = await request(http).post(`/api/v1/medications/purchases/${r.body.id}/papeis`).set(auth(coord))
        .send({ tipo, conteudo: PNG, nomeArquivo: `${tipo}.png` });
      expect([tipo, p.status]).toEqual([tipo, 201]);
    }
    let l = (await lista()).linhas.find((x: any) => x.id === r.body.id);
    expect(l.papeis.map((p: any) => p.tipo)).toEqual(['nota', 'comprovante', 'danfe', 'dacte']);
    expect([l.temAnexo, l.temComprovante]).toEqual([true, true]);
    /* Abrir um papel devolve o arquivo inteiro. */
    const aberto = await request(http).get(`/api/v1/medications/purchases/papeis/${l.papeis[1].id}/file`)
      .set(auth(coord)).expect(200);
    expect(aberto.body.arquivo.conteudo).toBe(PNG);
    /* Tirar o comprovante posto por engano: sai da nota, o registro e o arquivo ficam. */
    const tirar = (body: any) => request(http).post(`/api/v1/medications/purchases/papeis/${l.papeis[1].id}/tirar`)
      .set(auth(coord)).send(body);
    expect((await tirar({})).body.message).toMatch(/motivo/);
    expect((await tirar({ motivo: 'Era o comprovante de outra nota.' })).status).toBe(201);
    l = (await lista()).linhas.find((x: any) => x.id === r.body.id);
    expect(l.papeis.map((p: any) => p.tipo)).toEqual(['nota', 'danfe', 'dacte']);
    expect(l.temComprovante).toBe(false);
    expect(l.mudancas.map((m: any) => m.tipo)).toEqual(['papel_tirado']);
    const { rows: [d] } = await admin.query(
      `SELECT removed_at IS NOT NULL AS tirado, storage_key IS NOT NULL AS guardado
         FROM medication_purchase_document WHERE purchase_id = $1 AND kind = 'comprovante'`, [r.body.id]);
    expect(d).toEqual({ tirado: true, guardado: true });
    /* A rota de antes abre o primeiro papel que vale. */
    const nota = await request(http).get(`/api/v1/medications/purchases/${r.body.id}/file`).set(auth(coord)).expect(200);
    expect(nota.body.arquivo.nome).toBe('nota.png');
  });

  it('quem é de fora não vê, não corrige e não junta papel', async () => {
    const r = await lancar(coord, AI3, { cnpj: CNPJ, nota: numero() });
    expect((await request(http).post(`/api/v1/medications/purchases/${r.body.id}/corrigir`).set(auth(coord4))
      .send({ campos: { totalCentavos: 100 } })).status).toBe(404);
    expect((await request(http).post(`/api/v1/medications/purchases/${r.body.id}/retirar`).set(auth(coord4))
      .send({ retirar: true, motivo: 'tentativa de fora' })).status).toBe(404);
    expect((await request(http).post(`/api/v1/medications/purchases/${r.body.id}/papeis`).set(auth(coord4))
      .send({ tipo: 'nota', conteudo: PNG })).status).toBe(404);
  });

  it('a aplicação não escreve nas tabelas da nota por fora das funções', async () => {
    const { rows: [{ id: u }] } = await admin.query(`SELECT id FROM app_user WHERE email='coord.ai3@paodospobres.dev'`);
    const { rows: [{ id: p }] } = await admin.query(`SELECT id FROM medication_purchase WHERE house_id = $1 LIMIT 1`, [AI3]);
    for (const sql of [
      `INSERT INTO medication_purchase_change (purchase_id, house_id, changed_by, kind, before_data, after_data) VALUES ('${p}','${AI3}','${u}','corrigida','{}','{}')`,
      `INSERT INTO medication_purchase_document (purchase_id, house_id, kind, display_name, storage_key, mime, size_bytes, sha256, added_by) VALUES ('${p}','${AI3}','nota','x','k','image/png',1,'s','${u}')`,
      `UPDATE medication_purchase SET withdrawn_at = now() WHERE id = '${p}'`,
      `UPDATE medication_purchase_document SET removed_at = now()`,
    ]) {
      await admin.query('BEGIN');
      try {
        await admin.query('SET LOCAL ROLE rede_app');
        await admin.query(`SELECT set_config('app.user_id', $1, true)`, [u]);
        await expect(admin.query(sql)).rejects.toThrow(/permission denied|row-level security/);
      } finally { await admin.query('ROLLBACK'); }
    }
  });
});
