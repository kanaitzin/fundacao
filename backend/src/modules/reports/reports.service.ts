import {
  BadRequestException, ConflictException, ForbiddenException,
  Inject, Injectable, NotFoundException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { DatabaseService } from '../../kernel/database/database.service';
import { ConteudoService } from './conteudo.service';
import {
  MAXIMO_DE_RETIRADOS, PARTES_DO_INDIVIDUAL, QUEM_GERA_A_HISTORIA, QUEM_LE_O_ATENDIMENTO_TECNICO,
  TIPOS_DA_HISTORIA,
} from './rotulos-dos-registros';
import { casasForaDoAlcance, registrosDaHistoria } from './historia';
import { DataDoDia } from '../../kernel/common/data-do-dia.pipe';
import { hojeNaInstituicao, inicioDoDiaNaInstituicao } from '../../kernel/common/tempo';
import { DocumentoService } from './documento.service';
import { AuditService } from '../../kernel/audit/audit.service';
import { AuthenticatedUser } from '../../kernel/contracts';

/**
 * RELATÓRIOS (§14.5, §14.6, §18.3, §18.4).
 *
 * Três coisas que este serviço faz de propósito:
 *
 *  * **exige finalidade.** Não existe relatório "só para ver". A finalidade
 *    fica no documento e no log de exportação — é o que permite responder,
 *    depois, por que aquele conjunto de dados saiu do sistema;
 *
 *  * **mantém a fonte de cada trecho.** Cada seção guarda de onde veio, quem
 *    registrou e quando. Um relatório que perde a origem vira boato com
 *    papel timbrado;
 *
 *  * **não envia nada.** Gerar e entregar são atos diferentes. O sistema
 *    gera; a entrega ao Judiciário, ao Conselho Tutelar ou ao MP é humana e
 *    fica registrada como ato de alguém, com destinatário, meio e protocolo
 *    (§14.6). Não há endpoint, fila ou integração de envio — procurar por
 *    "send" neste módulo não encontra nada, e isso é a garantia.
 */

export const TIPOS_RELATORIO = [
  { cod: 'diario', label: 'Diário', escopo: 'casa' },
  { cod: 'semanal', label: 'Semanal', escopo: 'pessoa' },
  { cod: 'mensal', label: 'Mensal', escopo: 'pessoa' },
  { cod: 'periodo', label: 'Período personalizado', escopo: 'casa' },
  { cod: 'individual', label: 'Individual completo', escopo: 'pessoa' },
  /* Fase 369: todo registro da criança, inteiro, em ordem de data; só para quem lê o
     atendimento técnico, porque ele vem com o que foi trabalhado. */
  { cod: 'historia', label: 'História da criança em ordem de data', escopo: 'pessoa' },
  { cod: 'medicamentos', label: 'Medicamentos', escopo: 'casa' },
  { cod: 'atividades', label: 'Atividades', escopo: 'casa' },
  { cod: 'ocorrencias', label: 'Ocorrências', escopo: 'casa' },
  { cod: 'reuniao_tecnica', label: 'Reunião técnica', escopo: 'casa' },
  { cod: 'audiencia', label: 'Audiência concentrada', escopo: 'pessoa' },
  { cod: 'judiciario', label: 'Judiciário', escopo: 'pessoa' },
  { cod: 'mensal_da_casa', label: 'Mensal da casa', escopo: 'casa' },
  { cod: 'atas_consolidadas', label: 'ATAs consolidadas', escopo: 'casa' },
  { cod: 'alimentacao', label: 'Alimentação e restrições', escopo: 'casa' },
  { cod: 'desenvolvimento', label: 'Desenvolvimento da criança na casa', escopo: 'pessoa' },
  { cod: 'historico', label: 'Histórico institucional', escopo: 'pessoa' },
  { cod: 'saude', label: 'Evolução e Resumo de Saúde', escopo: 'pessoa' },
  { cod: 'beneficios', label: 'Benefícios e dados bancários', escopo: 'pessoa', restrito: true },
] as const;

/** Como o cargo aparece embaixo da assinatura, no papel. */
const CARGO_LABEL: Record<string, string> = {
  gestor_geral: 'Gestor Geral',
  coordenador: 'Coordenação da unidade',
  equipe_tecnica: 'Equipe técnica',
  enfermagem: 'Enfermagem',
  lider_diurno: 'Líder Diurno',
  lider_noturno_geral: 'Líder Noturno Geral',
  educador: 'Educador social',
};

/** Os que só existem depois de aprovados por quem não os escreveu (§14.6). */
const EXIGEM_APROVACAO = ['judiciario', 'audiencia', 'mensal_da_casa'];

/**
 * Seções da Audiência Concentrada.
 *
 * A primeira lista veio do §14.6 e tinha onze seções. O documento REAL que a
 * Fundação levou à audiência de março tem quatro blocos por criança:
 * Acompanhamento, Saúde, Educação e Profissionalização, Contexto
 * Sociofamiliar. Ele é mais curto porque foi escrito por quem redige de
 * verdade, na véspera, para vinte crianças.
 *
 * Então o padrão passou a ser o real, e o restante do §14.6 fica como seções
 * OPCIONAIS, oferecidas quando o caso pede — apadrinhamento e projeto de vida
 * aparecem no texto da Fundação dentro do bloco sociofamiliar, e forçar onze
 * títulos criaria nove campos vazios que, num documento judicial, são lidos
 * como ausência de trabalho.
 *
 * Os quatro blocos também são os mesmos eixos do acompanhamento mensal
 * (§14.3), o que não é coincidência: é o que permite a audiência ser montada
 * a partir do que já foi escrito no mês, com fonte, autor e data.
 */
export const SECOES_AUDIENCIA = [
  'acompanhamento',
  'saúde',
  'educação e profissionalização',
  'contexto sociofamiliar',
];

/** Oferecidas conforme o caso, não como campo em branco a preencher. */
export const SECOES_AUDIENCIA_OPCIONAIS = [
  'identificação e resumo do acolhimento',
  'apadrinhamento',
  'projeto de vida',
  'autonomia e preparação para desligamento',
  'benefícios, quando pertinentes',
  'situação judicial',
  'pedidos',
  'encaminhamentos e pendências',
];

@Injectable()
export class ReportsService {
  constructor(
    @Inject(ConteudoService) private readonly conteudo: ConteudoService,
    @Inject(DocumentoService) private readonly documento: DocumentoService,
    @Inject(DatabaseService) private readonly db: DatabaseService,
    @Inject(AuditService) private readonly audit: AuditService,
  ) {}

  tipos(user: AuthenticatedUser) {
    const podeBanco = ['coordenador', 'gestor_geral'].includes(user.role);
    return TIPOS_RELATORIO
      .filter((t) => !('restrito' in t && t.restrito) || podeBanco)
      .filter((t) => t.cod !== 'historia' || QUEM_GERA_A_HISTORIA.includes(user.role))
      .map((t) => ({
        ...t, exigeAprovacao: EXIGEM_APROVACAO.includes(t.cod),
        secoes: t.cod === 'audiencia' ? SECOES_AUDIENCIA : undefined,
        secoesOpcionais: t.cod === 'audiencia' ? SECOES_AUDIENCIA_OPCIONAIS : undefined,
        /* O que quem gera pode escolher (fase 368); os atendimentos técnicos, só para quem os lê. */
        partes: t.cod === 'individual'
          ? PARTES_DO_INDIVIDUAL.filter((x) => x !== 'Atendimentos da equipe técnica'
              || QUEM_LE_O_ATENDIMENTO_TECNICO.includes(user.role))
          : undefined,
        tiposDaHistoria: t.cod === 'historia' ? TIPOS_DA_HISTORIA : undefined,
      }));
  }

  /**
   * A PRÉVIA DA HISTÓRIA (fase 369): antes de montar, quem gera vê cada registro que vai
   * entrar e tira o que não quer. Sem a data inicial, o período começa no acolhimento. Ver
   * não é exportar: não grava nada.
   */
  async previaDaHistoria(user: AuthenticatedUser, body: { personId?: unknown; de?: unknown; ate?: unknown }) {
    if (!QUEM_GERA_A_HISTORIA.includes(user.role)) {
      throw new ForbiddenException(
        'A história da criança é da equipe técnica, da coordenação e da gestão.');
    }
    const pessoa = typeof body?.personId === 'string' ? body.personId : '';
    if (!/^[0-9a-f-]{36}$/i.test(pessoa)) throw new BadRequestException('Escolha a criança.');
    return this.db.asUser(user.id, async (c) => {
      /* A porta é o alcance de quem gera, o mesmo que a gravação confere (`rep_insert`): o nome
         sozinho se lê também de quem já saiu da casa (revisão do banco, fase 370). */
      const { rows: [p] } = await c.query(
        `SELECT CASE WHEN $1::uuid IN (SELECT app_pessoas_no_alcance())
                     THEN app_person_display_name($1::uuid) END AS nome,
                least((SELECT min(admitted_on) FROM admission_record WHERE person_id = $1::uuid),
                      (SELECT min((started_at AT TIME ZONE app_fuso())::date) FROM house_stay
                        WHERE person_id = $1::uuid))::text AS desde`, [pessoa]);
      if (!p?.nome) throw new NotFoundException('Acolhido não encontrado, ou fora do seu alcance.');
      const hoje = hojeNaInstituicao();
      const dia = new DataDoDia();
      const de = dia.transform(typeof body?.de === 'string' ? body.de : undefined) ?? p.desde ?? hoje;
      const ate = dia.transform(typeof body?.ate === 'string' ? body.ate : undefined) ?? hoje;
      if (de > ate) throw new BadRequestException('A data inicial vem depois da final.');
      const { ini, fim } = this.janela(de, ate);
      const registros = await registrosDaHistoria(c, {
        pessoa, ini, fim, de, ate, tipos: TIPOS_DA_HISTORIA.map((t) => t.cod) });
      const foraDoAlcance = await casasForaDoAlcance(c, { pessoa, ini, fim });
      return {
        acolhido: p.nome, de, ate, desdeOAcolhimento: p.desde, foraDoAlcance,
        tipos: TIPOS_DA_HISTORIA.map((t) => ({
          ...t, quantos: registros.filter((r) => r.tipo === t.cod).length })),
        registros: registros.map((r) => ({
          chave: r.chave, tipo: r.tipo, dia: r.dia, hora: r.hora, titulo: r.titulo, por: r.por,
          resumo: r.texto.length > 220 ? `${r.texto.slice(0, 217).trimEnd()}…` : r.texto,
        })),
      };
    });
  }

  /** O primeiro dia inteiro e o último dia inteiro, como instantes, no fuso da instituição. */
  private janela(de: string, ate: string) {
    /* O dia seguinte é conta de calendário, sem fuso: o fuso entra só no começo de cada dia. */
    const seguinte = new Date(Date.UTC(+ate.slice(0, 4), +ate.slice(5, 7) - 1, +ate.slice(8, 10) + 1))
      .toISOString().slice(0, 10);
    const ini = inicioDoDiaNaInstituicao(de).toISOString();
    const fim = inicioDoDiaNaInstituicao(seguinte).toISOString();
    return { ini, fim };
  }

  /**
   * Monta o relatório. Nasce em rascunho; os que vão para fora só saem
   * depois de aprovados por outra pessoa.
   */
  async gerar(user: AuthenticatedUser, input: {
    kind: string; houseId?: string; personId?: string;
    de: string; ate: string; finalidade: string; formato?: string;
    secoes?: { titulo: string; texto: string; fonte?: string; autor?: string; em?: string }[];
    partes?: unknown;
    retirados?: unknown;
  }) {
    const tipo = TIPOS_RELATORIO.find((t) => t.cod === input.kind);
    if (!tipo) throw new BadRequestException('Tipo de relatório desconhecido.');
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral', 'enfermagem'].includes(user.role)) {
      throw new ForbiddenException('Este cargo não gera relatórios.');
    }
    if ('restrito' in tipo && tipo.restrito && !['coordenador', 'gestor_geral'].includes(user.role)) {
      throw new ForbiddenException(
        'Relatório de benefícios é área restrita: coordenação da casa atual e Gestor Geral (§6.10).');
    }
    if (!input.finalidade?.trim() || input.finalidade.trim().length < 10) {
      throw new BadRequestException(
        'Descreva a finalidade do relatório (mínimo 10 caracteres). Ela fica no documento e no registro de exportação.');
    }
    if (!input.de || !input.ate) throw new BadRequestException('Informe o período.');
    if (input.kind === 'historia' && !QUEM_GERA_A_HISTORIA.includes(user.role)) {
      throw new ForbiddenException(
        'A história da criança é da equipe técnica, da coordenação e da gestão.');
    }
    /* As partes escolhidas (fase 368): só no Individual completo, e só da lista dele. Na
       história (fase 369), os tipos de registro. */
    let partes: string[] | null = null;
    if (input.partes !== undefined && input.partes !== null) {
      const l = Array.isArray(input.partes) ? input.partes.map(String) : [];
      const lista: readonly string[] = input.kind === 'historia'
        ? TIPOS_DA_HISTORIA.map((t) => t.cod) : PARTES_DO_INDIVIDUAL;
      if (!['individual', 'historia'].includes(input.kind) || !l.length || l.some((x) => !lista.includes(x))) {
        throw new BadRequestException('Escolha ao menos uma das partes do relatório.');
      }
      partes = [...new Set(l)];
    }
    /* Os registros tirados um a um da história (fase 369), pela chave da prévia. */
    let retirados: string[] | null = null;
    if (input.retirados !== undefined && input.retirados !== null) {
      const l = Array.isArray(input.retirados) ? input.retirados : null;
      if (input.kind !== 'historia' || !l || l.length > MAXIMO_DE_RETIRADOS
          || l.some((x) => typeof x !== 'string' || x.length > 120)) {
        throw new BadRequestException('A lista dos registros retirados não veio inteira. Abra a prévia de novo.');
      }
      retirados = [...new Set(l as string[])];
    }
    if (tipo.escopo === 'pessoa' && !input.personId) {
      throw new BadRequestException('Este relatório é de um acolhido: informe de quem.');
    }
    if (tipo.escopo === 'casa' && !input.houseId) {
      throw new BadRequestException('Este relatório é da casa: informe a unidade.');
    }

    // Cada seção carrega a própria origem. Sem fonte, o trecho fica marcado
    // como redigido pelo autor — nunca como fato de origem desconhecida.
    /*
     * O relatório nascia vazio, e isso foi o achado mais caro do ensaio de
     * uso: a equipe abria o documento e encontrava um formulário em branco,
     * tendo que digitar à mão o que o sistema inteiro já sabia. Quando o autor
     * não manda seções, o sistema monta a parte factual e deixa em branco,
     * marcados como pendência, os campos que só uma pessoa pode escrever.
     */
    const doSistema = (input.secoes?.length ?? 0) > 0
      ? []
      : await this.conteudo.montar(user, {
          kind: input.kind, houseId: input.houseId, personId: input.personId,
          de: input.de, ate: input.ate, partes, retirados,
        });

    const secoes = [
      ...doSistema.map((s) => ({
        titulo: s.titulo, texto: s.texto, ...(s.registros ? { registros: true } : {}),
        fonte: s.fonte ?? 'registros da equipe',
        aPreencher: s.aPreencher ?? false,
        autor: s.aPreencher ? null : 'Rede Acolher',
        em: new Date().toISOString(),
      })),
      ...(input.secoes ?? []).map((s) => ({
        titulo: s.titulo, texto: s.texto,
        fonte: s.fonte ?? 'redigido pelo autor do relatório',
        aPreencher: false,
        autor: s.autor ?? user.fullName, em: s.em ?? new Date().toISOString(),
      })),
    ];
    const body = { finalidade: input.finalidade.trim(), secoes };
    const checksum = createHash('sha256').update(JSON.stringify(body)).digest('hex');

    const r = await this.db.asUser(user.id, async (c) => {
      const { rows: [row] } = await c.query(
        `INSERT INTO report_document (house_id, person_id, kind, period_start, period_end,
                                      purpose, format, body, checksum, created_by, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9, app_current_user(), 'rascunho')
         RETURNING id, status, version`,
        [input.houseId ?? null, input.personId ?? null, input.kind, input.de, input.ate,
         input.finalidade.trim(), input.formato ?? 'pdf', JSON.stringify(body), checksum]);
      return row;
    });

    await this.audit.log({
      action: 'report.generate', actorId: user.id, institutionId: user.institutionId,
      /* Relatório de pessoa não tem unidade no formulário — a casa vem de quem
         ele fala, ou a coordenação da casa não vê nem que ele foi criado. */
      houseId: input.houseId ?? await this.casaDoRelatorio(r.id, user),
      entity: 'report', entityId: r.id,
      detail: { tipo: input.kind, de: input.de, ate: input.ate, secoes: secoes.length,
                ...(input.kind === 'historia' ? { tipos: partes?.length ?? TIPOS_DA_HISTORIA.length,
                                                   retirados: retirados?.length ?? 0 } : {}) },
    });

    return {
      id: r.id, situacao: r.status, versao: r.version, checksum,
      exigeAprovacao: EXIGEM_APROVACAO.includes(input.kind),
      aviso: EXIGEM_APROVACAO.includes(input.kind)
        ? 'Rascunho criado. Este relatório só vale depois de aprovado por outra pessoa — e o sistema não envia nada a ninguém: a entrega é sua, e fica registrada.'
        : 'Rascunho criado.',
    };
  }

  /**
   * A CASA DE UM RELATÓRIO — e por que ela não é só `house_id` (fase 149).
   *
   * Relatório de CASA traz a unidade no formulário; relatório de CRIANÇA não
   * traz nenhuma, e é o segundo que vai à audiência. A auditoria de um
   * documento sem casa é invisível para a coordenação da casa (`audit_select`
   * compara `house_id` com o alcance, e NULL não é igual a nada), e era assim
   * que o judiciário de uma criança da Casa 03 era gerado, aprovado, exportado
   * e entregue sem que a coordenadora dela pudesse ver um único desses atos.
   *
   * Então a casa do relatório é a dele OU a de quem ele fala.
   */
  private async casaDoRelatorio(id: string, user: AuthenticatedUser): Promise<string | null> {
    return this.db.asUser(user.id, async (c) => {
      const { rows: [r] } = await c.query(
        `SELECT coalesce(house_id, app_person_house(person_id)) AS casa
           FROM report_document WHERE id = $1`, [id]);
      return (r?.casa as string | null) ?? null;
    });
  }

  async abrir(user: AuthenticatedUser, id: string) {
    const row = await this.db.asUser(user.id, async (c) => {
      const { rows: [r] } = await c.query(
        `SELECT r.*, app_user_display_name(r.approved_by) AS aprovador,
                app_user_display_name(r.created_by) AS autor,
                h.code AS casa_codigo, h.name AS casa_nome,
                CASE WHEN r.person_id IS NOT NULL
                     THEN app_person_display_name(r.person_id) END AS acolhido
           FROM report_document r
           -- rls-join-ok: house não filtra por linha aqui; os nomes vêm por
           -- função, porque app_user TEM RLS de linha e a Enfermagem, que lê
           -- relatórios, não alcança o cadastro dos colegas.
           LEFT JOIN house h ON h.id = r.house_id
          WHERE r.id = $1`, [id]);
      return r;
    });
    if (!row) throw new NotFoundException('Relatório não encontrado.');
    return {
      id: row.id, tipo: row.kind, situacao: row.status, versao: row.version,
      periodo: { de: row.period_start, ate: row.period_end },
      finalidade: row.purpose, formato: row.format, corpo: row.body,
      autor: row.autor, aprovador: row.aprovador, aprovadoEm: row.approved_at,
      aprovadoPor: row.aprovador,
      unidade: row.casa_codigo ? `${row.casa_codigo} ${row.casa_nome}` : null,
      acolhido: row.acolhido ?? null,
      checksum: row.checksum,
    };
  }

  /**
   * A LISTA DE RELATÓRIOS, como a tela precisa dela.
   *
   * Até 01/09/2026 esta consulta devolvia sete campos e a tela lia onze: o
   * nome do acolhido, o autor, se este usuário pode aprovar e as entregas já
   * registradas. Nada disso vinha — e `r.entregas.map(...)` derrubava a aba
   * inteira contra o servidor de verdade. No protótipo funcionava, porque o
   * `mock.ts` fora escrito olhando a tela.
   *
   * O `contrato-rotas.spec` pega a rota que não existe; ele não pega a rota
   * que existe e responde OUTRA COISA. Por isso o `relatorios.e2e` passou a
   * conferir o formato desta resposta campo a campo.
   *
   * `podeAprovar` é calculado AQUI, e não na tela, porque é a mesma regra de
   * `app_approve_report`: coordenação ou gestão, e nunca quem redigiu. Uma
   * segunda cópia na tela divergiria — e a que divergisse seria a que mostra
   * um botão que o servidor recusa.
   */
  async listar(user: AuthenticatedUser, houseId?: string, personId?: string) {
    return this.db.asUser(user.id, async (c) => {
      const { rows } = await c.query(
        `SELECT r.id, r.kind, r.status, r.version, r.period_start, r.period_end,
                r.purpose, r.created_at, r.created_by,
                app_user_display_name(r.created_by) AS autor,
                h.code AS casa_codigo,
                CASE WHEN r.person_id IS NOT NULL
                     THEN app_person_display_name(r.person_id) END AS acolhido
           FROM report_document r
           -- rls-join-ok: house não filtra por linha aqui, e o NOME de quem
           -- escreveu vem por função — app_user tem RLS de linha, e a
           -- Enfermagem, que lê esta lista, não alcança o cadastro dos colegas.
           LEFT JOIN house h ON h.id = r.house_id
          WHERE ($1::uuid IS NULL OR r.house_id = $1)
            AND ($2::uuid IS NULL OR r.person_id = $2)
          ORDER BY r.created_at DESC LIMIT 100`, [houseId ?? null, personId ?? null]);

      // As entregas de todos os relatórios da página, numa consulta só: uma
      // por relatório faria vinte idas ao banco para desenhar uma lista.
      const { rows: entregas } = await c.query(
        // JOIN interno com `app_user` SUMIRIA com a entrega inteira para quem
        // não alcança o cadastro de quem a registrou — a Enfermagem lê esta
        // lista. O nome vem por função.
        `SELECT d.report_id, d.id, d.destinatario, d.meio, d.entregue_em, d.protocolo,
                app_user_display_name(d.registrado_por) AS registrou
           FROM report_delivery d
          WHERE d.report_id = ANY($1::uuid[])
          ORDER BY d.entregue_em DESC`, [rows.map((r) => r.id)]);

      const rotulo = (cod: string) =>
        TIPOS_RELATORIO.find((t) => t.cod === cod)?.label ?? cod;

      return rows.map((r) => ({
        id: r.id, tipo: rotulo(r.kind), tipoCod: r.kind,
        situacao: r.status, versao: r.version,
        periodo: { de: r.period_start, ate: r.period_end },
        finalidade: r.purpose, em: r.created_at,
        autor: r.autor ?? null,
        acolhido: r.acolhido ?? null,
        unidade: r.casa_codigo ?? null,
        exigeAprovacao: EXIGEM_APROVACAO.includes(r.kind),
        // A mesma regra do comando do banco, para a tela não oferecer um botão
        // que o servidor vai recusar (§14.6).
        podeAprovar: r.status === 'em_aprovacao'
          && ['coordenador', 'gestor_geral'].includes(user.role)
          && r.created_by !== user.id,
        entregas: entregas.filter((d) => d.report_id === r.id).map((d) => ({
          id: d.id, destino: d.destinatario, meio: d.meio, em: d.entregue_em,
          protocolo: d.protocolo, por: d.registrou,
        })),
      }));
    });
  }

  /**
   * ENVIAR PARA APROVAÇÃO.
   *
   * O relatório nasce em `rascunho` (`gerar`), e `app_approve_report` só
   * aprova o que está `em_aprovacao`. Sem este passo, o que a tela criava não
   * chegava a lugar nenhum: ficava rascunho para sempre, com o botão de
   * aprovar escondido e nenhuma explicação. A rota existia desde a fase 6 e
   * nunca teve porta.
   *
   * O estado é lido com trava antes de mudar, para que a recusa DIGA em que
   * situação o relatório está — "não está em rascunho" não ajuda quem já o
   * enviou há dois minutos e está olhando a tela sem saber se funcionou.
   */
  async enviarParaAprovacao(user: AuthenticatedUser, id: string) {
    const r = await this.db.asUser(user.id, async (c) => {
      /*
       * SEM `FOR UPDATE` aqui, e o motivo não é performance.
       *
       * Sob RLS, um `SELECT ... FOR UPDATE` aplica também a policy de UPDATE —
       * e `rep_update` tem `status <> 'aprovado'`. A leitura com trava
       * escondia o relatório APROVADO, e a resposta virava 404: "não existe".
       * Quem acabara de aprová-lo e clicasse em enviar por engano receberia,
       * do sistema, a informação de que o documento sumiu.
       */
      const { rows: [atual] } = await c.query(
        `SELECT id, status, kind FROM report_document WHERE id = $1`, [id]);
      if (!atual) throw new NotFoundException('Relatório não encontrado.');
      if (atual.status === 'em_aprovacao') {
        throw new ConflictException(
          'Este relatório já está aguardando aprovação da coordenação.');
      }
      if (atual.status === 'aprovado') {
        throw new ConflictException(
          'Este relatório já foi aprovado. Aprovado não se reenvia: corrigir gera a versão '
          + 'seguinte, e a anterior continua legível como estava.');
      }

      // A troca de estado é atômica: quem chegar depois não sobrescreve.
      const { rows: [row] } = await c.query(
        `UPDATE report_document SET status = 'em_aprovacao'
          WHERE id = $1 AND status = 'rascunho' RETURNING id, kind`, [id]);
      if (row) return row;

      // Zero linhas com o estado conferido acima tem duas causas, e elas
      // pedem respostas diferentes: outra pessoa enviou no meio do caminho,
      // ou o RLS recusou — `rep_update` não alcança a Enfermagem, que PODE
      // gerar (`rep_insert`) e não pode enviar.
      const { rows: [agora] } = await c.query(
        `SELECT status FROM report_document WHERE id = $1`, [id]);
      if (agora?.status === 'em_aprovacao') {
        throw new ConflictException(
          'Alguém enviou este relatório para aprovação enquanto você olhava a tela.');
      }
      throw new ForbiddenException(
        'Seu cargo gera o relatório, mas não o envia para aprovação. Quem envia é a equipe '
        + 'técnica ou a coordenação da casa.');
    });

    await this.audit.log({
      action: 'report.submit', actorId: user.id, institutionId: user.institutionId,
      houseId: await this.casaDoRelatorio(id, user), entity: 'report', entityId: id, detail: { tipo: r.kind },
    });
    return { situacao: 'em_aprovacao',
      aviso: 'Enviado para aprovação. Quem redigiu não aprova o próprio relatório: a '
        + 'coordenação da casa é quem confere e assina (§14.6).' };
  }

  /** Coordenação aprova; quem redigiu, não (§14.6). */
  async aprovar(user: AuthenticatedUser, id: string) {
    const r = await this.db.asUser(user.id, async (c) => {
      const { rows: [row] } = await c.query(`SELECT * FROM app_approve_report($1)`, [id]);
      return row;
    }).catch((e: any) => {
      const m = String(e?.message ?? '');
      if (m.includes('autor_nao_aprova')) {
        throw new ForbiddenException(
          'Quem redigiu não aprova o próprio relatório. A equipe técnica redige, a coordenação aprova (§14.6).');
      }
      if (m.includes('somente_coordenacao_aprova')) {
        throw new ForbiddenException('Somente a coordenação e o Gestor Geral aprovam relatórios.');
      }
      if (m.includes('nao_esta_em_aprovacao')) {
        throw new ConflictException('Este relatório não está aguardando aprovação.');
      }
      if (m.includes('inexistente') || m.includes('fora_de_escopo')) {
        throw new NotFoundException('Relatório não encontrado.');
      }
      throw e;
    });
    await this.audit.log({
      action: 'report.approve', actorId: user.id, institutionId: user.institutionId,
      houseId: await this.casaDoRelatorio(id, user), entity: 'report', entityId: id, detail: { versao: r.versao },
    });
    return {
      aprovado: true, versao: r.versao,
      aviso: 'Aprovado. Este é o retrato daquele momento — e continua sendo depois da audiência.',
    };
  }

  /**
   * A FOLHA ANTES DE BAIXAR.
   *
   * Devolve a ESTRUTURA do documento — a mesma que vira o .docx —, e não o
   * arquivo. Conferir um relatório exigia baixar, achar na pasta de downloads e
   * abrir o Word; e o que exige tudo isso acaba não sendo conferido.
   *
   * Ver NÃO é exportar: esta rota não gera arquivo, não registra em
   * `export_log` e não pede finalidade. Quem lê o relatório na tela já podia
   * lê-lo na tela. O que deixa rastro é tirar o documento do sistema, e isso
   * continua sendo `POST /:id/export`, com finalidade declarada.
   */
  async previa(user: AuthenticatedUser, id: string) {
    const doc = await this.abrir(user, id);
    const tipo = TIPOS_RELATORIO.find((t) => t.cod === doc.tipo);
    const rascunho = doc.situacao !== 'aprovado';
    const dia = (v: any) => new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric',
    }).format(new Date(`${String(v).slice(0, 10)}T12:00:00Z`));

    return {
      titulo: `Relatório ${tipo?.label ?? doc.tipo}`,
      subtitulo: `Período de ${dia(doc.periodo.de)} a ${dia(doc.periodo.ate)}`,
      identificacao: [
        ...(doc.acolhido ? [{ rotulo: 'Acolhido', valor: doc.acolhido }]
                         : [{ rotulo: 'Abrangência', valor: 'Unidade' }]),
        ...(doc.unidade ? [{ rotulo: 'Unidade', valor: doc.unidade }] : []),
        { rotulo: 'Período', valor: `${dia(doc.periodo.de)} a ${dia(doc.periodo.ate)}` },
        { rotulo: 'Finalidade declarada', valor: doc.finalidade },
        { rotulo: 'Situação do documento',
          valor: rascunho ? 'Rascunho, ainda não aprovado' : 'Aprovado' },
      ],
      secoes: (doc.corpo?.secoes ?? []).map((x: any) => (
        x.aPreencher
          ? { titulo: x.titulo, aPreencher: 'avaliação técnica, a ser redigida pelo profissional que assina' }
          : { titulo: x.titulo,
              paragrafos: String(x.texto ?? '').split('\n').map((l: string) => l.trim())
                .filter(Boolean),
              procedencia: x.fonte }
      )),
      rascunho,
      geradoPor: user.fullName,
      cargo: CARGO_LABEL[user.role] ?? user.role,
      ressalva: 'As seções descritivas foram elaboradas a partir dos registros da equipe, com a '
        + 'origem indicada em cada uma. A avaliação técnica e os encaminhamentos são de autoria '
        + 'do profissional que assina.',
    };
  }

  /**
   * Exportar. Não devolve arquivo mágico: devolve o conteúdo e DEIXA RASTRO
   * de quem exportou, com qual finalidade, formato e filtros (§18.4).
   */
  async exportar(user: AuthenticatedUser, id: string, formato: string, finalidade: string,
                 filtros: Record<string, unknown> = {}) {
    if (!finalidade?.trim() || finalidade.trim().length < 10) {
      throw new BadRequestException('Descreva a finalidade da exportação (mínimo 10 caracteres).');
    }
    const doc = await this.abrir(user, id);
    if (doc.situacao !== 'aprovado' && ['judiciario', 'audiencia'].includes(doc.tipo)) {
      throw new ConflictException(
        'Este relatório ainda não foi aprovado. Ele sai da instituição depois da aprovação.');
    }
    // Planilha carrega o mínimo (§18.4): dado sensível em planilha viaja
    // fácil demais, e ninguém consegue lembrar quem tem qual cópia.
    const corpo = formato === 'planilha'
      ? { finalidade: doc.finalidade, secoes: (doc.corpo?.secoes ?? []).map((s: any) => ({ titulo: s.titulo })) }
      : doc.corpo;

    await this.db.asUser(user.id, async (c) => {
      await c.query(
        `INSERT INTO export_log (user_id, house_id, report_id, kind, period_start, period_end,
                                 purpose, format, filters)
         VALUES (app_current_user(),
                 (SELECT house_id FROM report_document WHERE id = $1), $1, $2, $3, $4, $5, $6, $7::jsonb)`,
        [id, doc.tipo, doc.periodo.de, doc.periodo.ate, finalidade.trim(), formato,
         JSON.stringify(filtros)]);
    });
    await this.audit.log({
      action: 'report.export', actorId: user.id, institutionId: user.institutionId,
      houseId: await this.casaDoRelatorio(id, user),
      entity: 'report', entityId: id,
      /* A FINALIDADE ESCRITA VEM PARA A LINHA. Ela ficava só no `export_log`,
         numa tabela que a leitura da auditoria não consulta — e a auditoria
         devolvia a exportação sem o para quê, que é a única pergunta que
         alguém faz seis meses depois. */
      purpose: finalidade.trim(),
      detail: { formato, tipo: doc.tipo },
    });
    /*
     * Word, e não PDF, por uso e não por tecnologia: quem assina precisa poder
     * mexer. A técnica escreve a avaliação, a coordenação acrescenta uma linha
     * antes da audiência, alguém corrige um nome. Um PDF fechado empurraria a
     * equipe a refazer tudo no Word da máquina dela, e aí o que vai ao Juízo
     * deixa de ter relação com o que está no sistema. A conversão para PDF é
     * da pessoa, na hora de enviar, quando o texto já está fechado.
     */
    if (formato === 'documento' || formato === 'docx') {
      const tipo = TIPOS_RELATORIO.find((t) => t.cod === doc.tipo);
      const arquivo = await this.documento.gerar({
        titulo: `Relatório ${tipo?.label ?? doc.tipo}`,
        tipoLabel: tipo?.label ?? doc.tipo,
        situacao: doc.situacao,
        finalidade: doc.finalidade,
        periodoDe: doc.periodo.de, periodoAte: doc.periodo.ate,
        unidade: doc.unidade ?? null,
        acolhido: doc.acolhido ?? null,
        secoes: (doc.corpo?.secoes ?? []).map((x: any) => ({
          titulo: x.titulo, texto: x.texto ?? '', fonte: x.fonte, aPreencher: x.aPreencher,
          registros: x.registros === true,
        })),
        geradoPor: user.fullName,
        cargo: CARGO_LABEL[user.role] ?? user.role,
        aprovadoPor: doc.aprovadoPor ?? null,
      });
      return {
        id, tipo: doc.tipo, formato: 'docx',
        nomeArquivo: this.documento.nomeDoArquivo(
          tipo?.label ?? doc.tipo, doc.periodo.de, doc.periodo.ate),
        conteudoBase64: arquivo.toString('base64'),
        aviso: doc.situacao === 'aprovado'
          ? 'Documento gerado em Word, com timbre. Exportação registrada com o seu nome, '
            + 'a finalidade e o horário. Converta para PDF na hora de enviar.'
          : 'Documento gerado em Word, marcado como RASCUNHO na primeira página. '
            + 'Ele só deixa de ser rascunho depois da aprovação de outra pessoa.',
      };
    }

    return {
      id, tipo: doc.tipo, formato, corpo,
      aviso: 'Exportação registrada com o seu nome, a finalidade e o horário.',
    };
  }

  /**
   * Registrar a ENTREGA a um órgão externo (§14.6).
   *
   * Isto não envia nada. É o registro de que uma pessoa entregou, quando, a
   * quem e por qual meio — o equivalente ao protocolo que já existe no papel.
   */
  async registrarEntrega(user: AuthenticatedUser, id: string, entrega: {
    destinatario: string; meio: string; entregueEm: string; protocolo?: string; observacao?: string;
  }) {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(user.role)) {
      throw new ForbiddenException('Somente equipe técnica e coordenação registram entregas.');
    }
    if (!entrega?.destinatario?.trim() || !entrega?.meio?.trim() || !entrega?.entregueEm) {
      throw new BadRequestException('Informe destinatário, meio e data da entrega.');
    }
    const r = await this.db.asUser(user.id, async (c) => {
      const { rows: [row] } = await c.query(
        `INSERT INTO report_delivery (report_id, destinatario, meio, entregue_em, protocolo,
                                      registrado_por, observacao)
         VALUES ($1,$2,$3,$4,$5, app_current_user(), $6) RETURNING id`,
        [id, entrega.destinatario.trim(), entrega.meio.trim(), entrega.entregueEm,
         entrega.protocolo ?? null, entrega.observacao ?? null]);
      return row;
    }).catch((e: any) => {
      if (String(e?.code) === '23514' || String(e?.message).includes('row-level security')) {
        throw new ConflictException('Só se registra entrega de relatório aprovado.');
      }
      throw e;
    });
    if (!r) throw new ConflictException('Só se registra entrega de relatório aprovado.');

    await this.audit.log({
      action: 'report.delivery_registered', actorId: user.id, institutionId: user.institutionId,
      houseId: await this.casaDoRelatorio(id, user), entity: 'report', entityId: id, detail: { meio: entrega.meio },
    });
    return { id: r.id, registrado: true };
  }

  async entregas(user: AuthenticatedUser, id: string) {
    return this.db.asUser(user.id, async (c) => {
      const { rows } = await c.query(
        `SELECT d.destinatario, d.meio, d.entregue_em, d.protocolo, d.observacao,
                app_user_display_name(d.registrado_por) AS registrou, d.registrado_em
           FROM report_delivery d
          WHERE d.report_id = $1 ORDER BY d.entregue_em DESC`, [id]);
      return rows.map((r) => ({
        destinatario: r.destinatario, meio: r.meio, entregueEm: r.entregue_em,
        protocolo: r.protocolo, observacao: r.observacao,
        registrouPor: r.registrou, registradoEm: r.registrado_em,
      }));
    });
  }
}
