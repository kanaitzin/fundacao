import { Body, Controller, Get, Inject, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { SessionGuard, CurrentUser } from '../identity';
import { AuthenticatedUser } from '../../kernel/contracts';
import { hojeNaInstituicao } from '../../kernel/common/tempo';
import { ActivitiesService } from './activities.service';
import { AgendaService } from './agenda.service';
import { DataDoDia, HoraDoDia } from '../../kernel/common/data-do-dia.pipe';
import { RegistroDaRota } from '../../kernel/common/registro-da-rota.guard';
import { OGestorSoLe } from '../../kernel/common/o-gestor-so-le.guard';

@Controller('activities')
@UseGuards(SessionGuard)
export class ActivitiesController {
  constructor(
    @Inject(ActivitiesService) private readonly activities: ActivitiesService,
    @Inject(AgendaService) private readonly agenda: AgendaService,
  ) {}

  // ---- Agenda da linha do tempo: marcar com data e hora, semanas à frente ----

  /** Tipos, repetições e dias da semana — a tela não inventa a lista. */
  @Get('agenda/options')
  opcoesAgenda() { return this.agenda.opcoes(); }

  /** Projeção de um período: o que cai em cada dia, sem materializar nada. */
  @Get('agenda')
  verAgenda(@CurrentUser() user: AuthenticatedUser,
            @Query('houseId', ParseUUIDPipe) houseId: string,
            @Query('de', DataDoDia) de: string, @Query('ate', DataDoDia) ate: string,
            @Query('personId') personId?: string) {
    return this.agenda.agenda(user, houseId, de ?? hojeNaInstituicao(),
      ate ?? hojeNaInstituicao(), personId || undefined);
  }

  /** Compromissos vigentes da casa — para revisar o que continua marcado. */
  @Get('agenda/commitments')
  compromissos(@CurrentUser() user: AuthenticatedUser,
               @Query('houseId', ParseUUIDPipe) houseId: string) {
    return this.agenda.vigentes(user, houseId);
  }

  /** Equipe que pode ser nomeada, com quem está na escala daquele horário. */
  @Get('agenda/staff')
  equipeDaAgenda(@CurrentUser() user: AuthenticatedUser,
                 @Query('houseId', ParseUUIDPipe) houseId: string,
                 @Query('data', DataDoDia) data: string, @Query('hora', HoraDoDia) hora: string) {
    return this.agenda.equipeDisponivel(user, houseId, data ?? hojeNaInstituicao(), hora ?? '12:00');
  }

  /** O que ainda está marcado para a criança, para a folha da saída (fase 401). */
  @RegistroDaRota('personId', 'person')
  @Get('agenda/saida/:personId')
  daSaida(@CurrentUser() user: AuthenticatedUser,
          @Param('personId', ParseUUIDPipe) personId: string) {
    return this.agenda.daSaida(user, personId);
  }

  @Post('agenda')
  marcar(@CurrentUser() user: AuthenticatedUser, @Body() body: any) {
    return this.agenda.marcar(user, body);
  }

  @Post('agenda/generate')
  materializar(@CurrentUser() user: AuthenticatedUser,
               @Body() body: { houseId: string; date?: string }) {
    return this.agenda.gerarDoDia(user, body.houseId, body.date);
  }

  /**
   * Desmarcar UMA ocorrência — sem cancelar a série.
   *
   * Duas rotas e não uma com booleano: desmarcar exige motivo e remarcar não,
   * e uma rota que às vezes exige e às vezes não é uma rota que se erra.
   */
  @Post('agenda/:id/skip')
  desmarcar(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
            @Body() body: { data: string; motivo: string }) {
    return this.agenda.desmarcarOcorrencia(user, id, body?.data, body?.motivo ?? '');
  }

  @Post('agenda/:id/unskip')
  remarcar(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
           @Body() body: { data: string }) {
    return this.agenda.remarcarOcorrencia(user, id, body?.data);
  }

  @Post('agenda/:id/cancel')
  encerrar(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
           @Body() body: { motivo: string }) {
    return this.agenda.cancelar(user, id, body?.motivo ?? '');
  }

  @Get()
  list(@CurrentUser() user: AuthenticatedUser,
       @Query('houseId', ParseUUIDPipe) houseId: string,
       @Query('date', DataDoDia) date?: string,
       @Query('personId') personId?: string,
       @Query('mine') mine?: string) {
    return this.activities.listDay(user, houseId, date ?? hojeNaInstituicao(), {
      personId: personId || undefined, onlyMine: mine === 'true',
    });
  }

  @Post('generate-day')
  @OGestorSoLe()
  generate(@CurrentUser() user: AuthenticatedUser, @Body() body: { houseId: string; date?: string }) {
    return this.activities.generateDay(user, body.houseId, body.date ?? hojeNaInstituicao());
  }

  @Post('urgent')
  @OGestorSoLe()
  urgent(@CurrentUser() user: AuthenticatedUser, @Body() body: any) {
    return this.activities.createUrgent(user, body);
  }

  /** "Concluí tudo até agora": só as coletivas, como ato declarado (fase 181). */
  @Post('complete-collective')
  @OGestorSoLe()
  concluirColetivas(@CurrentUser() user: AuthenticatedUser, @Body() body: { houseId?: string }) {
    return this.activities.concluirColetivas(user, body?.houseId ?? '');
  }

  // Comandos específicos, não update genérico (§25)
  @Post(':id/acknowledge')
  @OGestorSoLe()
  ack(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
      @Body() body: { device?: string; offline?: boolean }) {
    return this.activities.acknowledge(user, id, body ?? {});
  }

  @Post(':id/record')
  @OGestorSoLe()
  record(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
         @Body() body: any) {
    return this.activities.record(user, id, body);
  }

  /** Passar adiante a atividade em aberto: o líder do turno dela, a técnica e a coordenação. */
  @Post(':id/delegate')
  @OGestorSoLe()
  delegate(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
           @Body() body: { paraId: string; motivo: string }) {
    return this.activities.delegate(user, id, body?.paraId, body?.motivo ?? '');
  }

  /** Painel do plantão — visível a toda a equipe do turno. */
  @Get('shift-board')
  shiftBoard(@CurrentUser() user: AuthenticatedUser,
             @Query('houseId') houseId: string, @Query('date', DataDoDia) date?: string) {
    return this.activities.shiftBoard(user, houseId, date);
  }

  @Post(':id/substitution')
  @OGestorSoLe()
  substitution(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
               @Body() body: { motivo: string }) {
    return this.activities.requestSubstitution(user, id, body?.motivo ?? '');
  }

  @Get('substitutions')
  subs(@CurrentUser() user: AuthenticatedUser, @Query('houseId', ParseUUIDPipe) houseId: string) {
    return this.activities.listSubstitutions(user, houseId);
  }

  @Post('substitutions/:id/assign')
  @OGestorSoLe()
  assign(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
         @Body() body: { substitutoId: string; nota?: string }) {
    return this.activities.assignSubstitute(user, id, body.substitutoId, body.nota);
  }

  @Post('substitutions/:id/decline')
  @OGestorSoLe()
  decline(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
          @Body() body: { motivo: string }) {
    return this.activities.declineSubstitution(user, id, body?.motivo ?? '');
  }

  @Post('mark-unconfirmed')
  @OGestorSoLe()
  unconfirmed(@CurrentUser() user: AuthenticatedUser,
              @Body() body: { houseId: string; minutos?: number }) {
    return this.activities.markUnconfirmed(user, body.houseId, body.minutos ?? 60);
  }
}
