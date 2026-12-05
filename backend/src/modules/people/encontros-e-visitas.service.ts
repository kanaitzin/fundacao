import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../kernel/database/database.service';
import { AuditService } from '../../kernel/audit/audit.service';
import { AuthenticatedUser } from '../../kernel/contracts';
import { hojeNaInstituicao } from '../../kernel/common/tempo';
import { ESCREVE_ENCONTRO, LE_ENCONTRO, TIPOS_DE_ENCONTRO, rotuloDoLocal } from './encontros-e-visitas.regra';

/**
 * OS ENCONTROS E AS VISITAS NA FAMÍLIA DA CRIANÇA (fase 352, pedido do dono em 05/12).
 *
 * O portão registra quem entrou e saiu (fase 160); aqui fica o que aconteceu: o encontro
 * com a família, a visita familiar na casa ou fora dela, e a visita institucional, com o
 * órgão e se ele veio à casa ou se a criança foi até ele. Nada se apaga (people/1758).
 */
@Injectable()
export class EncontrosEVisitasService {
  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  async listar(user: AuthenticatedUser, personId: string) {
    if (!LE_ENCONTRO.includes(user.role)) {
      throw new ForbiddenException('Os encontros e as visitas são lidos por quem cuida da criança.');
    }
    const { rows } = await this.db.asUser(user.id, (c) => c.query(
      `SELECT e.id, e.tipo, e.local, e.orgao, e.quem, to_char(e.ocorreu_em, 'YYYY-MM-DD') AS dia,
              e.relato, e.written_at AS em, u.full_name AS por
         FROM encontro_ou_visita e JOIN app_user u ON u.id = e.written_by
        WHERE e.person_id = $1
        ORDER BY e.ocorreu_em DESC, e.written_at DESC`, [personId]));
    return {
      podeRegistrar: ESCREVE_ENCONTRO.includes(user.role),
      itens: rows.map((r: any) => ({
        id: r.id, tipo: r.tipo, tipoRotulo: (TIPOS_DE_ENCONTRO as Record<string, string>)[r.tipo] ?? r.tipo,
        local: r.local, localRotulo: rotuloDoLocal(r.tipo, r.local), orgao: r.orgao, quem: r.quem,
        dia: r.dia, relato: r.relato, por: r.por, em: r.em,
      })),
    };
  }

  async registrar(user: AuthenticatedUser, personId: string, input: Record<string, unknown>) {
    if (!ESCREVE_ENCONTRO.includes(user.role)) {
      throw new ForbiddenException('Registra o encontro ou a visita quem acompanhou: a equipe técnica, a coordenação, '
        + 'a gestão, os líderes e os educadores.');
    }
    const texto = (k: string) => (typeof input?.[k] === 'string' ? (input[k] as string).trim() : '');
    const tipo = texto('tipo'), local = texto('local'), orgao = texto('orgao'), quem = texto('quem');
    const relato = texto('relato'), dia = texto('dia');
    if (!(tipo in TIPOS_DE_ENCONTRO)) throw new BadRequestException('Escolha se foi encontro familiar, visita familiar ou visita institucional.');
    if (!['na_casa', 'fora'].includes(local)) throw new BadRequestException('Diga onde foi: na casa ou fora dela.');
    if (tipo === 'visita_institucional' && orgao.length < 2) {
      throw new BadRequestException('Diga qual órgão: por exemplo, Conselho Tutelar, CREAS, Fórum ou Ministério Público.');
    }
    if (orgao.length > 200) throw new BadRequestException('O nome do órgão cabe em até 200 letras.');
    if (quem.length < 2) throw new BadRequestException('Diga quem esteve: o nome e o vínculo, ou quem representou o órgão.');
    if (quem.length > 300) throw new BadRequestException('Quem esteve cabe em até 300 letras.');
    if (relato.length < 10) throw new BadRequestException('Conte como foi, com pelo menos 10 letras.');
    if (relato.length > 4000) throw new BadRequestException('O relato cabe em até 4.000 letras.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dia) || Number.isNaN(Date.parse(`${dia}T12:00:00Z`))) {
      throw new BadRequestException('Diga o dia em que aconteceu.');
    }
    if (dia > hojeNaInstituicao()) throw new BadRequestException('O encontro ou a visita é registrado depois de acontecer: o dia não pode ser futuro.');
    let id: string;
    try {
      const { rows } = await this.db.asUser(user.id, (c) => c.query(
        `SELECT app_registrar_encontro_ou_visita($1, $2, $3, $4, $5, $6::date, $7) AS id`,
        [personId, tipo, local, tipo === 'visita_institucional' ? orgao : null, quem, dia, relato]));
      id = rows[0].id;
    } catch (e: any) {
      const m = String(e?.message ?? '');
      if (m.includes('encontro_sem_permissao')) throw new ForbiddenException('Você não registra encontros e visitas.');
      if (m.includes('pessoa_fora_de_alcance')) throw new NotFoundException('Acolhido não encontrado, ou fora do seu alcance.');
      if (m.includes('encontro_no_futuro')) throw new BadRequestException('O dia não pode ser futuro.');
      throw e;
    }
    await this.audit.log({
      action: 'encontro_ou_visita.registrar', actorId: user.id, institutionId: user.institutionId,
      houseId: await this.audit.casaDoAcolhido(user.id, personId), entity: 'person', entityId: personId,
      detail: { tipo, local },  // o tipo e o local, nunca o relato (§20)
    });
    return { ok: true, id, aviso: `${(TIPOS_DE_ENCONTRO as Record<string, string>)[tipo]} ${tipo === 'encontro_familiar' ? 'registrado' : 'registrada'}, com o seu nome e o dia. Ele aparece na aba Família do perfil.` };
  }
}
