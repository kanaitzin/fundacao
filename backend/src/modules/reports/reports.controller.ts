import { RegistroDaRota } from '../../kernel/common/registro-da-rota.guard';
import {
  Body, Controller, Get, Inject, Param, ParseUUIDPipe, Post, Query, UseGuards,
} from '@nestjs/common';
import { SessionGuard, CurrentUser } from '../identity';
import { AuthenticatedUser } from '../../kernel/contracts';
import { FollowupsService } from './followups.service';
import { ReportsService } from './reports.service';
import { ImpactoService } from './impacto.service';
import { PanelService } from './panel.service';
import { MetricasService } from './metricas.service';
import { RankingService } from './ranking.service';
import { PeriodoService } from './periodo.service';
import { OQueMudouService } from './o-que-mudou.service';
import { EsperandoPorVoceService } from './esperando-por-voce.service';
import { NumerosDaCriancaService } from './numeros-da-crianca.service';
import { DataDoDia, CorpoConferido } from '../../kernel/common/data-do-dia.pipe';

@Controller('followups')
@UseGuards(SessionGuard)
export class FollowupsController {
  constructor(@Inject(FollowupsService) private readonly fu: FollowupsService) {}

  /** Eixos obrigatórios (§14.3). */
  @Get('axes')
  eixos() { return this.fu.eixos(); }

  /** A automação cria a pendência; o texto continua humano (§14.1). */
  @Post('generate')
  gerar(@CurrentUser() user: AuthenticatedUser, @Body() body: { houseId: string; data?: string }) {
    return this.fu.gerar(user, body.houseId, body.data);
  }

  @Get()
  pendentes(@CurrentUser() user: AuthenticatedUser,
            @Query('houseId', ParseUUIDPipe) houseId: string,
            @Query('tipo') tipo?: string) {
    return this.fu.pendentes(user, houseId, tipo);
  }

  @Get(':id')
  abrir(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.fu.abrir(user, id);
  }

  @Post(':id/draft')
  salvar(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
         @Body() body: Record<string, string>) {
    return this.fu.salvar(user, id, body);
  }

  /**
   * O que PODE virar fonte (§14.4, resposta de 20/09) — as três numa lista só.
   *
   * Sem esta rota, a escolha de fonte pedia `entidade` e `entityId` digitados à
   * mão: o `POST` abaixo existia desde a 0490 e não tinha como ser chamado por
   * gente nenhuma.
   */
  @Get(':id/sources')
  fontes(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
         @Query('tipo') tipo?: string) {
    return this.fu.fontesCandidatas(user, id, tipo || undefined);
  }

  /** Escolha humana de fonte (§14.4) — guarda a referência, não a cópia. */
  @Post(':id/sources')
  fonte(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
        @Body() body: any) {
    return this.fu.escolherFonte(user, id, body);
  }

  @Post(':id/submit')
  enviar(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.fu.enviarParaAprovacao(user, id);
  }

  @Post(':id/approve')
  aprovar(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
          @Body() body: { nota?: string }) {
    return this.fu.aprovar(user, id, body?.nota);
  }

  /** Devolver para correção, com motivo (fase 181, §10 item 1). */
  @Post(':id/return')
  devolver(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
           @Body() body: { motivo?: string }) {
    return this.fu.devolver(user, id, body?.motivo ?? '');
  }

  @Post(':id/amend')
  novaVersao(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
             @Body() body: { motivo: string }) {
    return this.fu.novaVersao(user, id, body?.motivo ?? '');
  }
}

/**
 * O TRABALHO SOCIAL — o outro jeito de ver as oito casas (§18.4).
 *
 * O Gestor Geral responde por todas e não vai abrir a grade de medicação de
 * nenhuma. Aqui está a leitura que faltava: quantas crianças, quantas
 * entraram e saíram, e o que aconteceu de bom no período.
 *
 * `/impacto/panorama` é só dele; `/impacto/marcos` e a trajetória são de quem
 * alcança a criança — o educador inclusive, porque a parte boa da história
 * não se esconde de quem acorda a criança todo dia.
 */
@Controller('impacto')
@UseGuards(SessionGuard)
export class ImpactoController {
  constructor(@Inject(ImpactoService) private readonly impacto: ImpactoService) {}

  @Get('kinds')
  vocabulario() { return this.impacto.vocabulario(); }

  @Get('panorama')
  panorama(@CurrentUser() user: AuthenticatedUser,
           @Query('de', DataDoDia) de?: string, @Query('ate', DataDoDia) ate?: string) {
    return this.impacto.panorama(user, de, ate);
  }

  @Get('marcos')
  marcos(@CurrentUser() user: AuthenticatedUser,
         @Query('houseId') houseId?: string, @Query('personId') personId?: string,
         @Query('de', DataDoDia) de?: string, @Query('ate', DataDoDia) ate?: string,
         @Query('tipo') tipo?: string) {
    return this.impacto.marcos(user, { houseId, personId, de, ate, tipo });
  }

  @Post('marcos')
  registrar(@CurrentUser() user: AuthenticatedUser, @Body() body: any) {
    return this.impacto.registrar(user, body ?? {});
  }

  /*
   * O documento que sai da instituição. `folha` monta e não registra; `export`
   * exige a finalidade escrita e registra a saída, como todo documento do
   * sistema desde a fase 47.
   */
  /*
   * Com `houseId`, é o relatório da PRÓPRIA casa — e aí a coordenação entra.
   * Ela responde por aquelas vinte crianças e é quem vai à reunião de rede e à
   * audiência concentrada; pedir ao Gestor Geral um documento sobre o trabalho
   * que ela mesma fez seria estranho. Sem `houseId`, é a visão das oito, que
   * continua sendo só dele.
   */
  @Get('folha')
  folhaDoImpacto(@CurrentUser() user: AuthenticatedUser,
                 @Query('de', DataDoDia) de?: string, @Query('ate', DataDoDia) ate?: string,
                 @Query('houseId') houseId?: string) {
    return this.impacto.folha(user, de, ate, houseId || undefined);
  }

  @Post('export')
  exportarImpacto(@CurrentUser() user: AuthenticatedUser, @Body(CorpoConferido) body: any) {
    return this.impacto.exportar(user, body ?? {});
  }

  /** A história de uma criança, para levar a uma audiência. */
  @RegistroDaRota('personId', 'person')
  @Get('trajetoria/:personId/folha')
  folhaDaTrajetoria(@CurrentUser() user: AuthenticatedUser,
                    @Param('personId', ParseUUIDPipe) personId: string) {
    return this.impacto.folhaDaTrajetoria(user, personId);
  }

  @Post('trajetoria/:personId/export')
  exportarTrajetoria(@CurrentUser() user: AuthenticatedUser,
                     @Param('personId', ParseUUIDPipe) personId: string,
                     @Body(CorpoConferido) body: { finalidade?: string }) {
    return this.impacto.exportarTrajetoria(user, personId, body?.finalidade ?? '');
  }

  /*
   * A SAÍDA COM A HISTÓRIA (fase 270): a folha de transição, para quem recebe a
   * criança, e o livro da vida, para ela. Equipe técnica, coordenação e gestão.
   */
  @RegistroDaRota('personId', 'person')
  @Get('saida/:personId/transicao/folha')
  folhaDaTransicao(@CurrentUser() user: AuthenticatedUser,
                   @Param('personId', ParseUUIDPipe) personId: string) {
    return this.impacto.folhaDaTransicao(user, personId);
  }

  @Post('saida/:personId/transicao/export')
  exportarTransicao(@CurrentUser() user: AuthenticatedUser,
                    @Param('personId', ParseUUIDPipe) personId: string,
                    @Body(CorpoConferido) body: { finalidade?: string }) {
    return this.impacto.exportarTransicao(user, personId, body?.finalidade ?? '');
  }

  @RegistroDaRota('personId', 'person')
  @Get('saida/:personId/livro/folha')
  folhaDoLivro(@CurrentUser() user: AuthenticatedUser,
               @Param('personId', ParseUUIDPipe) personId: string) {
    return this.impacto.folhaDoLivro(user, personId);
  }

  @Post('saida/:personId/livro/export')
  exportarLivro(@CurrentUser() user: AuthenticatedUser,
                @Param('personId', ParseUUIDPipe) personId: string,
                @Body(CorpoConferido) body: { finalidade?: string }) {
    return this.impacto.exportarLivro(user, personId, body?.finalidade ?? '');
  }

  /** O comprovante de um marco: diploma, certificado, carteira. */
  @Get('marcos/:id/comprovante')
  comprovante(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.impacto.lerComprovante(user, id);
  }

  @RegistroDaRota('personId', 'person')
  @Get('trajetoria/:personId')
  trajetoria(@CurrentUser() user: AuthenticatedUser,
             @Param('personId', ParseUUIDPipe) personId: string) {
    return this.impacto.trajetoria(user, personId);
  }
}

@Controller('reports')
@UseGuards(SessionGuard)
export class ReportsController {
  constructor(
    @Inject(ReportsService) private readonly reports: ReportsService,
    @Inject(PanelService) private readonly panel: PanelService,
    @Inject(MetricasService) private readonly metricas_: MetricasService,
    @Inject(RankingService) private readonly ranking_: RankingService,
    @Inject(PeriodoService) private readonly periodo: PeriodoService,
    @Inject(OQueMudouService) private readonly oQueMudou: OQueMudouService,
    @Inject(EsperandoPorVoceService) private readonly esperando: EsperandoPorVoceService,
    @Inject(NumerosDaCriancaService) private readonly numeros: NumerosDaCriancaService,
  ) {}

  @Get('kinds')
  tipos(@CurrentUser() user: AuthenticatedUser) { return this.reports.tipos(user); }

  /**
   * O QUE MUDOU DESDE O MEU ÚLTIMO PLANTÃO (fase 186). A casa vem pela
   * consulta e passa pela `CasaDaConsulta`: fora do alcance é 404.
   */
  @Get('o-que-mudou')
  desdeOMeuPlantao(@CurrentUser() user: AuthenticatedUser,
                   @Query('houseId', ParseUUIDPipe) houseId: string) {
    return this.oQueMudou.desdeOMeuPlantao(user, houseId);
  }

  /**
   * ESPERANDO POR VOCÊ (fase 385): os pedidos da equipe e o que está para
   * aprovar, que esperam a decisão de quem pergunta. Sem casa na consulta: o
   * alcance de quem pergunta é que limita, e cada item diz a casa.
   */
  @Get('esperando-por-voce')
  esperandoPorVoce(@CurrentUser() user: AuthenticatedUser) {
    return this.esperando.daPessoa(user);
  }

  /**
   * AS MÉTRICAS DAS OITO CASAS (fase 120) — a resposta à pergunta 1.
   *
   * GET com período por query, e sem finalidade escrita, ao contrário da
   * leitura do trabalho da equipe: aqui não há o nome de pessoa nenhuma, e
   * exigir uma frase para o Gestor Geral ver o próprio painel de gestão seria
   * burocracia sem quem proteger. A abertura fica auditada mesmo assim.
   */
  /**
   * OS NÚMEROS DE UMA CRIANÇA, no perfil dela (fase 221). Fora do alcance, 404
   * pela guarda; dentro, cada número lido com a identidade de quem pede.
   */
  @RegistroDaRota('personId', 'person')
  @Get('acolhido/:personId/numeros')
  numerosDaCrianca(@CurrentUser() user: AuthenticatedUser,
                   @Param('personId', ParseUUIDPipe) personId: string) {
    return this.numeros.daCrianca(user, personId);
  }

  @Get('metrics')
  metricas(@CurrentUser() user: AuthenticatedUser,
           @Query('de', DataDoDia) de?: string, @Query('ate', DataDoDia) ate?: string) {
    return this.metricas_.porCasa(user, de, ate);
  }

  /** O ranking das casas (fase 323): só o Gestor Geral e a Subgerência; o banco recusa os outros. */
  @Get('ranking')
  ranking(@CurrentUser() user: AuthenticatedUser,
          @Query('de', DataDoDia) de?: string, @Query('ate', DataDoDia) ate?: string) {
    return this.ranking_.dasCasas(user, de, ate);
  }

  /**
   * As pessoas de uma casa pelo que registraram (fase 323). Nunca uma criança.
   * POST desde a 330: abrir o registro de cada pessoa pede a finalidade escrita, como o
   * Trabalho da equipe, e a finalidade é corpo, nunca parâmetro de URL (o log do servidor
   * web, o histórico do navegador e o `Referer` não obedecem ao RLS).
   */
  @RegistroDaRota('houseId', 'house')
  @Post('ranking/:houseId/pessoas')
  rankingDasPessoas(@CurrentUser() user: AuthenticatedUser,
                    @Param('houseId', ParseUUIDPipe) houseId: string,
                    @Body() body: any) {
    return this.ranking_.dasPessoas(user, houseId, body ?? {});
  }

  /**
   * O PERÍODO DA CASA (fase 121) — *"uma ata geral de toda semana"*, com o
   * período escolhido por quem lê: de um dia a seis meses.
   *
   * As quatro rotas vêm ANTES de `@Get(':id')` por obrigação e não por gosto:
   * `period` casaria com `:id` e o servidor tentaria ler "period" como um
   * UUID. O `ParseUUIDPipe` devolveria 400 — não 404 —, e o erro que a tela
   * mostraria não teria relação nenhuma com o que aconteceu.
   */
  @Get('period/options')
  periodoVocabulario() { return this.periodo.vocabulario(); }

  /* As refeições da CASA num período (fase 162): por refeição, nunca por criança. */
  /* O plano do dia da cozinha (fase 286). */
  @Get('period/kitchen-plan')
  planoDaCozinha(@CurrentUser() user: AuthenticatedUser,
                 @Query('houseId', ParseUUIDPipe) houseId: string,
                 @Query('dia', DataDoDia) dia?: string) {
    return this.periodo.planoDaCozinha(user, houseId, dia);
  }

  @Get('period/meals')
  refeicoesDaCasa(@CurrentUser() user: AuthenticatedUser,
                  @Query('houseId', ParseUUIDPipe) houseId: string,
                  @Query('de', DataDoDia) de?: string, @Query('ate', DataDoDia) ate?: string) {
    return this.periodo.refeicoes(user, houseId, de, ate);
  }

  @Get('period')
  periodoDaCasa(@CurrentUser() user: AuthenticatedUser,
                @Query('houseId', ParseUUIDPipe) houseId: string,
                @Query('de', DataDoDia) de?: string, @Query('ate', DataDoDia) ate?: string,
                @Query('partes') partes?: string,
                @Query('personId') personId?: string) {
    return this.periodo.daCasa(user, houseId, de, ate, { partes, personId });
  }

  /** A prévia da história da criança (fase 369): cada registro que vai entrar, para tirar
      o que não se quer antes de montar. Ver não grava nada. */
  @Post('historia/previa')
  previaDaHistoria(@CurrentUser() user: AuthenticatedUser, @Body(CorpoConferido) body: any) {
    return this.reports.previaDaHistoria(user, body ?? {});
  }

  /** A folha ANTES de baixar: ver não é exportar, e não gera arquivo. */
  @Post('period/preview')
  periodoPrevia(@CurrentUser() user: AuthenticatedUser,
                @Body() body: { houseId?: string; de?: string; ate?: string; partes?: unknown; personId?: unknown }) {
    return this.periodo.folha(user, body?.houseId ?? '', body?.de, body?.ate,
      { partes: body?.partes, personId: body?.personId });
  }

  /** Exportar deixa rastro: quem, finalidade, período e hora (§18.4). */
  @Post('period/export')
  periodoExportar(@CurrentUser() user: AuthenticatedUser, @Body(CorpoConferido) body: any) {
    return this.periodo.exportar(user, body ?? {});
  }

  /** Painel do gestor: um cartão por casa, na ordem do código. Sem ranking. */
  @Get('panel')
  painel(@CurrentUser() user: AuthenticatedUser) { return this.panel.cards(user); }

  @Get('house-monthly')
  mensalDaCasa(@CurrentUser() user: AuthenticatedUser,
               @Query('houseId', ParseUUIDPipe) houseId: string,
               @Query('mes') mes: string) {
    return this.panel.mensalDaCasa(user, houseId, mes);
  }

  @Get()
  listar(@CurrentUser() user: AuthenticatedUser,
         @Query('houseId') houseId?: string, @Query('personId') personId?: string) {
    return this.reports.listar(user, houseId, personId);
  }

  @Post()
  gerar(@CurrentUser() user: AuthenticatedUser, @Body() body: any) {
    return this.reports.gerar(user, body);
  }

  @Get(':id')
  abrir(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.reports.abrir(user, id);
  }

  @Post(':id/submit')
  enviar(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.reports.enviarParaAprovacao(user, id);
  }

  @Post(':id/approve')
  aprovar(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.reports.aprovar(user, id);
  }

  /**
   * A folha ANTES de baixar. Ver não é exportar: não gera arquivo, não pede
   * finalidade e não deixa rastro — quem lê na tela já podia ler na tela.
   */
  @Post(':id/preview')
  previa(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.reports.previa(user, id);
  }

  /** Exportar deixa rastro: quem, finalidade, formato, filtros, hora (§18.4). */
  @Post(':id/export')
  exportar(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
           @Body(CorpoConferido) body: { formato?: string; finalidade: string; filtros?: Record<string, unknown> }) {
    return this.reports.exportar(user, id, body?.formato ?? 'pdf', body?.finalidade ?? '', body?.filtros ?? {});
  }

  /**
   * Registro de ENTREGA a órgão externo (§14.6).
   *
   * Não existe rota de envio neste módulo, e isso é a garantia: o sistema
   * gera, a pessoa entrega, o sistema registra que ela entregou.
   */
  @Post(':id/delivery')
  entrega(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
          @Body() body: any) {
    return this.reports.registrarEntrega(user, id, body);
  }

  @RegistroDaRota('id', 'report_document')
  @Get(':id/delivery')
  entregas(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.reports.entregas(user, id);
  }
}
