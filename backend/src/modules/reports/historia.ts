import { BadRequestException } from '@nestjs/common';
import { PoolClient } from 'pg';
import { cargoNoDocumento } from '../../kernel/documentos/folha';
import {
  ROTULO_DA_CATEGORIA_DO_DOCUMENTO, ROTULO_DA_SITUACAO, ROTULO_DO_ATENDIMENTO_DE_SAUDE,
  ROTULO_DO_ENCONTRO, ROTULO_DO_MARCO, ROTULO_DO_ORGAO, ROTULO_DO_TIPO_DA_HISTORIA,
  ROTULO_DO_VINCULO_EDUCACIONAL, rotuloDoCodigo, rotuloDoLocalDoEncontro, TIPOS_DA_HISTORIA,
} from './rotulos-dos-registros';
import { ROTULO_DA_CATEGORIA } from './periodo.service';
import { ROTULO_DA_VIVENCIA } from './saida-folha';

/**
 * A HISTÓRIA DA CRIANÇA EM ORDEM DE DATA (fase 369).
 *
 * Cada registro da criança vira um item com o dia, a hora quando há, o tipo, quem registrou
 * e o conteúdo INTEIRO, e os itens saem do mais antigo ao mais recente. Tudo é lido com a
 * identidade de quem gera (o `client` vem do `asUser`): o que a política não deixa ler não
 * entra.
 *
 * Três coisas não saem inteiras, porque o relatório fica guardado e outros cargos o leem:
 * o registro de saúde sigiloso (o Gestor Geral não lê o sigilo, fase 287), o relato da
 * ocorrência restrita e o que nunca foi escrito para circular. Saem o dia e o tipo, e o aviso
 * de onde está o conteúdo.
 *
 * Nenhuma leitura tem LIMIT que corte calado (fase 368): o teto segura só o absurdo.
 */
export interface RegistroDaHistoria {
  /** `fonte:id`, e `:fim` no fechamento de um período: é por ela que quem gera tira um item. */
  chave: string;
  tipo: string;
  /** AAAA-MM-DD, na data da instituição. */
  dia: string;
  /** HH:MM, ou nulo quando o registro só tem o dia. */
  hora: string | null;
  /** Segundos desde 1970: a ordem. O registro só com o dia vai ao meio-dia. */
  ordem: number;
  titulo: string;
  texto: string;
  por: string | null;
}

const TETO = 20000;

const instante = (col: string) =>
  `to_char(${col} AT TIME ZONE app_fuso(), 'YYYY-MM-DD') AS dia,
   to_char(${col} AT TIME ZONE app_fuso(), 'HH24:MI') AS hora,
   extract(epoch FROM ${col})::float8 AS ordem`;
const soDia = (col: string) =>
  `${col}::text AS dia, NULL::text AS hora,
   extract(epoch FROM ((${col} + time '12:00') AT TIME ZONE app_fuso()))::float8 AS ordem`;
const quem = (col: string, em: string) =>
  `app_user_display_name(${col}) AS por_nome, app_user_cargo_em(${col}, ${em}) AS por_cargo`;

const dataBr = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
const frase = (...partes: (string | null | undefined | false)[]) =>
  partes.filter((p): p is string => !!p && !!String(p).trim()).map((p) => String(p).trim()).join(' ');
const campo = (rotulo: string, valor: unknown) =>
  valor !== null && valor !== undefined && String(valor).trim() ? `${rotulo}: ${String(valor).trim()}` : null;
const ponto = (t: string | null | undefined) => {
  const s = String(t ?? '').trim();
  return !s ? '' : /[.!?:]$/.test(s) ? s : `${s}.`;
};

/**
 * Os registros da criança no período, só dos tipos pedidos, do mais antigo ao mais recente.
 * `ini` e `fim` são os instantes do começo do primeiro dia e do começo do dia seguinte ao
 * último; `de` e `ate`, as datas.
 */
export async function registrosDaHistoria(c: PoolClient, args: {
  pessoa: string; ini: string; fim: string; de: string; ate: string; tipos: readonly string[];
}): Promise<RegistroDaHistoria[]> {
  const { pessoa, ini, fim, de, ate } = args;
  const quer = (t: string) => args.tipos.includes(t);
  const lista: RegistroDaHistoria[] = [];
  const por = (r: any) => (r.por_nome
    ? `${r.por_nome}${r.por_cargo ? `, ${cargoNoDocumento(r.por_cargo)}` : ''}` : null);
  const pus = (tipo: string, chave: string, r: any, titulo: string, texto: string, quemRegistrou = por(r)) => {
    lista.push({ chave, tipo, dia: r.dia, hora: r.hora ?? null, ordem: Number(r.ordem),
                 titulo, texto: texto.trim(), por: quemRegistrou });
  };
  /* O teto segura só o absurdo, e nunca corta calado: um tipo que passa dele recusa o papel,
     com a frase do que fazer, em vez de sair com registros a menos (revisão do banco, fase 370). */
  const ler = async (sql: string, params: unknown[]) => {
    const { rows } = await c.query(sql, params);
    if (rows.length > TETO) {
      throw new BadRequestException(
        'Um dos tipos tem mais registros no período do que cabe num documento. Escolha um período menor.');
    }
    return rows;
  };
  const PI = [pessoa, ini, fim];
  const PD = [pessoa, de, ate];

  // ---------- A chegada e as casas ----------
  if (quer('casa')) {
    for (const r of await ler(
      `SELECT person_id AS id, ${soDia('admitted_on')}, ${quem('created_by', 'created_at')},
              app_house_label(admission_record.house_id) AS casa,
              brought_by, origin_city, previous_shelter,
              siblings_note, family_reference, arrival_note
         FROM admission_record
        WHERE person_id = $1 AND admitted_on BETWEEN $2::date AND $3::date`, PD)) {
      pus('casa', `acolhimento:${r.id}:${r.dia}`, r, `Acolhimento${r.casa ? `, unidade ${r.casa}` : ''}`,
        [campo('Quem trouxe', r.brought_by), campo('Município de origem', r.origin_city),
         campo('Serviço anterior', r.previous_shelter), campo('Sobre irmãos', r.siblings_note),
         campo('Referência familiar', r.family_reference), campo('Na chegada', r.arrival_note)]
          .filter(Boolean).map(ponto).join('\n'));
    }
    for (const r of await ler(
      /* A primeira casa do acolhimento já está no acolhimento, pelo dia do ingresso: a estadia
         começa no dia em que a ficha entrou no sistema, e o papel diria que ela chegou hoje. */
      `SELECT s.id, ${instante('s.started_at')}, ${quem('s.created_by', 's.started_at')},
              app_house_label(s.house_id) AS casa
         FROM house_stay s
        WHERE s.person_id = $1 AND s.started_at >= $2 AND s.started_at < $3
          AND NOT (EXISTS (SELECT 1 FROM admission_record a WHERE a.episode_id = s.episode_id)
                   AND s.started_at = (SELECT min(x.started_at) FROM house_stay x WHERE x.episode_id = s.episode_id))
        LIMIT ${TETO + 1}`, PI)) {
      pus('casa', `casa:${r.id}`, r, `Entrou na unidade ${r.casa ?? ''}`.trim(), '');
    }
    for (const r of await ler(
      `SELECT s.id, ${instante('s.ended_at')}, s.end_reason,
              app_house_label(s.house_id) AS casa
         FROM house_stay s WHERE s.person_id = $1 AND s.ended_at >= $2 AND s.ended_at < $3
        LIMIT ${TETO + 1}`, PI)) {
      pus('casa', `casa:${r.id}:fim`, r, `Saiu da unidade ${r.casa ?? ''}`.trim(), ponto(r.end_reason), null);
    }
  }

  // ---------- Saúde ----------
  if (quer('saude')) {
    /* A consulta e o relato da mesma ida ao médico são um registro só, como no perfil. */
    const relatos = await ler(
      `SELECT id, encounter_id, ${instante('happened_at')}, ${quem('accompanied_by', 'happened_at')},
              kind::text AS kind, confidential, specialty, place, service_professional, reason,
              state_departure, state_during, state_return, procedures, exams_requested,
              exams_results, prescription_note, guidance, restrictions, referrals, observations,
              companion_name, status
         FROM health_evolution_legivel
        WHERE person_id = $1 AND happened_at >= $2 AND happened_at < $3
        LIMIT ${TETO + 1}`, PI);
    const textoDoRelato = (e: any) => [
      campo('Motivo', e.reason), campo('Na saída', e.state_departure), campo('Durante', e.state_during),
      campo('Na volta', e.state_return), campo('Procedimentos', e.procedures),
      campo('Exames pedidos', e.exams_requested), campo('Resultados', e.exams_results),
      campo('Receita', e.prescription_note), campo('Orientações', e.guidance),
      campo('Restrições', e.restrictions), campo('Encaminhamentos', e.referrals),
      campo('Observações', e.observations), campo('Acompanhou', e.companion_name),
      /* O relato entra também antes da conferência da Enfermagem: é o que aconteceu, e o papel
         diz que ainda não foi conferido. */
      e.status !== 'assinada' ? 'Relato ainda sem a conferência da Enfermagem' : null,
    ].filter(Boolean).map(ponto).join('\n');
    const SIGILOSO = 'Registro sigiloso de saúde. O conteúdo fica no registro eletrônico, '
      + 'com a Enfermagem, a equipe técnica e a coordenação.';
    const usados = new Set<string>();
    for (const r of await ler(
      `SELECT id, ${instante('happened_at')}, ${quem('created_by', 'happened_at')},
              kind::text AS kind, confidential, specialty, place, professional, reason, outcome,
              status, return_on::text AS return_on
         FROM health_encounter_legivel
        WHERE person_id = $1 AND happened_at >= $2 AND happened_at < $3
        LIMIT ${TETO + 1}`, PI)) {
      const dele = relatos.filter((e) => e.encounter_id === r.id);
      dele.forEach((e) => usados.add(e.id));
      const sigiloso = r.confidential || dele.some((e) => e.confidential);
      const titulo = frase(rotuloDoCodigo(r.kind, ROTULO_DO_ATENDIMENTO_DE_SAUDE),
        !sigiloso && r.specialty ? `de ${r.specialty}` : null);
      pus('saude', `consulta:${r.id}`, r, titulo, sigiloso ? SIGILOSO : [
        campo('Onde', r.place), campo('Profissional', r.professional), campo('Motivo', r.reason),
        campo('Resultado', r.outcome),
        r.return_on ? `Retorno marcado para ${dataBr(r.return_on)}.` : null,
        ...dele.map((e) => textoDoRelato({ ...e, reason: e.reason === r.reason ? null : e.reason })),
      ].filter(Boolean).map((x) => ponto(x as string)).join('\n'));
    }
    for (const e of relatos.filter((x) => !usados.has(x.id))) {
      pus('saude', `relato:${e.id}`, e, frase('Relato de saúde',
        !e.confidential && e.kind ? `(${rotuloDoCodigo(e.kind, ROTULO_DO_ATENDIMENTO_DE_SAUDE).toLowerCase()})` : null),
        e.confidential ? SIGILOSO : textoDoRelato(e));
    }
    for (const r of await ler(
      `SELECT id, ${soDia('coalesce(started_on, (created_at AT TIME ZONE app_fuso())::date)')},
              ${quem('created_by', 'created_at')}, kind, description, severity, essential_alert
         FROM health_condition
        WHERE person_id = $1
          AND coalesce(started_on, (created_at AT TIME ZONE app_fuso())::date) BETWEEN $2::date AND $3::date
        LIMIT ${TETO + 1}`, PD)) {
      const nome = r.kind === 'alergia' ? 'Alergia' : r.kind === 'intolerancia' ? 'Intolerância' : 'Condição de saúde';
      pus('saude', `condicao:${r.id}`, r, `${nome} registrada: ${r.description}`, [
        campo('Gravidade', r.severity),
        r.essential_alert ? 'Alerta essencial, lido por quem assume o plantão.' : null,
      ].filter(Boolean).map((x) => ponto(x as string)).join('\n'));
    }
    for (const r of await ler(
      `SELECT id, ${instante('ended_at')}, ${quem('ended_by', 'ended_at')}, kind, description, end_reason
         FROM health_condition
        WHERE person_id = $1 AND ended_at >= $2 AND ended_at < $3 LIMIT ${TETO + 1}`, PI)) {
      pus('saude', `condicao:${r.id}:fim`, r, `Deixou de valer: ${r.description}`, ponto(r.end_reason));
    }
  }

  // ---------- Remédios ----------
  if (quer('remedios')) {
    for (const r of await ler(
      `SELECT id, ${soDia('coalesce(starts_on, prescribed_on, (created_at AT TIME ZONE app_fuso())::date)')},
              ${quem('created_by', 'created_at')}, medication, dose, route, purpose, instructions,
              prescriber, ends_on::text AS ends_on
         FROM prescription
        WHERE person_id = $1 AND status <> 'rascunho'
          AND coalesce(starts_on, prescribed_on, (created_at AT TIME ZONE app_fuso())::date)
              BETWEEN $2::date AND $3::date
        LIMIT ${TETO + 1}`, PD)) {
      pus('remedios', `remedio:${r.id}`, r, `Remédio iniciado: ${frase(r.medication, r.dose)}`, [
        campo('Para', r.purpose), campo('Via', r.route), campo('Como dar', r.instructions),
        campo('Prescrito por', r.prescriber),
        r.ends_on ? `Até ${dataBr(r.ends_on)}.` : null,
      ].filter(Boolean).map((x) => ponto(x as string)).join('\n'));
    }
    for (const r of await ler(
      `SELECT id, ${instante('suspended_at')}, ${quem('suspended_by', 'suspended_at')},
              medication, dose, suspended_reason
         FROM prescription
        WHERE person_id = $1 AND suspended_at >= $2 AND suspended_at < $3 LIMIT ${TETO + 1}`, PI)) {
      pus('remedios', `remedio:${r.id}:fim`, r, `Remédio suspenso: ${frase(r.medication, r.dose)}`,
        ponto(r.suspended_reason));
    }
  }

  // ---------- Internações ----------
  if (quer('internacao')) {
    for (const r of await ler(
      `SELECT id, ${instante('started_at')}, ${quem('opened_by', 'started_at')}, hospital, reason
         FROM hospitalization
        WHERE person_id = $1 AND started_at >= $2 AND started_at < $3 LIMIT ${TETO + 1}`, PI)) {
      pus('internacao', `internacao:${r.id}`, r, `Internação no ${r.hospital}`, ponto(r.reason));
    }
    for (const r of await ler(
      `SELECT n.id, ${soDia('n.on_date')}, ${quem('n.written_by', 'n.written_at')}, n.kind, n.body,
              h.hospital
         FROM hospitalization_note n
         -- rls-join-ok (hospitalization): a nota só se lê pela política da internação dela.
         JOIN hospitalization h ON h.id = n.hospitalization_id
        WHERE h.person_id = $1 AND n.on_date BETWEEN $2::date AND $3::date LIMIT ${TETO + 1}`, PD)) {
      const tipoDaNota: Record<string, string> = {
        relato: 'relato do dia', retorno_medico: 'retorno médico', exame: 'exame',
        atendimento: 'atendimento', medicacao: 'medicação',
        solicitacao_do_hospital: 'solicitação do hospital', alta_prevista: 'alta prevista',
      };
      pus('internacao', `internacao-nota:${r.id}`, r,
        `Diário da internação, ${tipoDaNota[r.kind] ?? rotuloDoCodigo(r.kind, {}).toLowerCase()}`, ponto(r.body));
    }
    for (const r of await ler(
      `SELECT id, ${instante('ended_at')}, ${quem('closed_by', 'ended_at')}, hospital, outcome, outcome_note
         FROM hospitalization
        WHERE person_id = $1 AND ended_at >= $2 AND ended_at < $3 LIMIT ${TETO + 1}`, PI)) {
      const desfecho: Record<string, string> = {
        alta: 'Alta do hospital', transferencia_hospitalar: 'Transferência para outro hospital', obito: 'Óbito',
      };
      pus('internacao', `internacao:${r.id}:fim`, r,
        `${desfecho[r.outcome] ?? 'Fim da internação'} (${r.hospital})`, ponto(r.outcome_note));
    }
  }

  // ---------- Ocorrências ----------
  if (quer('ocorrencias')) {
    for (const r of await ler(
      `SELECT i.id, ${instante('i.happened_at')}, ${quem('i.opened_by', 'i.opened_at')},
              i.category, i.access_level, i.status, i.objective_fact, i.immediate_measures,
              i.pendencies
         FROM incident i
        WHERE i.happened_at >= $2 AND i.happened_at < $3
          AND EXISTS (SELECT 1 FROM incident_person ip WHERE ip.incident_id = i.id AND ip.person_id = $1)
        LIMIT ${TETO + 1}`, PI)) {
      const cat = ROTULO_DA_CATEGORIA[r.category] ?? rotuloDoCodigo(r.category, {});
      const situacao = `Situação: ${ROTULO_DA_SITUACAO[r.status] ?? rotuloDoCodigo(r.status, {}).toLowerCase()}.`;
      pus('ocorrencias', `ocorrencia:${r.id}`, r, `Ocorrência: ${cat}`, r.access_level === 'restrito'
        ? `Relato sob acesso restrito; consulte a ocorrência. ${situacao}`
        /* Sem quem estava e quem foi avisado: o papel acompanha a criança e leva os nomes das
           outras crianças da casa a quem não as cuida (revisão do banco, fase 370). Ficam na
           ocorrência. */
        : [ponto(r.objective_fact),
           campo('O que foi feito na hora', r.immediate_measures),
           campo('O que ficou pendente', r.pendencies), situacao]
            .filter(Boolean).map((x) => ponto(x as string)).join('\n'));
    }
  }

  // ---------- Atendimentos da equipe técnica ----------
  if (quer('atendimentos')) {
    for (const r of await ler(
      `SELECT id, ${soDia('happened_on')}, happened_time::text AS hora_t,
              ${quem('created_by', 'created_at')},
              app_rotulo_da_area_do_atendimento(area, area_other) AS area,
              setting, place, professional, form, summary
         FROM technical_session
        WHERE person_id = $1 AND happened_on BETWEEN $2::date AND $3::date LIMIT ${TETO + 1}`, PD)) {
      const hora = r.hora_t ? String(r.hora_t).slice(0, 5) : null;
      const ordem = hora ? Number(r.ordem) + (Number(hora.slice(0, 2)) - 12) * 3600 + Number(hora.slice(3, 5)) * 60
        : Number(r.ordem);
      pus('atendimentos', `atendimento:${r.id}`, { ...r, hora, ordem }, `Atendimento técnico: ${r.area}`, [
        `${r.setting === 'externo' ? 'Fora da casa' : 'Na casa'}${r.place ? `, ${r.place}` : ''}.`,
        r.form && r.form !== 'individual' ? (r.form === 'familiar' ? 'Com a família.' : 'Em grupo.') : null,
        campo('Atendeu', r.professional),
        campo('O que foi trabalhado', r.summary),
      ].filter(Boolean).map((x) => ponto(x as string)).join('\n'));
    }
  }

  // ---------- Acompanhamentos aprovados ----------
  if (quer('acompanhamentos')) {
    for (const r of await ler(
      `SELECT id, ${soDia('period_end')}, ${quem('coalesce(written_by, created_by)', 'created_at')},
              period_start::text AS de, period_end::text AS ate,
              axis_health, axis_school, axis_coexistence, axis_family,
              app_user_display_name(approved_by) AS aprovou
         FROM followup
        WHERE person_id = $1 AND status = 'aprovado' AND period_end BETWEEN $2::date AND $3::date
        LIMIT ${TETO + 1}`, PD)) {
      pus('acompanhamentos', `acompanhamento:${r.id}`, r,
        `Acompanhamento de ${dataBr(r.de)} a ${dataBr(r.ate)}`, [
          campo('Saúde, alimentação e medicamentos', r.axis_health),
          campo('Escola, cursos e atividades', r.axis_school),
          campo('Convivência e desenvolvimento', r.axis_coexistence),
          campo('Família e vínculos', r.axis_family),
          r.aprovou ? `Aprovado por ${r.aprovou}.` : null,
        ].filter(Boolean).map((x) => ponto(x as string)).join('\n'));
    }
  }

  // ---------- Família ----------
  if (quer('familia')) {
    for (const r of await ler(
      `SELECT id, ${soDia('ocorreu_em')}, ${quem('written_by', 'written_at')},
              tipo, local, orgao, quem, relato
         FROM encontro_ou_visita
        WHERE person_id = $1 AND ocorreu_em BETWEEN $2::date AND $3::date LIMIT ${TETO + 1}`, PD)) {
      pus('familia', `encontro:${r.id}`, r, frase(rotuloDoCodigo(r.tipo, ROTULO_DO_ENCONTRO),
        r.orgao ? `(${r.orgao})` : null), [
        ponto(rotuloDoLocalDoEncontro(r.tipo, r.local)), campo('Com', r.quem), ponto(r.relato),
      ].filter(Boolean).map((x) => ponto(x as string)).join('\n'));
    }
    for (const r of await ler(
      `SELECT f.id, ${instante('f.started_at')}, ${quem('f.opened_by', 'f.started_at')},
              f.purpose, f.return_note, f.brought_back,
              to_char(f.returned_at AT TIME ZONE app_fuso(), 'YYYY-MM-DD') AS voltou, pc.name AS com_quem
         FROM family_stay f
         -- rls-join-ok (person_contact): o contato é da mesma criança, pela mesma política de pessoa.
         LEFT JOIN person_contact pc ON pc.id = f.contact_id
        WHERE f.person_id = $1 AND f.started_at >= $2 AND f.started_at < $3 LIMIT ${TETO + 1}`, PI)) {
      pus('familia', `convivencia:${r.id}`, r,
        `Convivência com a família${r.com_quem ? `, com ${r.com_quem}` : ''}`, [
          r.voltou ? `Voltou em ${dataBr(r.voltou)}.` : 'Ainda com a família nesta data.',
          campo('Para', r.purpose), campo('Na volta', r.return_note), campo('Trouxe', r.brought_back),
        ].filter(Boolean).map((x) => ponto(x as string)).join('\n'));
    }
    for (const r of await ler(
      `SELECT v.id, ${instante('v.started_at')}, ${quem('v.started_by', 'v.started_at')},
              to_char(v.ended_at AT TIME ZONE app_fuso(), 'HH24:MI') AS saiu,
              v.start_note, v.end_note, pc.name AS visitante
         FROM visit v
         -- rls-join-ok (person_contact): o visitante é contato da mesma criança.
         LEFT JOIN person_contact pc ON pc.id = v.contact_id
        WHERE v.person_id = $1 AND v.started_at >= $2 AND v.started_at < $3 LIMIT ${TETO + 1}`, PI)) {
      pus('familia', `visita:${r.id}`, r, `Visita recebida na casa${r.visitante ? `: ${r.visitante}` : ''}`, [
        r.saiu ? `Até as ${r.saiu}.` : null, campo('Na entrada', r.start_note), campo('Na saída', r.end_note),
      ].filter(Boolean).map((x) => ponto(x as string)).join('\n'));
    }
  }

  // ---------- Escola ----------
  if (quer('escola')) {
    for (const r of await ler(
      `SELECT id, ${soDia('starts_on')}, ${quem('created_by', 'created_at')}, kind, kind_other,
              institution, course, grade, shift
         FROM education_link
        WHERE person_id = $1 AND starts_on BETWEEN $2::date AND $3::date LIMIT ${TETO + 1}`, PD)) {
      const tipo = r.kind === 'outro' && r.kind_other ? r.kind_other : rotuloDoCodigo(r.kind, ROTULO_DO_VINCULO_EDUCACIONAL);
      pus('escola', `vinculo:${r.id}`, r, `Começou: ${tipo}${r.institution ? ` em ${r.institution}` : ''}`, [
        campo('Curso', r.course), campo('Série ou etapa', r.grade), campo('Turno', r.shift),
      ].filter(Boolean).map((x) => ponto(x as string)).join('\n'));
    }
    for (const r of await ler(
      `SELECT id, ${soDia('ended_on')}, ${quem('updated_by', 'updated_at')}, kind, kind_other,
              institution, end_reason
         FROM education_link
        WHERE person_id = $1 AND ended_on BETWEEN $2::date AND $3::date LIMIT ${TETO + 1}`, PD)) {
      const tipo = r.kind === 'outro' && r.kind_other ? r.kind_other : rotuloDoCodigo(r.kind, ROTULO_DO_VINCULO_EDUCACIONAL);
      pus('escola', `vinculo:${r.id}:fim`, r, `Terminou: ${tipo}${r.institution ? ` em ${r.institution}` : ''}`,
        ponto(r.end_reason));
    }
    for (const r of await ler(
      `SELECT id, ${soDia('on_date')}, ${quem('created_by', 'created_at')}, narrative
         FROM education_evolution
        WHERE person_id = $1 AND on_date BETWEEN $2::date AND $3::date LIMIT ${TETO + 1}`, PD)) {
      pus('escola', `escola:${r.id}`, r, 'Evolução escolar', ponto(r.narrative));
    }
  }

  // ---------- Conquistas e vivências ----------
  if (quer('conquistas')) {
    for (const r of await ler(
      `SELECT id, ${soDia('happened_on')}, ${quem('registered_by', 'registered_at')},
              kind, kind_other, description, institution
         FROM life_milestone
        WHERE person_id = $1 AND happened_on BETWEEN $2::date AND $3::date LIMIT ${TETO + 1}`, PD)) {
      pus('conquistas', `conquista:${r.id}`, r, `Conquista: ${r.kind === 'outro' && r.kind_other
        ? r.kind_other : rotuloDoCodigo(r.kind, ROTULO_DO_MARCO)}`,
        [ponto(r.description), campo('Onde', r.institution)].filter(Boolean).map((x) => ponto(x as string)).join('\n'));
    }
    for (const r of await ler(
      `SELECT id, ${soDia('happened_on')}, ${quem('created_by', 'created_at')}, event_type, description
         FROM memory_record
        WHERE person_id = $1 AND happened_on BETWEEN $2::date AND $3::date LIMIT ${TETO + 1}`, PD)) {
      pus('conquistas', `vivencia:${r.id}`, r,
        `Vivência${r.event_type ? `: ${rotuloDoCodigo(r.event_type, ROTULO_DA_VIVENCIA)}` : ''}`, ponto(r.description));
    }
  }

  // ---------- Documentos e ofícios ----------
  if (quer('documentos')) {
    for (const r of await ler(
      `SELECT id, ${instante('created_at')}, ${quem('created_by', 'created_at')},
              category::text AS category, title, issued_on::text AS issued_on
         FROM document
        WHERE person_id = $1 AND created_at >= $2 AND created_at < $3 AND mirror_of IS NULL
        LIMIT ${TETO + 1}`, PI)) {
      pus('documentos', `documento:${r.id}`, r, `Documento juntado ao dossiê: ${r.title}`, [
        r.category ? `Documento ${ROTULO_DA_CATEGORIA_DO_DOCUMENTO[r.category] ?? rotuloDoCodigo(r.category, {}).toLowerCase()}.` : null,
        r.issued_on ? `Emitido em ${dataBr(r.issued_on)}.` : null,
      ].filter(Boolean).join('\n'));
    }
    for (const r of await ler(
      `SELECT id, ${instante('coalesce(occurred_at, created_at)')}, ${quem('created_by', 'created_at')},
              organ, recipient_role, summary, status,
              to_char(delivered_at AT TIME ZONE app_fuso(), 'YYYY-MM-DD') AS entregue
         FROM external_communication
        WHERE person_id = $1 AND coalesce(occurred_at, created_at) >= $2
          AND coalesce(occurred_at, created_at) < $3 LIMIT ${TETO + 1}`, PI)) {
      pus('documentos', `oficio:${r.id}`, r,
        `Comunicação a ${rotuloDoCodigo(r.organ, ROTULO_DO_ORGAO)}${r.recipient_role ? `, ${r.recipient_role}` : ''}`, [
          ponto(r.summary), r.entregue ? `Entregue em ${dataBr(r.entregue)}.` : 'Ainda não entregue nesta data.',
        ].filter(Boolean).join('\n'));
    }
  }

  return lista.sort((a, b) => a.ordem - b.ordem || a.chave.localeCompare(b.chave));
}

/**
 * As passagens da criança por casas que quem gera não alcança, no período. Os registros feitos
 * lá (a ocorrência, a internação, a visita) se leem pela casa da linha, e não entram: o papel
 * diz isso, em vez de parecer completo (revisão do banco, fase 370).
 */
export async function casasForaDoAlcance(c: PoolClient, args: { pessoa: string; ini: string; fim: string })
  : Promise<{ casa: string; de: string; ate: string }[]> {
  const { rows } = await c.query(
    `SELECT coalesce(app_house_label(s.house_id), 'de outra unidade') AS casa,
            to_char(greatest(s.started_at, $2::timestamptz) AT TIME ZONE app_fuso(), 'YYYY-MM-DD') AS de,
            to_char((least(coalesce(s.ended_at, $3::timestamptz), $3::timestamptz) - interval '1 second')
                    AT TIME ZONE app_fuso(), 'YYYY-MM-DD') AS ate
       FROM house_stay s
      WHERE s.person_id = $1 AND s.started_at < $3 AND (s.ended_at IS NULL OR s.ended_at > $2)
        AND NOT (s.house_id = ANY (ARRAY(SELECT app_casas_no_alcance())))
      ORDER BY s.started_at`, [args.pessoa, args.ini, args.fim]);
  return rows;
}

/** O cabeçalho de um registro no papel: o dia, a hora, o que é e quem registrou. */
export function cabecaDoRegistro(r: RegistroDaHistoria): string {
  return `${dataBr(r.dia)}${r.hora ? `, ${r.hora}` : ''} · ${r.titulo}${r.por ? ` · registrou ${r.por}` : ''}`;
}

/**
 * As seções do papel: o que entra, e um ano por seção, cada registro com o cabeçalho e o
 * conteúdo inteiro. O que quem gera tirou é dito com a quantidade, nunca com o conteúdo.
 */
export function secoesDaHistoria(registros: RegistroDaHistoria[], tipos: readonly string[],
                                 retirados: number, foraDoAlcance: { casa: string; de: string; ate: string }[] = [],
): { titulo: string; texto: string; fonte: string; registros?: boolean }[] {
  const entram = TIPOS_DA_HISTORIA.filter((t) => tipos.includes(t.cod)).map((t) => t.label);
  const fora = TIPOS_DA_HISTORIA.filter((t) => !tipos.includes(t.cod)).map((t) => t.label);
  const secoes: { titulo: string; texto: string; fonte: string; registros?: boolean }[] = [{
    titulo: 'O que entra neste relatório',
    fonte: 'escolha de quem gerou o relatório',
    texto: [
      `Os registros da criança no período, do mais antigo ao mais recente, cada um com quem registrou: ${entram.join('; ')}.`,
      fora.length ? `Ficaram de fora, por escolha de quem gerou: ${fora.join('; ')}.` : null,
      retirados > 0
        ? `${retirados === 1 ? 'Um registro foi retirado' : `${retirados} registros foram retirados`} um a um por quem gerou o relatório.`
        : null,
      ...foraDoAlcance.map((f) => `Podem faltar registros feitos na unidade ${f.casa}, de ${dataBr(f.de)} a ${dataBr(f.ate)}, `
        + 'que ficam com a equipe daquela unidade.'),
      'O registro de saúde sigiloso e o relato de ocorrência restrita saem só com o dia e o tipo.',
    ].filter(Boolean).join('\n'),
  }];
  if (!registros.length) {
    secoes.push({
      titulo: 'Registros do período', fonte: 'registros da equipe',
      texto: 'Não há registros destes tipos no período. Confira as datas antes de concluir que nada aconteceu.',
    });
    return secoes;
  }
  const anos = new Map<string, RegistroDaHistoria[]>();
  for (const r of registros) {
    const ano = r.dia.slice(0, 4);
    if (!anos.has(ano)) anos.set(ano, []);
    anos.get(ano)!.push(r);
  }
  for (const [ano, doAno] of anos) {
    const blocos = doAno.map((r) => [cabecaDoRegistro(r), r.texto].filter(Boolean).join('\n'));
    secoes.push({
      titulo: ano,
      fonte: `registros da equipe em ${ano}, em ordem de data (${doAno.length === 1 ? 'um registro' : `${doAno.length} registros`})`,
      texto: blocos.join('\n\n'),
      registros: true,
    });
  }
  return secoes;
}

export { ROTULO_DO_TIPO_DA_HISTORIA };
