import { SaudeDoPerfilService } from './saude-do-perfil.service';
import { AtendimentosTecnicosService } from './atendimentos-tecnicos.service';
import { RegistroDaRota } from '../../kernel/common/registro-da-rota.guard';
import {
  Body, Controller, Get, Inject, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards,
} from '@nestjs/common';
import { SessionGuard, CurrentUser } from '../identity';
import { AuthenticatedUser } from '../../kernel/contracts';
import { DossieService } from './dossie.service';
import { PeopleService } from './people.service';
import { CozinhaService } from './cozinha.service';
import { VisitasService } from './visitas.service';
import { EncontrosEVisitasService } from './encontros-e-visitas.service';
import { SaidasService } from './saidas.service';
import { PortariaService } from './portaria.service';
import { PortaoDasCasasService } from './portao-das-casas.service';
import { CasaConferidaNoServico } from '../../kernel/common/casa-da-consulta.interceptor';
import { CamposDoPerfilService } from './campos.service';
import { AniversariosService } from './aniversarios.service';
import { ProfileService } from './profile.service';
import { ContatosService } from './contatos.service';
import { BenefitsService } from './benefits.service';
import { TransfersService } from './transfers.service';
import { AdmissionService } from './admission.service';
import { CredentialsService } from './credentials.service';
import { DataDoDia, CorpoConferido } from '../../kernel/common/data-do-dia.pipe';
import { OGestorSoLe } from '../../kernel/common/o-gestor-so-le.guard';

@Controller('people')
@UseGuards(SessionGuard)
export class PeopleController {
  constructor(
    @Inject(PeopleService) private readonly people: PeopleService,
    @Inject(ProfileService) private readonly profile: ProfileService,
    @Inject(CozinhaService) private readonly cozinha: CozinhaService,
    @Inject(VisitasService) private readonly visitas: VisitasService,
    @Inject(EncontrosEVisitasService) private readonly encontros: EncontrosEVisitasService,
    @Inject(SaidasService) private readonly saidas: SaidasService,
    @Inject(PortariaService) private readonly portaria: PortariaService,
    @Inject(PortaoDasCasasService) private readonly portao: PortaoDasCasasService,
    @Inject(CamposDoPerfilService) private readonly campos: CamposDoPerfilService,
    @Inject(AniversariosService) private readonly aniversarios: AniversariosService,
    @Inject(BenefitsService) private readonly benefits: BenefitsService,
    @Inject(TransfersService) private readonly transfers: TransfersService,
    @Inject(AdmissionService) private readonly admission: AdmissionService,
    @Inject(CredentialsService) private readonly credentials: CredentialsService,
    @Inject(DossieService) private readonly dossie: DossieService,
    @Inject(ContatosService) private readonly contatos: ContatosService,
    @Inject(SaudeDoPerfilService) private readonly saude: SaudeDoPerfilService,
    @Inject(AtendimentosTecnicosService) private readonly atendimentos: AtendimentosTecnicosService,
  ) {}

  /** Visão da casa — “os 20”. */
  @Get()
  list(@CurrentUser() user: AuthenticatedUser, @Query('houseId', ParseUUIDPipe) houseId: string) {
    return this.people.listByHouse(user, houseId);
  }

  /**
   * Acervo histórico da casa (§15.2) — quem saiu, e por onde se registra o
   * retorno. Palavra fixa, declarada antes de `@Get(':id')`.
   */
  @Get('archive')
  archive(@CurrentUser() user: AuthenticatedUser,
          @Query('houseId', ParseUUIDPipe) houseId: string) {
    return this.people.acervo(user, houseId);
  }

  /** Verificação obrigatória antes de qualquer cadastro (§6.1). */
  @Post('check-cpf')
  checkCpf(@CurrentUser() user: AuthenticatedUser, @Body() body: { cpf: string }) {
    return this.people.checkCpf(user, body.cpf ?? '');
  }

  @Post()
  admit(@CurrentUser() user: AuthenticatedUser, @Body() body: any) {
    return this.people.admit(user, body);
  }

  // ---- Cadastro completo (§6.1, §13.1) ----

  /** Listas fechadas do formulário: motivos, órgãos e tipos de medida. */
  @Get('admission/options')
  admissionOptions() {
    return this.admission.opcoes();
  }

  /** A chegada de noite, pelo plantão (decisão de 28/09). */
  @Post('chegada')
  chegada(@CurrentUser() user: AuthenticatedUser, @Body() body: any) {
    return this.admission.chegadaProvisoria(user, body ?? {});
  }

  @Post('admission')
  admitFull(@CurrentUser() user: AuthenticatedUser, @Body() body: any) {
    return this.admission.admitFull(user, {
      houseId: body?.houseId,
      pessoa: body?.pessoa ?? {},
      acolhimento: body?.acolhimento ?? {},
      judicial: body?.judicial ?? {},
    });
  }

  /* As idas dela, no perfil dela (fase 118). Antes de `:id` porque
     `family-stays` sem id já existe e este tem um id no meio. */
  @RegistroDaRota('id', 'person')
  @Get(':id/family-stays')
  convivenciasDoAcolhido(@CurrentUser() user: AuthenticatedUser,
                         @Param('id', ParseUUIDPipe) id: string) {
    return this.people.convivenciasDoAcolhido(user, id);
  }

  @RegistroDaRota('id', 'person')
  @Get(':id/admission')
  acolhimento(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.admission.acolhimento(user, id);
  }

  /** Área restrita: motivo do acolhimento, guia, processo e vara (§13.1). */
  @RegistroDaRota('id', 'person')
  @Get(':id/judicial')
  judicial(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.admission.judicial(user, id);
  }

  /** O prazo da reavaliação ao Juízo (fase 269): área restrita, só datas. */
  @RegistroDaRota('id', 'person')
  @Get(':id/reavaliacao')
  reavaliacao(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.admission.prazoDaReavaliacao(user, id);
  }

  @Patch(':id/judicial')
  judicialUpdate(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
                 @Body() body: Record<string, string | null>) {
    return this.admission.atualizarJudicial(user, id, body ?? {});
  }

  /**
   * ACOLHIDO EM EXPERIÊNCIA FAMILIAR (1010).
   *
   * `family-stays` antes de `:id` na ordem do arquivo não importa aqui porque
   * o segmento é fixo e distinto — mas a leitura vem antes da escrita de
   * propósito: quem abre a tela precisa ver quem está fora antes de registrar
   * mais alguém saindo.
   */
  @Get('family-stays')
  convivencias(@CurrentUser() user: AuthenticatedUser, @Query('houseId') houseId: string) {
    return this.people.convivenciasAbertas(user, houseId);
  }

  @Post('family-stays')
  registrarSaida(@CurrentUser() user: AuthenticatedUser, @Body() body: any) {
    return this.people.registrarSaidaFamiliar(user, body);
  }

  /**
   * O RELATO DA CONVIVÊNCIA (fase 122) — sem prazo, e quantas vezes precisar.
   *
   * *"Deixar em aberto para ser registrado quando de fato tivermos uma
   * informação […] pode ser registrado quantas vezes for necessário, por
   * qualquer educador."* Não há rota para fechar nem para apagar: a linha nova
   * fica ao lado da antiga.
   */
  @RegistroDaRota('id', 'family_stay')
  @Get('family-stays/:id/notes')
  relatos(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.people.relatosDaConvivencia(user, id);
  }

  @Post('family-stays/:id/notes')
  relatar(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
          @Body() body: { relato?: string; houveAlteracao?: boolean }) {
    return this.people.relatarConvivencia(user, id, body ?? {});
  }

  @Post('family-stays/:id/return')
  registrarRetorno(@CurrentUser() user: AuthenticatedUser,
                   @Param('id', ParseUUIDPipe) id: string,
                   @Body() body: { quando: string; nota?: string; trouxe?: string }) {
    return this.people.registrarRetornoFamiliar(
      user, id, body?.quando, body?.nota, body?.trouxe);
  }

  /* ---------------- Pedidos para a cozinha (1030) ---------------- */

  @Get('kitchen-requests')
  pedidosCozinha(@CurrentUser() user: AuthenticatedUser,
                 @Query('houseId', ParseUUIDPipe) houseId: string,
                 @Query('de', DataDoDia) de: string, @Query('ate', DataDoDia) ate: string) {
    return this.cozinha.pedidos(user, houseId, de, ate);
  }

  @Get('kitchen-requests/summary')
  resumoCozinha(@CurrentUser() user: AuthenticatedUser,
                @Query('houseId', ParseUUIDPipe) houseId: string,
                @Query('de', DataDoDia) de: string, @Query('ate', DataDoDia) ate: string) {
    return this.cozinha.resumo(user, houseId, de, ate);
  }

  @Post('kitchen-requests')
  @OGestorSoLe()
  pedirCozinha(@CurrentUser() user: AuthenticatedUser, @Body() body: any) {
    return this.cozinha.pedir(user, body);
  }

  /* Editar, com o antes guardado (fase 162). */
  @Post('kitchen-requests/:id/edit')
  @OGestorSoLe()
  editarPedido(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
               @Body() body: any) {
    return this.cozinha.editar(user, id, body ?? {});
  }

  @Get('kitchen-requests/:id/history')
  historicoDoPedido(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.cozinha.historico(user, id);
  }

  @Post('kitchen-requests/:id/cancel')
  @OGestorSoLe()
  cancelarPedido(@CurrentUser() user: AuthenticatedUser,
                 @Param('id', ParseUUIDPipe) id: string,
                 @Body() body: { motivo: string }) {
    return this.cozinha.cancelar(user, id, body?.motivo ?? '');
  }

  /*
   * As três folhas. `folha` mostra e NÃO registra; `export` exige finalidade e
   * registra a saída — ver não é exportar, e quem lê na tela já podia ler.
   */
  @Get('kitchen-requests/folha/lanches')
  folhaLanches(@CurrentUser() user: AuthenticatedUser,
               @Query('houseId', ParseUUIDPipe) houseId: string,
               @Query('de', DataDoDia) de: string, @Query('ate', DataDoDia) ate: string) {
    return this.cozinha.folhaDeLanches(user, houseId, de, ate);
  }

  @Post('kitchen-requests/export/lanches')
  exportLanches(@CurrentUser() user: AuthenticatedUser, @Body(CorpoConferido) body: any) {
    return this.cozinha.exportarLanches(user, body);
  }

  @Get('kitchen-requests/folha/restricoes')
  folhaRestricoes(@CurrentUser() user: AuthenticatedUser,
                  @Query('houseId', ParseUUIDPipe) houseId: string) {
    return this.cozinha.folhaDeRestricoes(user, houseId);
  }

  @Post('kitchen-requests/export/restricoes')
  exportRestricoes(@CurrentUser() user: AuthenticatedUser, @Body(CorpoConferido) body: any) {
    return this.cozinha.exportarRestricoes(user, body);
  }

  @Get('kitchen-requests/folha/cestas')
  folhaCestas(@CurrentUser() user: AuthenticatedUser,
              @Query('houseId', ParseUUIDPipe) houseId: string,
              @Query('de', DataDoDia) de: string, @Query('ate', DataDoDia) ate: string) {
    return this.cozinha.folhaDeCestas(user, houseId, de, ate);
  }

  @Post('kitchen-requests/export/cestas')
  exportCestas(@CurrentUser() user: AuthenticatedUser, @Body(CorpoConferido) body: any) {
    return this.cozinha.exportarCestas(user, body);
  }

  /* ---------------- Os aniversários (1160) ---------------- */
  @Get('birthdays')
  listarAniversarios(@CurrentUser() user: AuthenticatedUser,
               @Query('houseId', ParseUUIDPipe) houseId: string,
               @Query('dias') dias?: string) {
    return this.aniversarios.proximos(user, houseId, dias ? Number(dias) : 7);
  }

  @Post('birthdays/:personId/ack')
  @OGestorSoLe()
  cienteDoAniversario(@CurrentUser() user: AuthenticatedUser,
                      @Param('personId', ParseUUIDPipe) personId: string, @Body() body: any) {
    return this.aniversarios.darCiencia(user, personId, body ?? {});
  }

  /* Rota de máquina, como a geração das doses e do dia: chamada por cron. */
  @Post('birthdays/notify')
  avisarAniversarios(@CurrentUser() user: AuthenticatedUser, @Body() body: any) {
    return this.aniversarios.avisarDaCasa(user, body?.houseId ?? '');
  }

  /* ---------------- O que a coordenação liga e desliga (1130) ---------------- */
  @Get('profile-fields')
  camposDoPerfil(@CurrentUser() user: AuthenticatedUser,
                 @Query('houseId', ParseUUIDPipe) houseId: string) {
    return this.campos.listar(user, houseId);
  }

  @Post('profile-fields')
  definirCampoDoPerfil(@CurrentUser() user: AuthenticatedUser, @Body() body: any) {
    return this.campos.definir(user, body ?? {});
  }

  /* ---------------- A portaria: quem pode visitar (1120) ---------------- */
  /*
   * Mesmo desenho das folhas da cozinha: `folha` mostra e NÃO registra;
   * `export` exige finalidade e registra a saída. Rotas de palavra fixa,
   * antes de `:id`.
   */
  /* ---------------- A visita que entra e sai (fase 160) ---------------- */
  /*
   * O portão: a portaria (login mínimo) e a casa usam estas rotas. Palavras
   * fixas, antes de `:id`. A portaria não alcança nada fora delas — o banco diz
   * não a ela em `app_house_in_scope` (identity/1591).
   */
  @CasaConferidaNoServico('A portaria não alcança a casa pela regra geral, de propósito (1591): '
    + 'o portão confere pela casa em que a portaria trabalha.')
  @Get('portaria/hoje')
  portaoDeHoje(@CurrentUser() user: AuthenticatedUser,
               @Query('houseId', ParseUUIDPipe) houseId: string) {
    return this.visitas.doPortao(user, houseId);
  }

  /* O CPF inteiro de um visitante, ao toque (fase 277): POST porque registra quem viu. */
  @Post('portaria/visitante/:contactId/cpf')
  cpfDoVisitante(@CurrentUser() user: AuthenticatedUser,
                 @Param('contactId', ParseUUIDPipe) contactId: string) {
    return this.visitas.cpfInteiro(user, contactId);
  }

  /* Quem não entra nesta casa (fase 356): só o nome, a foto e até quando. */
  @CasaConferidaNoServico('O portão confere pela casa (app_registra_visita): a portaria não '
    + 'alcança a casa pela regra geral.')
  @Get('portaria/quem-nao-entra')
  quemNaoEntra(@CurrentUser() user: AuthenticatedUser,
               @Query('houseId', ParseUUIDPipe) houseId: string) {
    return this.visitas.quemNaoEntra(user, houseId);
  }

  @Get('portaria/visitante/:contactId/foto')
  fotoNoPortao(@CurrentUser() user: AuthenticatedUser,
               @Param('contactId', ParseUUIDPipe) contactId: string) {
    return this.visitas.fotoDoVisitante(user, contactId);
  }

  @Post('portaria/visitas')
  entrarVisita(@CurrentUser() user: AuthenticatedUser, @Body() body: any) {
    return this.visitas.entrar(user, body ?? {});
  }

  @Post('portaria/visitas/:id/saida')
  sairVisita(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
             @Body() body: any) {
    return this.visitas.sair(user, id, body?.nota);
  }

  @Post('portaria/visitas/:id/correcao')
  corrigirVisita(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
                 @Body() body: any) {
    return this.visitas.corrigir(user, id, body ?? {});
  }

  /* ---------------- O portão das oito casas (fase 354) ---------------- */
  /*
   * A portaria é uma só para todas as casas. As casas do portão, quem aguarda a casa, as visitas
   * do dia, o limite por hora e as métricas por casa. O banco confere cada casa
   * (app_registra_visita, people/1760).
   */
  @Get('portaria/casas')
  casasDoPortao(@CurrentUser() user: AuthenticatedUser) {
    return this.portao.casas(user);
  }

  @Get('portaria/esperas')
  esperasDoPortao(@CurrentUser() user: AuthenticatedUser) {
    return this.portao.esperas(user);
  }

  @CasaConferidaNoServico('O portão confere pela casa (app_registra_visita, 1760): a portaria '
    + 'não alcança a casa pela regra geral.')
  @Get('portaria/visitas-do-dia')
  visitasDoDiaNoPortao(@CurrentUser() user: AuthenticatedUser,
                       @Query('houseId', ParseUUIDPipe) houseId: string,
                       @Query('dia', DataDoDia) dia?: string) {
    return this.portao.visitasDoDia(user, houseId, dia);
  }

  @Post('portaria/esperas')
  aguardarACasa(@CurrentUser() user: AuthenticatedUser, @Body(CorpoConferido) body: any) {
    return this.portao.aguardar(user, body ?? {});
  }

  @Post('portaria/esperas/:id/decisao')
  decidirAEspera(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
                 @Body(CorpoConferido) body: any) {
    return this.portao.decidir(user, id, body ?? {});
  }

  @Post('portaria/esperas/:id/desfecho')
  desfechoDaEspera(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
                   @Body(CorpoConferido) body: any) {
    return this.portao.desfecho(user, id, body ?? {});
  }

  @Post('portaria/limite')
  limiteDeVisitas(@CurrentUser() user: AuthenticatedUser, @Body(CorpoConferido) body: any) {
    return this.portao.definirLimite(user, body ?? {});
  }

  @Get('portaria/metricas')
  metricasDasVisitas(@CurrentUser() user: AuthenticatedUser,
                     @Query('de', DataDoDia) de?: string, @Query('ate', DataDoDia) ate?: string) {
    return this.portao.metricas(user, de, ate);
  }

  /* ---------------- A saída da criança pelo portão (fase 207) ---------------- */
  @CasaConferidaNoServico('O portão confere pela casa em que a portaria trabalha (1591), '
    + 'como a lista dos visitantes.')
  @Get('portaria/acolhidos')
  acolhidosNoPortao(@CurrentUser() user: AuthenticatedUser,
                    @Query('houseId', ParseUUIDPipe) houseId: string) {
    return this.saidas.doPortao(user, houseId);
  }

  @Post('portaria/saidas')
  saidaPeloPortao(@CurrentUser() user: AuthenticatedUser, @Body(CorpoConferido) body: any) {
    return this.saidas.sair(user, body ?? {});
  }

  @Post('portaria/saidas/:id/volta')
  voltaPeloPortao(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
                 @Body(CorpoConferido) body: any) {
    return this.saidas.voltar(user, id, body ?? {});
  }

  @CasaConferidaNoServico('A folha do portão, pela mesma razão da lista de hoje.')
  @Get('portaria/folha')
  folhaDaPortaria(@CurrentUser() user: AuthenticatedUser,
                  @Query('houseId', ParseUUIDPipe) houseId: string) {
    return this.portaria.folha(user, houseId);
  }

  @Post('portaria/export')
  exportarPortaria(@CurrentUser() user: AuthenticatedUser, @Body(CorpoConferido) body: any) {
    return this.portaria.exportar(user, body ?? {});
  }

  @Post('contacts/:contactId/visit')
  definirVisita(@CurrentUser() user: AuthenticatedUser,
                @Param('contactId', ParseUUIDPipe) contactId: string, @Body() body: any) {
    return this.contatos.definirVisita(user, contactId, body ?? {});
  }

  /**
   * O HISTÓRICO DA FOLHA DA PORTARIA (1500) — quem entrou, quem saiu, por quê.
   *
   * Fica antes de `contacts/:contactId/photo` só por ordem de leitura; as duas
   * são palavras fixas em posições diferentes e não se confundem.
   */
  @RegistroDaRota('contactId', 'person_contact')
  @Get('contacts/:contactId/visit-history')
  historicoDaVisita(@CurrentUser() user: AuthenticatedUser,
                    @Param('contactId', ParseUUIDPipe) contactId: string) {
    return this.contatos.historicoDaVisita(user, contactId);
  }

  @RegistroDaRota('contactId', 'person_contact')
  @Get('contacts/:contactId/photo')
  fotoDoContato(@CurrentUser() user: AuthenticatedUser,
                @Param('contactId', ParseUUIDPipe) contactId: string) {
    return this.contatos.lerFotoDoContato(user, contactId);
  }

  @Post('contacts/:contactId/photo')
  guardarFotoDoContato(@CurrentUser() user: AuthenticatedUser,
                       @Param('contactId', ParseUUIDPipe) contactId: string, @Body() body: any) {
    return this.contatos.guardarFotoDoContato(user, contactId, body ?? {});
  }

  /** Tirar a foto do familiar, com o motivo; a de antes fica no histórico (fase 274). */
  @Post('contacts/:contactId/photo/retirar')
  retirarFotoDoContato(@CurrentUser() user: AuthenticatedUser,
                       @Param('contactId', ParseUUIDPipe) contactId: string, @Body() body: any) {
    return this.contatos.retirarFoto(user, { contatoId: contactId }, body ?? {});
  }

  /* ---------------- Sair sozinho (1020) ---------------- */

  @Get('outing-permissions')
  saidasAObservar(@CurrentUser() user: AuthenticatedUser, @Query('houseId') houseId: string) {
    return this.people.saidasAObservar(user, houseId);
  }

  @RegistroDaRota('id', 'person')
  @Get(':id/outing-permission')
  saidaSozinho(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.people.saidaSozinho(user, id);
  }

  @RegistroDaRota('id', 'person')
  @Get(':id/saidas')
  saidasDaCrianca(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.saidas.daCrianca(user, id);
  }

  @Post(':id/outing-permission')
  definirSaida(@CurrentUser() user: AuthenticatedUser,
               @Param('id', ParseUUIDPipe) id: string, @Body() body: any) {
    return this.people.definirSaidaSozinho(user, id, body);
  }

  @Post(':id/readmit')
  readmit(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
          @Body() body: { houseId: string }) {
    return this.people.readmit(user, id, body.houseId);
  }

  @Post(':id/discharge')
  discharge(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
            @Body() body: { motivo: string; encerrar?: string[]; manter?: string[] }) {
    return this.people.discharge(user, id, body.motivo, body);
  }

  /* As visitas de UMA criança, no perfil dela (fase 160). A contagem é dela e
     de mais ninguém — a regra de 26/09 é "nenhuma comparação entre crianças". */
  @RegistroDaRota('id', 'person')
  @Get(':id/visitas')
  visitasDaCrianca(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
                   @Query('de', DataDoDia) de?: string, @Query('ate', DataDoDia) ate?: string) {
    return this.visitas.daCrianca(user, id, de, ate);
  }

  @Post(':id/visitas/export')
  exportarVisitas(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
                  @Body(CorpoConferido) body: any) {
    return this.visitas.exportar(user, id, body ?? {});
  }

  @RegistroDaRota('id', 'person')
  @Get(':id')
  get(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.profile.get(user, id);
  }

  /**
   * CORRIGIR A IDENTIFICAÇÃO (§6.2) — comando próprio, não update genérico.
   *
   * `PATCH :id` abaixo atualiza o que é DESCRIÇÃO (escola, cuidados) e não
   * pede motivo. Nome e data de nascimento são outra coisa: são a identidade
   * da criança nos papéis, e mudá-los exige motivo e deixa histórico legível.
   */
  /** Os encontros e as visitas familiares e as visitas institucionais (fase 352). */
  @RegistroDaRota('id', 'person')
  @Get(':id/encontros-e-visitas')
  encontrosEVisitas(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.encontros.listar(user, id);
  }

  @Post(':id/encontros-e-visitas')
  registrarEncontro(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
                    @Body() body: any) {
    return this.encontros.registrar(user, id, body ?? {});
  }

  /** O item do cadastro que não se aplica à criança, com o porquê (fase 330). */
  @Post(':id/cadastro/nao-se-aplica')
  naoSeAplica(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
              @Body() body: any) {
    return this.profile.naoSeAplica(user, id, body ?? {});
  }

  @Post(':id/corrigir-identificacao')
  corrigir(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
           @Body() body: any) {
    return this.profile.corrigirIdentificacao(user, id, body ?? {});
  }

  /*
   * A FOTO E OS CONTATOS.
   *
   * `GET :id/photo` devolve a imagem em base64, como o resto do dossiê faz —
   * o corpo é JSON e o protótipo, que roda sem servidor, precisa do mesmo
   * formato.
   */
  @RegistroDaRota('id', 'person')
  @Get(':id/photo')
  foto(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.contatos.lerFoto(user, id);
  }

  @Post(':id/photo')
  guardarFoto(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
              @Body() body: any) {
    return this.contatos.guardarFoto(user, id, body ?? {});
  }

  /** Tirar a foto de identificação, com o motivo; a de antes fica no histórico (fase 274). */
  @Post(':id/photo/retirar')
  retirarFoto(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
              @Body() body: any) {
    return this.contatos.retirarFoto(user, { personId: id }, body ?? {});
  }

  /** O vocabulário dos vínculos — rota de palavra fixa, antes de `:id`. */
  @Get('contacts/kinds')
  vinculos() { return this.contatos.vocabulario(); }

  @RegistroDaRota('id', 'person')
  @Get(':id/contacts')
  contatosDo(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.contatos.listar(user, id);
  }

  @Post(':id/contacts')
  novoContato(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
              @Body() body: any) {
    return this.contatos.criar(user, id, body ?? {});
  }

  /* ALERGIA, CONDIÇÃO E RESTRIÇÃO ALIMENTAR (fase 166): registrar e encerrar. */
  @Post(':id/health-conditions')
  novaCondicao(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
               @Body() body: any) {
    return this.saude.registrarCondicao(user, id, body ?? {});
  }

  @Post('health-conditions/:conditionId/end')
  encerrarCondicao(@CurrentUser() user: AuthenticatedUser,
                   @Param('conditionId', ParseUUIDPipe) conditionId: string, @Body() body: any) {
    return this.saude.encerrar(user, 'condicao', conditionId, body?.motivo);
  }

  @Post(':id/food-restrictions')
  novaRestricao(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
                @Body() body: any) {
    return this.saude.registrarRestricao(user, id, body ?? {});
  }

  @Post('food-restrictions/:restrictionId/end')
  encerrarRestricao(@CurrentUser() user: AuthenticatedUser,
                    @Param('restrictionId', ParseUUIDPipe) restrictionId: string, @Body() body: any) {
    return this.saude.encerrar(user, 'restricao', restrictionId, body?.motivo);
  }

  /* O ATENDIMENTO DA EQUIPE TÉCNICA (fase 218): a área, o dia, o que foi
     trabalhado e os arquivos (o desenho, a folha da atividade). */
  @Get('technical-sessions/attachments/:anexoId/file')
  arquivoDoAtendimento(@CurrentUser() user: AuthenticatedUser,
                       @Param('anexoId', ParseUUIDPipe) anexoId: string) {
    return this.atendimentos.arquivo(user, anexoId);
  }

  /** Baixar o arquivo de um atendimento (fase 306), depois de ver: fica anotado como baixado. */
  @Post('technical-sessions/attachments/:anexoId/download')
  baixarArquivoDoAtendimento(@CurrentUser() user: AuthenticatedUser,
                             @Param('anexoId', ParseUUIDPipe) anexoId: string) {
    return this.atendimentos.arquivo(user, anexoId, true);
  }

  /** Juntar o arquivo que faltou a um atendimento (fase 284): só quem o registrou. */
  @Post('technical-sessions/:sessionId/attachments')
  juntarAoAtendimento(@CurrentUser() user: AuthenticatedUser,
                      @Param('sessionId', ParseUUIDPipe) sessionId: string, @Body() body: any) {
    return this.atendimentos.anexar(user, sessionId, body ?? {});
  }

  /** Baixar os atendimentos de um período em Word (fase 284), com a finalidade registrada. */
  @RegistroDaRota('id', 'person')
  @Post(':id/technical-sessions/export')
  exportarAtendimentos(@CurrentUser() user: AuthenticatedUser,
                       @Param('id', ParseUUIDPipe) id: string, @Body(CorpoConferido) body: any) {
    return this.atendimentos.exportar(user, id, body ?? {});
  }

  @RegistroDaRota('id', 'person')
  @Get(':id/technical-sessions')
  atendimentosDo(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.atendimentos.listar(user, id);
  }

  @Post(':id/technical-sessions')
  registrarAtendimento(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
                       @Body() body: any) {
    return this.atendimentos.registrar(user, id, body ?? {});
  }

  /* Corrigir o contato, com o antes guardado (fase 215). */
  @Post('contacts/:contactId/corrigir')
  corrigirContato(@CurrentUser() user: AuthenticatedUser,
                  @Param('contactId', ParseUUIDPipe) contactId: string, @Body() body: any) {
    return this.contatos.corrigir(user, contactId, body ?? {});
  }

  @RegistroDaRota('contactId', 'person_contact')
  @Get('contacts/:contactId/correcoes')
  correcoesDoContato(@CurrentUser() user: AuthenticatedUser,
                     @Param('contactId', ParseUUIDPipe) contactId: string) {
    return this.contatos.correcoesDoContato(user, contactId);
  }

  /* Marcar e encerrar quem não pode entrar (fase 356): técnica e coordenação, com o motivo. */
  @Post('contacts/:contactId/impedir')
  impedirContato(@CurrentUser() user: AuthenticatedUser,
                 @Param('contactId', ParseUUIDPipe) contactId: string, @Body(CorpoConferido) body: any) {
    return this.contatos.impedir(user, contactId, body ?? {});
  }

  @Post('contacts/:contactId/impedimento/encerrar')
  encerrarImpedimento(@CurrentUser() user: AuthenticatedUser,
                      @Param('contactId', ParseUUIDPipe) contactId: string, @Body(CorpoConferido) body: any) {
    return this.contatos.encerrarImpedimento(user, contactId, body ?? {});
  }

  @Post('contacts/:contactId/end')
  encerrarContato(@CurrentUser() user: AuthenticatedUser,
                  @Param('contactId', ParseUUIDPipe) contactId: string,
                  @Body() body: { motivo?: string }) {
    return this.contatos.encerrar(user, contactId, body?.motivo ?? '');
  }

  @RegistroDaRota('id', 'person')
  @Get(':id/correcoes')
  correcoes(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.profile.correcoes(user, id);
  }

  /** O que os campos descritivos do perfil diziam antes (migração 0850). */
  @RegistroDaRota('id', 'person')
  @Get(':id/detalhe-historico')
  detalheHistorico(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.profile.detalheHistorico(user, id);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
         @Body() body: Record<string, string | null>) {
    return this.profile.updateDetail(user, id, body);
  }

  // ---- O dossiê do acolhido (§6.1) e o álbum de vivências (§6.9) ----
  // `catalogo` é palavra fixa e vem ANTES de `:id`, que exige uuid.

  @Get('dossie/catalogo')
  catalogo() { return this.dossie.catalogo(); }

  @RegistroDaRota('id', 'person')
  @Get(':id/dossie')
  dossieDo(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.dossie.dossie(user, id);
  }

  @Post(':id/documents')
  anexar(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
         @Body() body: any) {
    return this.dossie.anexar(user, id, body);
  }

  /** O ACEITE — de quem olhou a prévia. Anexar não confere. */
  @Post(':id/documents/:docId/accept')
  aceitar(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
          @Param('docId', ParseUUIDPipe) docId: string, @Body() body: any) {
    return this.dossie.aceitar(user, id, docId, body?.nota);
  }

  /** Os bytes, para a prévia. Cada abertura vira registro (§20). */
  @RegistroDaRota('id', 'person')
  @Get(':id/documents/:docId/file')
  arquivoDo(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
            @Param('docId', ParseUUIDPipe) docId: string) {
    return this.dossie.arquivo(user, id, docId);
  }

  /** As páginas do PDF como imagem, para ler o texto no aparelho (fase 234). */
  @RegistroDaRota('id', 'person')
  @Get(':id/documents/:docId/paginas')
  paginasDo(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
            @Param('docId', ParseUUIDPipe) docId: string) {
    return this.dossie.paginas(user, id, docId);
  }

  /** O texto que a pessoa conferiu com o papel; corrigir acrescenta versão (fase 234). */
  @Post(':id/documents/:docId/texto')
  guardarTexto(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
               @Param('docId', ParseUUIDPipe) docId: string, @Body() body: any) {
    return this.dossie.guardarTexto(user, id, docId, body ?? {});
  }

  @RegistroDaRota('id', 'person')
  @Get(':id/memories')
  vivencias(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.dossie.vivencias(user, id);
  }

  @Post(':id/memories')
  registrarVivencia(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
                    @Body() body: any) {
    return this.dossie.registrarVivencia(user, id, body);
  }

  /** O relatório das vivências: a folha para ver, com as escolhas de quem pede (fase 237). */
  @Post(':id/memories/folha')
  folhaDasVivencias(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
                    @Body(CorpoConferido) body: any) {
    return this.dossie.folhaDasVivencias(user, id, body ?? {});
  }

  /** O mesmo relatório em Word, com a finalidade e o registro (fase 237). */
  @Post(':id/memories/export')
  exportarVivencias(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
                    @Body(CorpoConferido) body: any) {
    return this.dossie.exportarVivencias(user, id, body ?? {});
  }

  @RegistroDaRota('id', 'person')
  @Get(':id/memories/:memId/file')
  fotoDaVivencia(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
                 @Param('memId', ParseUUIDPipe) memId: string) {
    return this.dossie.foto(user, id, memId);
  }

  /**
   * UMA foto específica da vivência (fase 124) — a vivência passou a ter
   * quantas tiver. A rota acima continua valendo e devolve a primeira.
   */
  @RegistroDaRota('id', 'person')
  @Get(':id/memories/:memId/photos/:fotoId')
  umaFotoDaVivencia(@CurrentUser() user: AuthenticatedUser,
                    @Param('id', ParseUUIDPipe) id: string,
                    @Param('memId', ParseUUIDPipe) memId: string,
                    @Param('fotoId', ParseUUIDPipe) fotoId: string) {
    return this.dossie.foto(user, id, memId, fotoId);
  }

  /* A MINIATURA da foto (fase 209): o álbum lista as pequenas; a inteira abre no toque. */
  @RegistroDaRota('id', 'person')
  @Get(':id/memories/:memId/photos/:fotoId/miniatura')
  miniaturaDaFoto(@CurrentUser() user: AuthenticatedUser,
                  @Param('id', ParseUUIDPipe) id: string,
                  @Param('memId', ParseUUIDPipe) memId: string,
                  @Param('fotoId', ParseUUIDPipe) fotoId: string) {
    return this.dossie.foto(user, id, memId, fotoId, true);
  }

  /* QUEM APARECE NA FOTO (fase 209): a pessoa marca, e não um reconhecimento de rosto. */
  @RegistroDaRota('id', 'person')
  @Get(':id/aparece-em')
  fotosEmQueAparece(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.dossie.fotosEmQueAparece(user, id);
  }

  @Post('memory-photos/:fotoId/pessoas')
  marcarNaFoto(@CurrentUser() user: AuthenticatedUser,
               @Param('fotoId', ParseUUIDPipe) fotoId: string, @Body(CorpoConferido) body: any) {
    return this.dossie.marcarNaFoto(user, fotoId, body ?? {});
  }

  @Post('memory-tags/:marcaId/remover')
  desmarcarDaFoto(@CurrentUser() user: AuthenticatedUser,
                  @Param('marcaId', ParseUUIDPipe) marcaId: string, @Body(CorpoConferido) body: any) {
    return this.dossie.desmarcarDaFoto(user, marcaId, body ?? {});
  }

  /**
   * BAIXAR o documento do dossiê (fase 124) — *"poder visualizar a hora que
   * eles quiserem e baixar"*.
   *
   * `POST`, e não um `GET` com parâmetro: sair com o arquivo é um ato, e um
   * verbo que a rede inteira trata como leitura idempotente é o verbo errado
   * para um ato que deixa linha na auditoria.
   */
  @Post(':id/documents/:docId/download')
  baixarDoc(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
            @Param('docId', ParseUUIDPipe) docId: string) {
    return this.dossie.arquivo(user, id, docId, true);
  }

  /*
   * A ROTA CURTA DO DOSSIÊ SAIU NA FASE 130.
   *
   * `GET :id/documents/:docId` devolvia o metadado de um documento e registrava
   * `document.open` — **sem nada ser aberto**. Ela era restolho de um plano que
   * não aconteceu: a resposta anunciava
   * `download: { pronto: false, motivo: 'Armazenamento de objetos entra na Fase 3' }`,
   * e o baixar chegou na fase 124 por OUTRA rota (`/download`).
   *
   * Nenhuma tela a chamava, e o servidor de mentira nem a atendia. O que ela
   * provava — o educador levando 404 no documento judicial, idêntico a
   * inexistente — passou a ser provado no `/file`, que é por onde a tela passa
   * de verdade. Fronteira provada em rota que ninguém abre é fronteira que
   * ninguém confere.
   */

  // ---- Benefícios: comandos específicos, nunca update genérico (§25) ----

  /** Palavra fixa, e por isso vem ANTES de `:id/benefits/*`. */
  @Get('benefits/kinds')
  tiposBeneficio() { return this.benefits.vocabulario(); }

  /**
   * Quem abriu, alterou ou tentou abrir esta área. POST como o `view`, e pela
   * mesma razão: ler o histórico de um dado bancário também é um ato.
   */
  @Post(':id/benefits/history')
  benefitsHistory(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.benefits.historico(user, id);
  }

  @Post(':id/benefits/view')
  benefitsView(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
               @Body() body: { finalidade: string }) {
    return this.benefits.list(user, id, body.finalidade ?? '');
  }

  @Post(':id/benefits')
  benefitsUpsert(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
                 @Body() body: any) {
    return this.benefits.upsert(user, id, body);
  }

  // ---- Cofre de acessos do acolhido (§6.10) ----
  // Só a coordenação da casa. Cada abertura exige finalidade e fica registrada.

  @Get('credentials/kinds')
  tiposCredencial() { return this.credentials.tipos(); }

  @Post(':id/credentials/view')
  credenciais(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.credentials.listar(user, id);
  }

  @Post(':id/credentials')
  guardarCredencial(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
                    @Body() body: any) {
    return this.credentials.guardar(user, id, body);
  }

  /** Abrir uma senha: devolve uma vez, com finalidade, e registra antes. */
  @Post(':id/credentials/:credId/reveal')
  revelarCredencial(@CurrentUser() user: AuthenticatedUser,
                    @Param('id', ParseUUIDPipe) id: string,
                    @Param('credId', ParseUUIDPipe) credId: string,
                    @Body() body: { finalidade: string }) {
    return this.credentials.revelar(user, credId, body?.finalidade ?? '');
  }

  @Post(':id/credentials/history')
  historicoCredencial(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.credentials.historico(user, id);
  }

  @Post(':id/benefits/export')
  benefitsExport(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
                 @Body(CorpoConferido) body: { formato: string; finalidade: string }) {
    return this.benefits.export(user, id, body.formato ?? 'pdf', body.finalidade ?? '');
  }
}

@Controller('transfers')
@UseGuards(SessionGuard)
export class TransfersController {
  constructor(@Inject(TransfersService) private readonly transfers: TransfersService) {}

  @Post()
  request(@CurrentUser() user: AuthenticatedUser,
          @Body() body: { personId: string; toHouseId: string; reason: string }) {
    return this.transfers.request(user, body);
  }

  /** Recebidas: o que outras casas pediram a esta. */
  @Get('inbox')
  inbox(@CurrentUser() user: AuthenticatedUser, @Query('houseId', ParseUUIDPipe) houseId: string) {
    return this.transfers.inbox(user, houseId);
  }

  /** Da casa: o que esta casa pediu, com a resposta que veio. */
  @Get('outbox')
  outbox(@CurrentUser() user: AuthenticatedUser, @Query('houseId', ParseUUIDPipe) houseId: string) {
    return this.transfers.outbox(user, houseId);
  }

  /** Conversa entre as duas coordenações sobre a solicitação (§3.3: no sistema). */
  @RegistroDaRota('id', 'transfer_request')
  @Get(':id/messages')
  messages(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.transfers.messages(user, id);
  }

  @Post(':id/messages')
  sendMessage(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
              @Body() body: { casaId: string; texto: string }) {
    return this.transfers.sendMessage(user, id, body);
  }

  @Post(':id/cancel')
  cancel(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
         @Body() body: { motivo: string }) {
    return this.transfers.cancel(user, id, body?.motivo ?? '');
  }

  @Post(':id/accept')
  accept(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
         @Body() body: { nota?: string }) {
    return this.transfers.accept(user, id, body?.nota);
  }

  @Post(':id/decline')
  decline(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string,
          @Body() body: { motivo: string }) {
    return this.transfers.decline(user, id, body?.motivo ?? '');
  }
}

@Controller('reports')
@UseGuards(SessionGuard)
export class ReportsController {
  constructor(@Inject(ProfileService) private readonly profile: ProfileService) {}

  /** Relatório mínimo de alimentação — sem CPF, diagnóstico ou caso (§7). */
  @Get('kitchen')
  kitchen(@CurrentUser() user: AuthenticatedUser, @Query('houseId', ParseUUIDPipe) houseId: string) {
    return this.profile.kitchenReport(user, houseId);
  }
}
