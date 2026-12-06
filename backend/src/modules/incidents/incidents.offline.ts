import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { SyncService, OfflineOp } from '../sync';
import { AuthenticatedUser } from '../../kernel/contracts';
import { IncidentsService } from './incidents.service';

/**
 * A OCORRÊNCIA ABERTA SEM SINAL (fase 358).
 *
 * Pelo mesmo serviço da rota, com as mesmas recusas. A hora do fato é a que a
 * pessoa escreveu na folha (`quando`), e o aviso à equipe diz que ela chegou
 * depois. O reenvio da fila encontra a ocorrência pelo `clientOpId` e não avisa
 * de novo. Sem anexo: a foto não se guarda no aparelho.
 */
@Injectable()
export class IncidentsOfflineHandlers implements OnModuleInit {
  constructor(
    @Inject(SyncService) private readonly sync: SyncService,
    @Inject(IncidentsService) private readonly incidents: IncidentsService,
  ) {}

  onModuleInit() {
    this.sync.registerHandler('incident.open', (u, op) => this.open(u, op));
  }

  private async open(user: AuthenticatedUser, op: OfflineOp) {
    const p = (op.payload ?? {}) as any;
    const r = await this.incidents.open(user, {
      houseId: String(op.houseId ?? p.houseId ?? ''), categoria: p.categoria, quando: p.quando ?? op.happenedAt, fato: p.fato,
      acolhidos: Array.isArray(p.acolhidos) ? p.acolhidos : [], atividade: p.atividade,
      presentes: p.presentes, medidasImediatas: p.medidasImediatas,
      saude: p.saude === true, medicamento: p.medicamento === true,
      contatos: p.contatos, pendencias: p.pendencias, prazo: p.prazo,
      falaEspontanea: p.falaEspontanea, sinaisObservados: p.sinaisObservados,
      offline: true, clientOpId: op.clientOpId,
    });
    return { duplicada: !!(r as any).duplicada };
  }
}
