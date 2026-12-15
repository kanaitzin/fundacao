import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity';
import { FollowupsController, ReportsController, ImpactoController } from './reports.controller';
import { FollowupsService } from './followups.service';
import { ReportsService } from './reports.service';
import { ImpactoService } from './impacto.service';
import { PanelService } from './panel.service';
import { MetricasService } from './metricas.service';
import { RankingService } from './ranking.service';
import { PeriodoService } from './periodo.service';
import { OQueMudouService } from './o-que-mudou.service';
import { NumerosDaCriancaService } from './numeros-da-crianca.service';
import { EsperandoPorVoceService } from './esperando-por-voce.service';
import { ConteudoService } from './conteudo.service';
import { DocumentoService } from './documento.service';

/**
 * Módulo `reports` — acompanhamentos, relatórios, aprovações e painéis (§14, §18).
 *
 * Depende de `identity`. NÃO depende de `archive`: quem fecha um documento
 * pede o arquivamento publicando um evento, e se o módulo de arquivo não
 * existir, o relatório continua existindo.
 */
@Module({
  imports: [IdentityModule],
  controllers: [FollowupsController, ReportsController, ImpactoController],
  providers: [FollowupsService, ReportsService, ImpactoService, PanelService, MetricasService, RankingService,
    PeriodoService, ConteudoService, DocumentoService, OQueMudouService, NumerosDaCriancaService, EsperandoPorVoceService],
  exports: [ReportsService, FollowupsService],
})
export class ReportsModule {}
