import { SaudeDoPerfilService } from './saude-do-perfil.service';
import { AtendimentosTecnicosService } from './atendimentos-tecnicos.service';
import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity';
import { PeopleController, TransfersController, ReportsController } from './people.controller';
import { PeopleService } from './people.service';
import { CozinhaService } from './cozinha.service';
import { VisitasService } from './visitas.service';
import { PortaoDasCasasService } from './portao-das-casas.service';
import { EncontrosEVisitasService } from './encontros-e-visitas.service';
import { SaidasService } from './saidas.service';
import { PortariaService } from './portaria.service';
import { CamposDoPerfilService } from './campos.service';
import { AniversariosService } from './aniversarios.service';
import { PiaService } from './pia.service';
import { ReavaliacaoService } from './reavaliacao.service';
import { VencimentosService } from './vencimentos.service';
import { ProfileService } from './profile.service';
import { ContatosService } from './contatos.service';
import { BenefitsService } from './benefits.service';
import { TransfersService } from './transfers.service';
import { AdmissionService } from './admission.service';
import { DossieService } from './dossie.service';
import { CredentialsService } from './credentials.service';

@Module({
  imports: [IdentityModule],
  controllers: [PeopleController, TransfersController, ReportsController],
  providers: [PeopleService, ProfileService,
    CozinhaService, VisitasService, PortaoDasCasasService, EncontrosEVisitasService, SaidasService, PortariaService, CamposDoPerfilService, AniversariosService,
    ContatosService, BenefitsService, TransfersService, AdmissionService, CredentialsService,
    DossieService, SaudeDoPerfilService, AtendimentosTecnicosService, PiaService, VencimentosService,
    ReavaliacaoService],
  /* `AniversariosService` sai pela porta desde a fase 103: é o relógio que
     dispara o aviso de aniversário, e nenhum módulo alcança arquivo interno
     de outro. O `PiaService` sai pelo mesmo motivo (fase 178), e o
     `ReavaliacaoService` também (fase 269). */
  exports: [PeopleService, AniversariosService, PiaService, VencimentosService, ReavaliacaoService],
})
export class PeopleModule {}
