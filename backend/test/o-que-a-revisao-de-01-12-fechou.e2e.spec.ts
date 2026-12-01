/**
 * O QUE A REVISÃO DO BANCO DE 01/12 ACHOU NAS FASES 323 A 326, FECHADO (fase 328).
 *
 * Tudo aqui roda como o papel da aplicação (`rede_app`), com a identidade de quem pede, numa
 * transação desfeita no fim: a prova é o que o banco deixa fazer, e não o que a tela mostra.
 *
 *  - a coordenação trocava o acompanhante da internação para a cozinha por UPDATE, e a
 *    cozinha passava a ler a internação (nursing/1735);
 *  - o ex-acompanhante desativado continuava lendo a internação (1735);
 *  - a escala aceitava gente de outra instituição, e a linha podia nascer com outro autor (identity/1736);
 *  - o Gestor Geral de uma instituição lia a escala e a auditoria de outra (1736, 1737 a 1739).
 *
 * E o que a revisão do banco da fase 330 achou nas 1741 a 1745, fechado nas 1746 a 1748:
 *  - o Gestor Geral de outra instituição lia e gravava o "não se aplica" da criança desacolhida,
 *    e a cozinha lia o porquê (people/1747);
 *  - o próximo encontro da coordenação, registrado pela Coordenação Geral que saiu, não chegava a
 *    ninguém quando a casa não tinha outra coordenação (alignments/1746);
 *  - o ranking creditava a atividade a quem registrou, e cada criança marcada valia um registro
 *    (reports/1748). A corrida do aviso dobrado se prova com duas conexões, fora do Jest.
 */
import { Client } from 'pg';

const adminUrl = process.env.DATABASE_URL
  ?? 'postgres://rede_admin:dev-only-change-me@127.0.0.1:5432/rede_acolher';

describe('O que a revisão do banco de 01/12 achou, fechado', () => {
  let admin: Client;
  const id: Record<string, string> = {};

  beforeAll(async () => {
    admin = new Client({ connectionString: adminUrl });
    await admin.connect();
    const conta = async (email: string) =>
      (await admin.query(`SELECT id, institution_id FROM app_user WHERE email = $1`, [email])).rows[0];
    const coord = await conta('coord.ai3@paodospobres.dev');
    id.coord3 = coord.id; id.instA = coord.institution_id;
    id.educ = (await conta('educador.ai3@paodospobres.dev')).id;
    id.cozinha = (await conta('cozinha.ai3@paodospobres.dev')).id;
    id.gestorA = (await conta('gestor@paodospobres.dev')).id;
    id.ai3 = (await admin.query(`SELECT id FROM house WHERE code = 'AI3'`)).rows[0].id;
    /* Uma criança da Casa 03 sem internação aberta. */
    id.crianca = (await admin.query(`
      SELECT s.person_id FROM house_stay s
       WHERE s.house_id = $1 AND s.status = 'ativa'
         AND NOT EXISTS (SELECT 1 FROM hospitalization h WHERE h.person_id = s.person_id AND h.ended_at IS NULL)
       ORDER BY s.person_id LIMIT 1`, [id.ai3])).rows[0].person_id;
  });
  afterAll(async () => { await admin.end(); });

  /** Monta o que precisa como dono, roda como a aplicação com a identidade dada, e desfaz tudo. */
  const naTransacao = async (fn: (como: (quem: string) => Promise<void>, dono: () => Promise<void>) => Promise<void>) => {
    await admin.query('BEGIN');
    try {
      await fn(
        async (quem) => {
          await admin.query('SET LOCAL ROLE rede_app');
          await admin.query(`SELECT set_config('app.user_id', $1, true)`, [quem]);
        },
        async () => { await admin.query('RESET ROLE'); await admin.query(`SELECT set_config('app.user_id', '', true)`); });
    } finally { await admin.query('ROLLBACK'); }
  };

  const internacaoComAcompanhante = async (acompanhante: string) => {
    /* O gatilho da 1725 pergunta a instituição de quem grava: a montagem grava como a coordenação. */
    await admin.query(`SELECT set_config('app.user_id', $1, true)`, [id.coord3]);
    const { rows: [h] } = await admin.query(
      `INSERT INTO hospitalization (person_id, house_id, hospital, reason, started_at, opened_by)
       VALUES ($1, $2, 'Hospital fictício', 'Conferência da revisão de 01/12', now(), $3) RETURNING id`,
      [id.crianca, id.ai3, id.coord3]);
    const { rows: [c] } = await admin.query(
      `INSERT INTO hospitalization_companion (hospitalization_id, user_id, from_date, assigned_by)
       VALUES ($1, $2, app_hoje(), $3) RETURNING id`, [h.id, acompanhante, id.coord3]);
    return { hosp: h.id as string, comp: c.id as string };
  };

  it('a coordenação não troca o acompanhante da internação para a cozinha (1735)', async () => {
    await naTransacao(async (como) => {
      const { comp } = await internacaoComAcompanhante(id.educ);
      await como(id.coord3);
      await expect(admin.query(`UPDATE hospitalization_companion SET user_id = $1 WHERE id = $2`,
        [id.cozinha, comp])).rejects.toThrow(/permission denied/);
    });
    await naTransacao(async (como) => {
      const { comp } = await internacaoComAcompanhante(id.educ);
      await como(id.coord3);
      const r = await admin.query(`UPDATE hospitalization_companion SET to_date = app_hoje() WHERE id = $1`, [comp]);
      expect(r.rowCount).toBe(1);   // o fim do acompanhamento continua sendo gravado
    });
  });

  it('o ex-acompanhante com a conta desativada não lê a internação (1735)', async () => {
    await naTransacao(async (como, dono) => {
      const { hosp } = await internacaoComAcompanhante(id.educ);
      await como(id.educ);
      expect((await admin.query(`SELECT count(*)::int AS n FROM hospitalization WHERE id = $1`, [hosp])).rows[0].n).toBe(1);
      await dono();
      await admin.query(`UPDATE app_user SET active = false WHERE id = $1`, [id.educ]);
      await como(id.educ);
      expect((await admin.query(`SELECT count(*)::int AS n FROM hospitalization WHERE id = $1`, [hosp])).rows[0].n).toBe(0);
    });
  });

  it('a escala recusa gente de outra instituição e a linha nasce com quem a gravou (1736)', async () => {
    await naTransacao(async (como) => {
      const { rows: [inst] } = await admin.query(`INSERT INTO institution (name) VALUES ('Instituição fictícia B') RETURNING id`);
      const { rows: [de_fora] } = await admin.query(
        `INSERT INTO app_user (institution_id, email, full_name, password_hash, role)
         VALUES ($1, 'educ.b@instituicao-b.dev', 'Educador Fictício B', 'x', 'educador') RETURNING id`, [inst.id]);
      await como(id.coord3);
      await expect(admin.query(
        `INSERT INTO shift_assignment (house_id, user_id, on_date, period, created_by)
         VALUES ($1, $2, app_hoje(), 'diurno', $3)`, [id.ai3, de_fora.id, id.coord3])).rejects.toThrow(/não é da instituição/);
    });
    await naTransacao(async (como) => {
      await como(id.coord3);
      await expect(admin.query(
        `INSERT INTO shift_assignment (house_id, user_id, on_date, period, created_by)
         VALUES ($1, $2, app_hoje(), 'diurno', $3)`, [id.ai3, id.educ, id.gestorA])).rejects.toThrow(/row-level security/);
    });
  });

  it('o "não se aplica" é da própria instituição e lido por quem cadastra (1747)', async () => {
    await naTransacao(async (como, dono) => {
      const { rows: [inst] } = await admin.query(`INSERT INTO institution (name) VALUES ('Instituição fictícia B') RETURNING id`);
      const { rows: [gestorB] } = await admin.query(
        `INSERT INTO app_user (institution_id, email, full_name, password_hash, role)
         VALUES ($1, 'gestor.b2@instituicao-b.dev', 'Gestor Fictício B', 'x', 'gestor_geral') RETURNING id`, [inst.id]);
      /* Uma criança da instituição A sem acolhimento ativo: é o ramo que não conferia instituição. */
      const { rows: [fora] } = await admin.query(
        `SELECT p.id FROM person p WHERE p.institution_id = $1
            AND NOT EXISTS (SELECT 1 FROM house_stay s WHERE s.person_id = p.id AND s.status = 'ativa') LIMIT 1`, [id.instA]);
      if (fora) {
        await admin.query(`INSERT INTO cadastro_nao_se_aplica (person_id, item, reason, written_by)
                           VALUES ($1, 'escola', 'Registro da conferência da revisão.', $2)`, [fora.id, id.coord3]);
        await como(gestorB.id);
        expect((await admin.query(`SELECT count(*)::int AS n FROM cadastro_nao_se_aplica WHERE person_id = $1`,
          [fora.id])).rows[0].n).toBe(0);
        await admin.query('SAVEPOINT antes_da_recusa');
        await expect(admin.query(`SELECT app_cadastro_nao_se_aplica($1, 'familia', 'Tentativa de outra instituição.')`,
          [fora.id])).rejects.toThrow(/pessoa_fora_de_alcance/);
        await admin.query('ROLLBACK TO SAVEPOINT antes_da_recusa');
        await dono();
      }
      await admin.query(`INSERT INTO cadastro_nao_se_aplica (person_id, house_id, item, reason, written_by)
                         VALUES ($1, $2, 'rg', 'Bebê de quatro meses, o RG se faz depois.', $3)`, [id.crianca, id.ai3, id.coord3]);
      await como(id.cozinha);
      expect((await admin.query(`SELECT count(*)::int AS n FROM cadastro_nao_se_aplica WHERE person_id = $1`,
        [id.crianca])).rows[0].n).toBe(0);
      await dono();
      await como(id.coord3);
      expect((await admin.query(`SELECT count(*)::int AS n FROM cadastro_nao_se_aplica WHERE person_id = $1`,
        [id.crianca])).rows[0].n).toBeGreaterThanOrEqual(1);
    });
  });

  it('o próximo encontro da coordenação, de quem registrou e saiu, chega à Coordenação Geral (1746)', async () => {
    await naTransacao(async (como, dono) => {
      const { rows: [cgSaiu] } = await admin.query(
        `INSERT INTO app_user (institution_id, email, full_name, password_hash, role, todas_as_casas, active)
         VALUES ($1, 'cg.saiu@paodospobres.dev', 'Coordenação Geral Que Saiu', 'x', 'coordenador', true, false) RETURNING id`, [id.instA]);
      const { rows: [cgNova] } = await admin.query(
        `INSERT INTO app_user (institution_id, email, full_name, password_hash, role, todas_as_casas)
         VALUES ($1, 'cg.nova@paodospobres.dev', 'Coordenação Geral Nova', 'x', 'coordenador', true) RETURNING id`, [id.instA]);
      const { rows: [enc] } = await admin.query(
        `INSERT INTO staff_alignment (institution_id, subject_id, house_id, periodicity, met_on, positives, next_on,
                                      written_by, subject_role)
         VALUES ($1, $2, $3, 'mensal', app_hoje() - 30, 'Conduziu a casa com cuidado no mês.', app_hoje(), $4, 'coordenador')
         RETURNING id`, [id.instA, id.coord3, id.ai3, cgSaiu.id]);
      /* Nenhuma outra coordenação ativa da casa: só a Coordenação Geral recebe. */
      await admin.query(`UPDATE app_user SET active = false
                          WHERE role = 'coordenador' AND NOT todas_as_casas AND id <> $1
                            AND id IN (SELECT user_id FROM user_house_assignment WHERE house_id = $2)`, [id.coord3, id.ai3]);
      const { rows: [enf] } = await admin.query(`SELECT id FROM app_user WHERE email = 'enfermagem@paodospobres.dev'`);
      await como(enf.id);
      const { rows } = await admin.query(`SELECT out_id, out_autor, out_registrou FROM app_alinhamentos_que_chegam($1)`, [id.ai3]);
      const doEncontro = rows.filter((r: any) => r.out_id === enc.id);
      expect(doEncontro.map((r: any) => r.out_autor)).toContain(cgNova.id);
      expect(doEncontro.every((r: any) => r.out_registrou === false)).toBe(true);
      /* E a segunda chamada não manda de novo. */
      const { rows: denovo } = await admin.query(`SELECT out_id FROM app_alinhamentos_que_chegam($1)`, [id.ai3]);
      expect(denovo.some((r: any) => r.out_id === enc.id)).toBe(false);
      await dono();
    });
  });

  it('o encontro da coordenação de quem saiu vai à Coordenação Geral, e não à colega da casa (1751)', async () => {
    await naTransacao(async (como, dono) => {
      const { rows: [cgSaiu] } = await admin.query(
        `INSERT INTO app_user (institution_id, email, full_name, password_hash, role, todas_as_casas, active)
         VALUES ($1, 'cg.saiu.1751@paodospobres.dev', 'Coordenação Geral Que Saiu', 'x', 'coordenador', true, false) RETURNING id`, [id.instA]);
      const { rows: [cgNova] } = await admin.query(
        `INSERT INTO app_user (institution_id, email, full_name, password_hash, role, todas_as_casas)
         VALUES ($1, 'cg.nova.1751@paodospobres.dev', 'Coordenação Geral Nova', 'x', 'coordenador', true) RETURNING id`, [id.instA]);
      /* Uma segunda coordenação ativa da casa: ela não lê o encontro da colega (1734). */
      const { rows: [colega] } = await admin.query(
        `INSERT INTO app_user (institution_id, email, full_name, password_hash, role)
         VALUES ($1, 'coord.colega.1751@paodospobres.dev', 'Coordenação Colega', 'x', 'coordenador') RETURNING id`, [id.instA]);
      await admin.query(
        `INSERT INTO user_house_assignment (user_id, house_id, role, valid_from) VALUES ($1, $2, 'coordenador', app_hoje() - 30)`,
        [colega.id, id.ai3]);
      const { rows: [enc] } = await admin.query(
        `INSERT INTO staff_alignment (institution_id, subject_id, house_id, periodicity, met_on, positives, next_on,
                                      written_by, subject_role)
         VALUES ($1, $2, $3, 'mensal', app_hoje() - 30, 'Conduziu a casa com cuidado no mês.', app_hoje(), $4, 'coordenador')
         RETURNING id`, [id.instA, id.coord3, id.ai3, cgSaiu.id]);
      /* A resposta da pessoa (1750): vai à Coordenação Geral, e não à colega. */
      await como(id.coord3);
      const { rows: resposta } = await admin.query(`SELECT q FROM app_quem_recebe_a_resposta($1) AS q`, [enc.id]);
      expect(resposta.map((r: any) => r.q)).toContain(cgNova.id);
      expect(resposta.map((r: any) => r.q)).not.toContain(colega.id);
      await dono();
      /* O aviso do próximo encontro (1746): o mesmo caminho. */
      const { rows: [enf] } = await admin.query(`SELECT id FROM app_user WHERE email = 'enfermagem@paodospobres.dev'`);
      await como(enf.id);
      const { rows } = await admin.query(`SELECT out_id, out_autor FROM app_alinhamentos_que_chegam($1)`, [id.ai3]);
      const doEncontro = rows.filter((r: any) => r.out_id === enc.id).map((r: any) => r.out_autor);
      expect(doEncontro).toContain(cgNova.id);
      expect(doEncontro).not.toContain(colega.id);
      await dono();
    });
  });

  it('o ranking credita a atividade a quem fez, e conta a chamada uma vez por pessoa (1748)', async () => {
    const { rows } = await admin.query(
      `SELECT proname, prosrc FROM pg_proc WHERE proname IN ('app_ranking_das_casas', 'app_ranking_das_pessoas')`);
    for (const f of rows) {
      expect(f.prosrc).toContain('coalesce(e2.performed_by, e2.user_id)');
      expect(f.prosrc).toContain('DISTINCT ON (r2.check_id, r2.recorded_by)');
    }
  });

  it('o Gestor Geral de outra instituição não lê a escala nem a auditoria desta (1736)', async () => {
    await naTransacao(async (como, dono) => {
      const { rows: [inst] } = await admin.query(`INSERT INTO institution (name) VALUES ('Instituição fictícia B') RETURNING id`);
      const { rows: [gestorB] } = await admin.query(
        `INSERT INTO app_user (institution_id, email, full_name, password_hash, role)
         VALUES ($1, 'gestor.b@instituicao-b.dev', 'Gestor Fictício B', 'x', 'gestor_geral') RETURNING id`, [inst.id]);
      const { rows: [escala] } = await admin.query(
        `INSERT INTO shift_assignment (house_id, user_id, on_date, period, created_by)
         VALUES ($1, $2, app_hoje(), 'diurno', $3) RETURNING id`, [id.ai3, id.educ, id.coord3]);
      const { rows: [aud] } = await admin.query(
        `INSERT INTO audit_event (actor_id, institution_id, house_id, action, entity, entity_id)
         VALUES ($1, $2, $3, 'staff.update', 'app_user', $1) RETURNING id`, [id.coord3, id.instA, id.ai3]);
      const vistos = async () => ({
        escala: (await admin.query(`SELECT count(*)::int AS n FROM shift_assignment WHERE id = $1`, [escala.id])).rows[0].n,
        auditoria: (await admin.query(`SELECT count(*)::int AS n FROM audit_event WHERE id = $1`, [aud.id])).rows[0].n,
      });
      await como(gestorB.id);
      expect(await vistos()).toEqual({ escala: 0, auditoria: 0 });
      await dono();
      await como(id.gestorA);
      expect(await vistos()).toEqual({ escala: 1, auditoria: 1 });
    });
  });
});
