import {
  BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException,
} from '@nestjs/common';
import { DatabaseService } from '../../kernel/database/database.service';
import { EventBus } from '../../kernel/events/event-bus.service';
import { AuthenticatedUser } from '../../kernel/contracts';
import { hojeNaInstituicao } from '../../kernel/common/tempo';
import { DECIDE_A_ESPERA, LE_METRICAS_DE_VISITA, NAO_PODE_ENTRAR, REGISTRA_O_DESFECHO } from './portao-das-casas.regra';

/**
 * O PORTÃO DAS OITO CASAS (fase 354, pedido de 05/12).
 *
 * A portaria é uma só para todas as casas: ela vê o portão de cada casa da instituição, com a
 * cor e o nome de cada uma na tela. Cada casa tem um limite de entradas por hora, que o Gestor
 * Geral e a Subgerência definem. Com a hora cheia, a portaria registra que a pessoa aguarda,
 * a casa é avisada e libera ou não, e a portaria registra se a pessoa entrou ou foi embora.
 *
 * As métricas são por CASA: quantas visitas, quanto tempo, a hora de mais movimento, as esperas.
 * Nunca por criança nem por visitante (a regra da fase 160: quantidade de visitas não é
 * avaliação da família).
 */
/** A data, em texto, n dias antes (a conta é de calendário, sem fuso). */
function diasAntes(dia: string, n: number): string {
  const d = new Date(`${dia}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() - n);
  return d.toISOString().slice(0, 10);
}

const MUITO_LONGO = 'O texto passa do tamanho. Escreva o essencial, em poucas linhas.';

/** Texto livre do portão com tamanho (fase 355): a nota volta em toda leitura das oito casas. */
function textoCurto(v: unknown, max: number, frase = MUITO_LONGO) {
  if (v === undefined || v === null) return;
  if (typeof v !== 'string') throw new BadRequestException('O texto veio num formato que o sistema não lê.');
  if (v.trim().length > max) throw new BadRequestException(frase);
}

@Injectable()
export class PortaoDasCasasService {
  constructor(
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(EventBus) private readonly bus: EventBus,
  ) {}

  private traduz(e: any): never {
    const m = String(e?.message ?? '');
    if (m.includes('fora_de_escopo') || m.includes('visitante_inexistente')) {
      throw new NotFoundException('Visitante não encontrado, ou fora do seu alcance.');
    }
    if (m.includes('nao_pode_entrar')) throw new ForbiddenException(NAO_PODE_ENTRAR);
    if (m.includes('espera_inexistente')) throw new NotFoundException('Esta espera não foi encontrada.');
    if (m.includes('documento_obrigatorio')) {
      throw new BadRequestException('Diga qual documento foi conferido no portão (ex.: RG, CPF).');
    }
    if (m.includes('visita_ja_aberta')) {
      throw new ConflictException('Este visitante já está com uma visita aberta. Registre a saída antes.');
    }
    if (m.includes('espera_ja_aberta')) throw new ConflictException('Este visitante já está aguardando a casa.');
    if (m.includes('fora_do_combinado:')) {
      throw new ForbiddenException(`${m.split('fora_do_combinado:')[1].trim()} A entrada fora do `
        + 'combinado só com exceção da coordenação, da equipe técnica ou do líder.');
    }
    if (m.includes('hora_nao_esta_cheia')) {
      throw new ConflictException('A hora desta casa ainda tem lugar. Registre a entrada.');
    }
    if (m.includes('espera_e_da_casa')) {
      throw new ForbiddenException('Quem libera a visita é a equipe da casa.');
    }
    if (m.includes('espera_encerrada')) throw new ConflictException('Esta espera já terminou.');
    if (m.includes('espera_ja_decidida')) throw new ConflictException('A casa já respondeu sobre esta espera.');
    if (m.includes('motivo_obrigatorio')) {
      throw new BadRequestException('Para não liberar, escreva o motivo. A portaria vai dizer à pessoa.');
    }
    if (m.includes('espera_vencida')) {
      throw new ConflictException('Esta espera é de outro dia. Registre que a pessoa foi embora; se ela voltou, comece de novo.');
    }
    if (m.includes('crianca_nao_esta_na_casa')) {
      throw new ConflictException('A criança não está mais nesta casa. A entrada não pode ser registrada por esta espera.');
    }
    if (m.includes('visitante_sem_autorizacao')) {
      throw new ForbiddenException('A autorização de visita desta pessoa mudou depois que a casa liberou. Fale com a casa.');
    }
    if (m.includes('texto_longo')) throw new BadRequestException(MUITO_LONGO);
    if (m.includes('espera_nao_liberada')) {
      throw new ForbiddenException('A casa ainda não liberou esta visita.');
    }
    if (m.includes('limite_e_da_gestao')) {
      throw new ForbiddenException('O limite de visitas por hora desta casa é da gestão, da coordenação dela e do líder da portaria.');
    }
    if (m.includes('desfecho_da_portaria')) {
      throw new ForbiddenException('Quem registra se a pessoa entrou ou foi embora é a portaria.');
    }
    if (e?.code === '23505') {
      throw new ConflictException('Isto acabou de ser registrado por outra pessoa. Atualize a tela.');
    }
    if (m.includes('limite_invalido')) {
      throw new BadRequestException('O limite vai de 1 a 60 visitas por hora, ou fica sem limite.');
    }
    if (m.includes('metricas_da_portaria')) {
      throw new ForbiddenException('As métricas das visitas são da portaria, da coordenação e da gestão.');
    }
    if (m.includes('periodo_invalido')) {
      throw new BadRequestException('Escolha um período de até um ano, com o início antes do fim.');
    }
    throw e;
  }

  /** As casas do portão de quem pergunta, com o resumo de agora. */
  async casas(user: AuthenticatedUser) {
    const rows = await this.db.asUser(user.id, async (c) =>
      (await c.query(`SELECT p.*, app_define_limite_de_visitas(p.house_id) AS define
                         FROM app_portao_das_casas() p`)).rows);
    return {
      // Quem define o limite (06/12): a gestão e a Subgerência, a coordenação na sua casa e o
      // líder da portaria. O banco diz, casa por casa, e confere de novo ao gravar.
      podeDefinirLimite: rows.some((r: any) => r.define === true),
      podeRegistrarDesfecho: REGISTRA_O_DESFECHO.includes(user.role),
      podeVerMetricas: LE_METRICAS_DE_VISITA.includes(user.role),
      podeDecidirEspera: DECIDE_A_ESPERA.includes(user.role),
      casas: rows.map((r: any) => ({
        id: r.house_id, codigo: r.codigo, nome: r.nome,
        limitePorHora: r.limite === null ? null : Number(r.limite),
        entradasNaHora: Number(r.na_hora), naCasaAgora: Number(r.na_casa),
        aguardando: Number(r.aguardando), visitasHoje: Number(r.visitas_hoje),
        horaCheia: r.limite !== null && Number(r.na_hora) >= Number(r.limite),
        podeDefinirLimite: r.define === true,
      })),
    };
  }

  /** Quem aguarda a casa, nas casas do portão de quem pergunta. */
  async esperas(user: AuthenticatedUser) {
    const rows = await this.db.asUser(user.id, async (c) =>
      (await c.query(`SELECT * FROM app_esperas_do_portao()`)).rows);
    return rows.map((r: any) => ({
      id: r.id, casaId: r.house_id, visitante: r.visitante, acolhido: r.acolhido,
      chegouEm: r.chegou_em, nota: r.nota,
      decisao: r.decisao as 'liberada' | 'nao_liberada' | null,
      decididoEm: r.decidido_em, decididoPor: r.decidido_por, notaDaCasa: r.nota_da_casa,
    }));
  }

  /** As visitas do dia numa casa, com a duração e as observações. */
  async visitasDoDia(user: AuthenticatedUser, houseId: string, dia?: string) {
    const rows = await this.db.asUser(user.id, async (c) =>
      (await c.query(`SELECT * FROM app_visitas_do_dia_no_portao($1, $2::date)`, [houseId, dia ?? null])).rows,
    ).catch((e) => this.traduz(e));
    return rows.map((r: any) => ({
      id: r.id, visitante: r.visitante, acolhido: r.acolhido,
      entrouEm: r.entrou_em, saiuEm: r.saiu_em, minutos: Number(r.minutos),
      notaEntrada: r.nota_entrada, notaSaida: r.nota_saida,
      excecao: r.excecao, pelaEspera: r.pela_espera,
      /* Para a portaria, a observação da equipe da casa vem só como *a casa deixou observação*
         (decisão de 06/12): o texto é da casa. */
      notaEntradaDaCasa: !!r.nota_entrada_da_casa, notaSaidaDaCasa: !!r.nota_saida_da_casa,
    }));
  }

  /** A hora está cheia: a pessoa aguarda, e a casa é avisada. */
  async aguardar(user: AuthenticatedUser, input: { contatoId?: string; documento?: string; nota?: string }) {
    textoCurto(input.documento, 60, 'O documento conferido passa do tamanho. Escreva só o tipo e o número.');
    textoCurto(input.nota, 500);
    const r = await this.db.asUser(user.id, async (c) => {
      const { rows: [x] } = await c.query(`SELECT * FROM app_visita_aguardar($1, $2, $3)`,
        [input.contatoId, input.documento ?? '', input.nota ?? null]);
      return x;
    }).catch((e) => this.traduz(e));
    /* A casa: a equipe de plantão, a técnica e a coordenação, e o Líder Noturno Geral, que também
       libera e responde pela noite das oito (decisão de 06/12). Sem o nome do visitante nem o da
       criança no aviso: quem abre o sino vê na Portaria. */
    for (const level of ['equipe', 'tecnica_coordenacao', 'lider_noturno']) {
      await this.bus.publish('escalation.requested', {
        level, entity: 'visit_wait', entityId: r.espera,
        reason: 'visita aguardando a casa',
        title: 'Uma visita aguarda a casa no portão',
        body: 'A hora das visitas está cheia. Veja na Portaria e diga se a pessoa pode entrar.',
        priority: 'alta', groupKey: `espera:${r.espera}`,
      }, { actorId: user.id, houseId: r.casa });
    }
    return { id: r.espera, aviso: 'A casa foi avisada. A pessoa aguarda, e a resposta aparece aqui.' };
  }

  /** A casa libera ou não. Quem registrou a espera recebe a resposta no sino. */
  async decidir(user: AuthenticatedUser, esperaId: string, input: { liberar?: boolean; nota?: string }) {
    if (typeof input.liberar !== 'boolean') {
      throw new BadRequestException('Diga se a visita está liberada ou não.');
    }
    textoCurto(input.nota, 500);
    const w = await this.db.asUser(user.id, async (c) => {
      await c.query(`SELECT app_visita_decidir($1, $2, $3)`, [esperaId, input.liberar, input.nota ?? null]);
      const { rows: [x] } = await c.query(
        `SELECT house_id, arrived_by FROM visit_wait WHERE id = $1`, [esperaId]);
      return x;
    }).catch((e) => this.traduz(e));
    if (w?.arrived_by) {
      await this.bus.publish('notice.requested', {
        userId: w.arrived_by,
        title: input.liberar ? 'A casa liberou a visita que aguardava' : 'A casa não liberou a visita que aguardava',
        body: 'Veja na Portaria, em Aguardando a casa.',
        priority: 'alta', entity: 'visit_wait', entityId: esperaId,
      }, { actorId: user.id, houseId: w.house_id });
    }
    return { ok: true, aviso: input.liberar
      ? 'Visita liberada. A portaria registra a entrada.'
      : 'Visita não liberada, com o seu motivo. A portaria avisa a pessoa.' };
  }

  /** A portaria registra se a pessoa entrou ou foi embora. */
  async desfecho(user: AuthenticatedUser, esperaId: string, input: { entrou?: boolean; nota?: string }) {
    if (typeof input.entrou !== 'boolean') {
      throw new BadRequestException('Diga se a pessoa entrou ou foi embora.');
    }
    textoCurto(input.nota, 500);
    const visita = await this.db.asUser(user.id, async (c) => {
      const { rows: [x] } = await c.query(`SELECT app_visita_desfecho($1, $2, $3) AS v`,
        [esperaId, input.entrou, input.nota ?? null]);
      return x?.v ?? null;
    }).catch((e) => this.traduz(e));
    return { ok: true, visitaId: visita, aviso: input.entrou
      ? 'Entrada registrada, liberada pela casa.'
      : 'Registrado que a pessoa foi embora.' };
  }

  /** O limite de entradas por hora de uma casa: gestão, Subgerência, coordenação dela, líder da portaria. */
  async definirLimite(user: AuthenticatedUser, input: { houseId?: string; porHora?: number | null; motivo?: string }) {
    if (!input.houseId) throw new BadRequestException('Escolha a casa.');
    if (input.porHora !== null && input.porHora !== undefined && typeof input.porHora !== 'number') {
      throw new BadRequestException('O limite vai de 1 a 60 visitas por hora, ou fica sem limite.');
    }
    textoCurto(input.motivo, 300);
    const por = input.porHora === null || input.porHora === undefined ? null : input.porHora;
    if (por !== null && (!Number.isInteger(por) || por < 1 || por > 60)) {
      throw new BadRequestException('O limite vai de 1 a 60 visitas por hora, ou fica sem limite.');
    }
    await this.db.asUser(user.id, (c) =>
      c.query(`SELECT app_definir_limite_de_visitas($1, $2, $3)`, [input.houseId, por, input.motivo ?? null]),
    ).catch((e) => this.traduz(e));
    return { ok: true, aviso: por === null
      ? 'Esta casa fica sem limite de visitas por hora.'
      : `Limite de ${por} ${por === 1 ? 'visita' : 'visitas'} por hora nesta casa.` };
  }

  /** As métricas das visitas por casa, num período. */
  async metricas(user: AuthenticatedUser, de?: string, ate?: string) {
    const fim = ate ?? hojeNaInstituicao();
    const inicio = de ?? diasAntes(fim, 29);
    const [linhas, horarios] = await this.db.asUser(user.id, async (c) => [
      (await c.query(`SELECT * FROM app_metricas_das_visitas($1::date, $2::date)`, [inicio, fim])).rows,
      (await c.query(`SELECT * FROM app_visitas_por_horario($1::date, $2::date)`, [inicio, fim])).rows,
    ]).catch((e) => this.traduz(e));
    return {
      de: inicio, ate: fim,
      casas: linhas.map((r: any) => ({
        casaId: r.house_id, visitas: Number(r.visitas),
        minutosMedio: r.minutos_medio === null ? null : Number(r.minutos_medio),
        minutosMaisLonga: r.minutos_mais_longa === null ? null : Number(r.minutos_mais_longa),
        comObservacao: Number(r.com_observacao), excecoes: Number(r.excecoes),
        esperas: Number(r.esperas), liberadas: Number(r.liberadas),
        naoLiberadas: Number(r.nao_liberadas), foramEmbora: Number(r.foram_embora),
        horaDePico: r.hora_de_pico === null ? null : Number(r.hora_de_pico),
        visitasNoPico: Number(r.visitas_no_pico),
      })),
      porHora: horarios.filter((h: any) => h.tipo === 'hora')
        .map((h: any) => ({ casaId: h.house_id, hora: Number(h.chave), visitas: Number(h.n) })),
      porDiaDaSemana: horarios.filter((h: any) => h.tipo === 'dia_da_semana')
        .map((h: any) => ({ casaId: h.house_id, dia: Number(h.chave), visitas: Number(h.n) })),
    };
  }
}
