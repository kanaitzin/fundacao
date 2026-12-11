import { RegistroDaRota } from '../../kernel/common/registro-da-rota.guard';
import { Body, Controller, Get, Inject, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { SessionGuard, CurrentUser } from '../identity';
import { AuthenticatedUser } from '../../kernel/contracts';
import { hojeNaInstituicao } from '../../kernel/common/tempo';
import { EducacaoService } from './educacao.service';
import { NursingService } from './nursing.service';
import { InternacaoService } from './internacao.service';
import { HealthSummaryService } from './health-summary.service';
import { DataDoDia, CorpoConferido } from '../../kernel/common/data-do-dia.pipe';
import { OGestorSoLe } from '../../kernel/common/o-gestor-so-le.guard';

@Controller('nursing')
@UseGuards(SessionGuard)
export class NursingController {
  constructor(
    @Inject(NursingService) private readonly nursing: NursingService,
    @Inject(HealthSummaryService) private readonly summary: HealthSummaryService,
    @Inject(InternacaoService) private readonly internacao: InternacaoService,
    @Inject(EducacaoService) private readonly educacao: EducacaoService,
  ) {}

  /* =========================================================================
   * O PRONTUÁRIO DE EDUCAÇÃO (fase 111).
   *
   * Mora na partição `nursing` por acidente de história, e vale dizer por quê:
   * a migração 0530 trouxe as DUAS evoluções que a Fundação entregou no mesmo
   * dia — a de saúde e a de educação —, e as tabelas nasceram aqui. Mover
   * tabela entre partições é migração destrutiva; o caminho da rota é o preço
   * honesto de não fazer isso.
   *
   * Quem escreve não é escolha desta fase: as políticas da 0530 já incluíam o
   * educador, e o §8.12 diz por quê — *"quem acompanha a tarefa de casa é
   * ele"*.
   * ====================================================================== */

  @Get('education/kinds')
  vocabularioDaEducacao() { return this.educacao.vocabulario(); }

  @RegistroDaRota('personId', 'person')
  @Get('education/:personId')
  educacaoDoAcolhido(@CurrentUser() user: AuthenticatedUser,
                     @Param('personId', ParseUUIDPipe) personId: string) {
    return this.educacao.doAcolhido(user, personId);
  }

  @Post('education/:personId/support')
  salvarApoio(@CurrentUser() user: AuthenticatedUser,
              @Param('personId', ParseUUIDPipe) personId: string, @Body() body: any) {
    return this.educacao.salvarApoio(user, personId, body?.houseId, body ?? {});
  }

  /**
   * O conceito do bimestre (1430) — a decisão de 20 e 21/09.
   *
   * `concepts` e não `concept`: corrigir cria uma versão nova, então o verbo é
   * sempre acrescentar. Não existe `PUT` aqui, e é de propósito.
   */
  @Post('education/:personId/concepts')
  registrarConceito(@CurrentUser() user: AuthenticatedUser,
                    @Param('personId', ParseUUIDPipe) personId: string,
                    @Body() body: any) {
    return this.educacao.registrarConceito(user, personId, body ?? {});
  }

  /**
   * OS VÍNCULOS EDUCACIONAIS (fase 282): escola, SCFV, aprendizagem, estágio, com
   * começo, fim previsto e encerramento. Corrigir guarda o que constava antes;
   * a nota se corrige com outra linha. Lidos no `GET education/:personId`.
   */
  @Post('education/:personId/links')
  cadastrarVinculo(@CurrentUser() user: AuthenticatedUser,
                   @Param('personId', ParseUUIDPipe) personId: string, @Body() body: any) {
    return this.educacao.cadastrarVinculo(user, personId, body ?? {});
  }

  @Post('education-links/:id/correct')
  corrigirVinculo(@CurrentUser() user: AuthenticatedUser,
                  @Param('id', ParseUUIDPipe) id: string, @Body() body: any) {
    return this.educacao.corrigirVinculo(user, id, body ?? {});
  }

  @Post('education-links/:id/end')
  encerrarVinculo(@CurrentUser() user: AuthenticatedUser,
                  @Param('id', ParseUUIDPipe) id: string, @Body() body: any) {
    return this.educacao.encerrarVinculo(user, id, body ?? {});
  }

  @Post('education-links/:id/grades')
  lancarNota(@CurrentUser() user: AuthenticatedUser,
             @Param('id', ParseUUIDPipe) id: string, @Body() body: any) {
    return this.educacao.lancarNota(user, id, body ?? {});
  }

  /**
   * A FREQUÊNCIA (fase 283): os vínculos com aula no dia, para o Dia da Casa; marcar ou
   * corrigir um dia; e abrir o comprovante. Sem marca é ainda não verificado.
   */
  @Get('education-attendance')
  frequenciaDoDia(@CurrentUser() user: AuthenticatedUser,
                  @Query('houseId', ParseUUIDPipe) houseId: string,
                  @Query('date', DataDoDia) date?: string) {
    return this.educacao.frequenciaDoDia(user, houseId, date);
  }

  @Post('education-links/:id/attendance')
  marcarFrequencia(@CurrentUser() user: AuthenticatedUser,
                   @Param('id', ParseUUIDPipe) id: string, @Body() body: any) {
    return this.educacao.marcarFrequencia(user, id, body ?? {});
  }

  @Post('education-attendance/:id/proof')
  lerComprovante(@CurrentUser() user: AuthenticatedUser,
                 @Param('id', ParseUUIDPipe) id: string) {
    return this.educacao.lerComprovante(user, id);
  }

  @Post('education/:personId/evolutions')
  registrarEvolucaoEducacional(@CurrentUser() user: AuthenticatedUser,
                               @Param('personId', ParseUUIDPipe) personId: string,
                               @Body() body: any) {
    return this.educacao.registrarEvolucao(user, personId, body?.houseId, body ?? {});
  }

  /** Painel da casa: todos os acolhidos, inclusive sem medicação prevista (§7.1). */
  @Get('panel')
  panel(@CurrentUser() user: AuthenticatedUser,
        @Query('houseId', ParseUUIDPipe) houseId: string,
        @Query('date', DataDoDia) date?: string) {
    return this.nursing.panel(user, houseId, date ?? hojeNaInstituicao());
  }

  // ---- Evolução de Saúde (§7.2) ----
  /**
   * As opções da Evolução de Saúde (1460) — o tipo sai do ENUM do banco.
   *
   * Antes disto a tela tinha a própria lista, com um `vacina` que o enum não
   * tem: registrar vacina devolvia 500. Ver o serviço.
   */
  @Get('evolutions/options')
  opcoesDaEvolucao(@CurrentUser() user: AuthenticatedUser,
                   @Query('personId', new ParseUUIDPipe({ optional: true })) personId?: string) {
    return this.nursing.opcoesDaEvolucao(user, personId);
  }

  @Post('evolutions')
  submit(@CurrentUser() user: AuthenticatedUser, @Body() body: any) {
    return this.nursing.submitEvolution(user, body);
  }

  @Get('triage')
  queue(@CurrentUser() user: AuthenticatedUser, @Query('houseId') houseId?: string) {
    return this.nursing.triageQueue(user, houseId || undefined);
  }

  @Post('evolutions/:id/triage')
  triage(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
         @Body() body: any) {
    return this.nursing.triage(user, id, body);
  }

  /* Marcar ou tirar o sigilo de um registro de saúde (fase 287). */
  @Post('health-records/:id/confidential')
  sigilo(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
         @Body() body: { qual?: string; sigiloso?: boolean; motivo?: string }) {
    return this.nursing.marcarSigilo(user, String(body?.qual ?? ''), id, body?.sigiloso as boolean, body?.motivo ?? null);
  }

  @RegistroDaRota('personId', 'person')
  @Get('history/:personId')
  history(@CurrentUser() user: AuthenticatedUser, @Param('personId', ParseUUIDPipe) personId: string) {
    return this.nursing.history(user, personId);
  }

  /**
   * A FOLHA DE SAÚDE — o que a Enfermagem leva para a consulta.
   *
   * Vem do MESMO histórico que a tela mostra: quem alcança o histórico alcança
   * a folha dele, e é o RLS de `history` que decide isso.
   */
  @RegistroDaRota('personId', 'person')
  @Get('history/:personId/folha')
  folha(@CurrentUser() user: AuthenticatedUser, @Param('personId', ParseUUIDPipe) personId: string) {
    return this.nursing.folhaDeSaude(user, personId);
  }

  @Post('history/:personId/export')
  exportar(@CurrentUser() user: AuthenticatedUser,
           @Param('personId', ParseUUIDPipe) personId: string,
           @Body(CorpoConferido) body: { finalidade?: string }) {
    return this.nursing.exportarSaude(user, personId, body?.finalidade ?? '');
  }

  /*
   * INTERNAÇÃO HOSPITALAR (§7.6, migração 0890).
   *
   * A criança internada continua da casa e sai da linha do dia. O educador
   * social comum não alcança estas rotas — decisão da coordenação em
   * 03/09/2026 —, com uma exceção: o educador DESIGNADO para acompanhar
   * alcança a internação dele, porque é ele quem escreve o relato do dia.
   */
  @Get('hospitalizations/kinds')
  vocabularioInternacao() { return this.internacao.vocabulario(); }

  /* As internações de UMA criança (fase 118). Antes de `hospitalizations/:id`
     porque `person` é palavra literal contra um `:param`, que o
     `contrato-rotas` reprova quando vem depois. */
  @RegistroDaRota('personId', 'person')
  @Get('hospitalizations/person/:personId')
  internacoesDoAcolhido(@CurrentUser() user: AuthenticatedUser,
                        @Param('personId', ParseUUIDPipe) personId: string) {
    return this.internacao.doAcolhido(user, personId);
  }

  @Get('hospitalizations')
  internacoes(@CurrentUser() user: AuthenticatedUser,
              @Query('houseId', ParseUUIDPipe) houseId: string,
              @Query('encerradas') encerradas?: string) {
    return this.internacao.daCasa(user, houseId, encerradas === '1');
  }

  @Post('hospitalizations')
  @OGestorSoLe()
  abrirInternacao(@CurrentUser() user: AuthenticatedUser, @Body() body: any) {
    return this.internacao.abrir(user, body ?? {});
  }

  @Get('hospitalizations/:id')
  internacao_(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.internacao.abrirPeriodo(user, id);
  }

  /* O RELATÓRIO COMPLETO DA INTERNAÇÃO (fase 165): ver, e exportar em Word. */
  @Get('hospitalizations/:id/folha')
  async folhaDaInternacao(@CurrentUser() user: AuthenticatedUser,
                          @Param('id', ParseUUIDPipe) id: string) {
    return (await this.internacao.folha(user, id, false)).folha;
  }

  @Post('hospitalizations/:id/export')
  exportarInternacao(@CurrentUser() user: AuthenticatedUser,
                     @Param('id', ParseUUIDPipe) id: string, @Body(CorpoConferido) body: any) {
    return this.internacao.exportar(user, id, body?.finalidade);
  }

  @Post('hospitalizations/:id/close')
  @OGestorSoLe()
  encerrarInternacao(@CurrentUser() user: AuthenticatedUser,
                     @Param('id', ParseUUIDPipe) id: string, @Body() body: any) {
    return this.internacao.encerrar(user, id, body ?? {});
  }

  @Post('hospitalizations/:id/notes')
  @OGestorSoLe()
  registrarNoDiario(@CurrentUser() user: AuthenticatedUser,
                    @Param('id', ParseUUIDPipe) id: string, @Body() body: any) {
    return this.internacao.registrar(user, id, body ?? {});
  }

  /** O anexo de um registro do diário: laudo, exame, solicitação do hospital. */
  @Get('hospitalizations/:id/notes/:notaId/anexo')
  anexoDoDiario(@CurrentUser() user: AuthenticatedUser,
                @Param('id', ParseUUIDPipe) id: string,
                @Param('notaId', ParseUUIDPipe) notaId: string) {
    return this.internacao.lerAnexo(user, id, notaId);
  }

  /** Um dos anexos de um registro com vários (fase 233): o número vem da lista do diário. */
  @Get('hospitalizations/:id/notes/:notaId/anexos/:anexoId')
  umAnexoDoDiario(@CurrentUser() user: AuthenticatedUser,
                  @Param('id', ParseUUIDPipe) id: string,
                  @Param('notaId', ParseUUIDPipe) notaId: string,
                  @Param('anexoId', ParseUUIDPipe) anexoId: string) {
    return this.internacao.lerAnexo(user, id, notaId, anexoId);
  }

  @Post('hospitalizations/:id/medications')
  @OGestorSoLe()
  medicacaoDoHospital(@CurrentUser() user: AuthenticatedUser,
                      @Param('id', ParseUUIDPipe) id: string, @Body() body: any) {
    return this.internacao.registrarMedicacao(user, id, body ?? {});
  }

  @Post('hospitalizations/:id/companion')
  @OGestorSoLe()
  designarAcompanhante(@CurrentUser() user: AuthenticatedUser,
                       @Param('id', ParseUUIDPipe) id: string, @Body() body: any) {
    return this.internacao.designar(user, id, body ?? {});
  }

  /** O educador autorizado a ler o diário desta internação (fase 372). */
  @Post('hospitalizations/:id/leitores')
  @OGestorSoLe()
  autorizarLeitura(@CurrentUser() user: AuthenticatedUser,
                   @Param('id', ParseUUIDPipe) id: string, @Body() body: any) {
    return this.internacao.autorizarLeitura(user, id, body ?? {});
  }

  @Post('hospitalizations/leitores/:id/tirar')
  @OGestorSoLe()
  tirarLeitura(@CurrentUser() user: AuthenticatedUser,
               @Param('id', ParseUUIDPipe) id: string, @Body() body: any) {
    return this.internacao.tirarLeitura(user, id, body ?? {});
  }

  // ---- Resumo de Saúde (§7.4) ----
  @Post('summary/:personId')
  generate(@CurrentUser() user: AuthenticatedUser,
           @Param('personId', ParseUUIDPipe) personId: string, @Body() body: any) {
    return this.summary.generate(user, personId, body);
  }

  @Post('summary/issues/:id/download')
  download(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.summary.registerDownload(user, id);
  }

  @RegistroDaRota('personId', 'person')
  @Get('summary/:personId/issues')
  issues(@CurrentUser() user: AuthenticatedUser, @Param('personId', ParseUUIDPipe) personId: string) {
    return this.summary.issues(user, personId);
  }
}
