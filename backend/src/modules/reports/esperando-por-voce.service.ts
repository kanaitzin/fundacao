import { Inject, Injectable } from '@nestjs/common';
import { DatabaseService } from '../../kernel/database/database.service';
import { AuthenticatedUser } from '../../kernel/contracts';
import { ItemQueEspera, O_QUE_ESPERA_CADA_CARGO, TipoQueEspera } from './esperando-por-voce.regra';
import { quantos } from '../../kernel/common/quantos';
import { TIPOS_RELATORIO } from './reports.service';
import { ROTULO_DO_ORGAO } from './rotulos-dos-registros';

/**
 * ESPERANDO POR VOCÊ (fase 385, escolhido pelo dono em 15/12): a aba dos Avisos
 * com o que ainda espera a decisão de quem está olhando.
 *
 * Uma rota só, e não uma por tela, porque o pedido para escrever na ATA de outro
 * turno só se lê ATA por ATA: sem ela, a coordenação teria de abrir cada folha
 * para saber se alguém pediu.
 *
 * Toda consulta roda com a identidade de quem pergunta, e cada tipo pergunta a
 * MESMA regra de quem decide que a tela dele usa (no banco, quando ela mora lá).
 * O item da própria pessoa não entra: ninguém decide o próprio pedido nem aprova
 * o próprio texto. E nada do conteúdo vai na linha: nem o motivo do pedido, nem o
 * texto do acompanhamento ou da comunicação; o detalhe se lê na tela de cada um.
 *
 * As tabelas são de outros módulos e se perguntam por `to_regclass`, como o
 * painel: tirar um módulo tira aquele tipo da aba, não derruba a aba.
 */

const TETO = 200;

const ROTULO_DO_RELATORIO: Record<string, string> =
  Object.fromEntries(TIPOS_RELATORIO.map((t) => [t.cod, t.label]));

const PERIODO = (de: string | null, ate: string | null): string =>
  de && ate ? (de === ate ? `, ${de}` : `, de ${de} a ${ate}`) : '';

const CONSULTAS: Record<TipoQueEspera, { tabela: string; sql: string }> = {
  substituicao: {
    tabela: 'substitution_request',
    sql: `SELECT s.id, a.title AS sobre, app_user_display_name(s.requested_by) AS quem,
                 s.requested_at AS em, app_house_label(s.house_id) AS casa
            FROM substitution_request s
            JOIN activity a ON a.id = s.activity_id
           WHERE s.status = 'solicitada' AND s.requested_by <> app_current_user()
             AND app_decide_substituicao(s.activity_id)
             AND s.house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))`,
  },
  escrever_na_ata: {
    tabela: 'ata_write_request',
    sql: `SELECT w.id,
                 'ATA ' || (CASE a.period WHEN 'diurno' THEN 'diurna' ELSE 'noturna' END)
                   || ' de ' || to_char(a.on_date, 'DD/MM') AS sobre,
                 app_user_display_name(w.requested_by) AS quem,
                 w.requested_at AS em, app_house_label(w.house_id) AS casa
            FROM ata_write_request w
            -- rls-join-ok (ata): o pedido é de uma ATA da mesma casa, e todos da casa leem a ATA (1540).
            JOIN ata a ON a.id = w.ata_id
           WHERE w.granted IS NULL AND w.requested_by <> app_current_user()
             AND app_decide_escrita_na_ata(a.period)
             AND w.house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))`,
  },
  ler_a_linha_restrita: {
    tabela: 'ata_read_request',
    sql: `SELECT r.id,
                 'ATA ' || (CASE a.period WHEN 'diurno' THEN 'diurna' ELSE 'noturna' END)
                   || ' de ' || to_char(a.on_date, 'DD/MM') AS sobre,
                 app_user_display_name(r.requested_by) AS quem,
                 r.requested_at AS em, app_house_label(r.house_id) AS casa
            FROM ata_read_request r
            -- rls-join-ok (ata): o pedido é de uma ATA da mesma casa, e todos da casa leem a ATA (1540).
            JOIN ata a ON a.id = r.ata_id
           WHERE r.granted IS NULL AND r.revoked_at IS NULL AND r.requested_by <> app_current_user()
             AND app_decide_leitura_da_ata()
             AND r.house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))`,
  },
  acompanhamento: {
    tabela: 'followup',
    sql: `SELECT f.id, f.kind,
                 app_person_display_name(f.person_id) AS crianca,
                 to_char(f.period_start, 'DD/MM') AS de, to_char(f.period_end, 'DD/MM') AS ate,
                 app_user_display_name(f.written_by) AS quem,
                 coalesce(f.submitted_at, f.created_at) AS em, app_house_label(f.house_id) AS casa
            FROM followup f
           WHERE f.status = 'em_aprovacao' AND f.written_by IS DISTINCT FROM app_current_user()
             AND app_current_role() IN ('coordenador','gestor_geral')
             AND f.house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))`,
  },
  relatorio: {
    tabela: 'report_document',
    sql: `SELECT d.id, d.kind,
                 CASE WHEN d.person_id IS NULL THEN NULL ELSE app_person_display_name(d.person_id) END AS crianca,
                 to_char(d.period_start, 'DD/MM') AS de, to_char(d.period_end, 'DD/MM') AS ate,
                 app_user_display_name(d.created_by) AS quem,
                 d.created_at AS em,
                 CASE WHEN d.house_id IS NULL THEN NULL ELSE app_house_label(d.house_id) END AS casa
            FROM report_document d
           WHERE d.status = 'em_aprovacao' AND d.created_by <> app_current_user()
             AND app_current_role() IN ('coordenador','gestor_geral')
             AND (d.house_id IS NULL OR d.house_id = ANY (ARRAY(SELECT app_casas_no_alcance())))`,
  },
  comunicacao_externa: {
    tabela: 'external_communication',
    sql: `SELECT e.id, e.organ AS sobre, app_user_display_name(e.created_by) AS quem,
                 e.created_at AS em, app_house_label(e.house_id) AS casa
            FROM external_communication e
           WHERE e.status = 'em_revisao' AND e.created_by <> app_current_user()
             AND e.house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))`,
  },
  /* Um por criança, e não um por item (fase 402): a casa decide todos na mesma tela. */
  rotina_da_casa_de_antes: {
    tabela: 'routine_from_transfer',
    sql: `SELECT f.person_id AS id, app_person_display_name(f.person_id) AS crianca,
                 count(*)::int AS itens, app_user_display_name((array_agg(f.arrived_by))[1]) AS quem,
                 min(f.arrived_at) AS em, app_house_label(f.to_house_id) AS casa
            FROM routine_from_transfer f
           WHERE f.decision IS NULL
             AND app_current_role() IN ('coordenador','equipe_tecnica')
             AND f.to_house_id = ANY (ARRAY(SELECT app_casas_no_alcance()))
             AND EXISTS (SELECT 1 FROM house_stay s
                          WHERE s.person_id = f.person_id AND s.house_id = f.to_house_id AND s.status = 'ativa'
                            AND f.arrived_at >= s.started_at)
           GROUP BY f.person_id, f.to_house_id`,
  },
  palavra: {
    tabela: 'assistant_word',
    sql: `SELECT w.id, w.says AS sobre, app_user_display_name(w.author_id) AS quem,
                 w.created_at AS em,
                 CASE WHEN w.house_id IS NULL THEN NULL ELSE app_house_label(w.house_id) END AS casa
            FROM assistant_word w
           WHERE w.author_id <> app_current_user()
             AND NOT EXISTS (SELECT 1 FROM assistant_word_decision d WHERE d.word_id = w.id)
             AND app_decide_palavra(w.house_id)`,
  },
};

function sobreDe(tipo: TipoQueEspera, r: any): string {
  if (tipo === 'acompanhamento') {
    const k = r.kind === 'semanal' ? 'semanal' : r.kind === 'mensal' ? 'mensal' : String(r.kind ?? '');
    return `Acompanhamento ${k} de ${r.crianca ?? 'uma criança'}${PERIODO(r.de, r.ate)}`.replace(/\s+/g, ' ');
  }
  if (tipo === 'relatorio') {
    const k = ROTULO_DO_RELATORIO[r.kind] ?? 'Relatório';
    return `${k}${r.crianca ? ` de ${r.crianca}` : ' da casa'}${PERIODO(r.de, r.ate)}`;
  }
  if (tipo === 'rotina_da_casa_de_antes') {
    return `${r.crianca ?? 'Uma criança'}: ${quantos(Number(r.itens), 'item para decidir', 'itens para decidir')}`;
  }
  /* O órgão pelo nome, nunca pelo código do banco. */
  if (tipo === 'comunicacao_externa') return ROTULO_DO_ORGAO[r.sobre] ?? 'Outro órgão';
  return String(r.sobre ?? '');
}

@Injectable()
export class EsperandoPorVoceService {
  constructor(@Inject(DatabaseService) private readonly db: DatabaseService) {}

  /** O que espera a decisão de quem pergunta. Cargo sem a aba recebe a lista vazia. */
  async daPessoa(user: AuthenticatedUser): Promise<ItemQueEspera[]> {
    const tipos = O_QUE_ESPERA_CADA_CARGO[user.role] ?? [];
    if (!tipos.length) return [];
    return this.db.asUser(user.id, async (c) => {
      const itens: ItemQueEspera[] = [];
      for (const tipo of tipos) {
        const { tabela, sql } = CONSULTAS[tipo];
        const { rows: [ex] } = await c.query(`SELECT to_regclass($1) IS NOT NULL AS ha`, [tabela]);
        if (!ex?.ha) continue;
        const { rows } = await c.query(`${sql} ORDER BY em LIMIT ${TETO}`);
        for (const r of rows) {
          itens.push({
            tipo, id: r.id, sobre: sobreDe(tipo, r), quem: r.quem ?? null,
            em: new Date(r.em).toISOString(), casa: r.casa ?? null,
          });
        }
      }
      /* O que espera há mais tempo, primeiro. */
      return itens.sort((a, b) => a.em.localeCompare(b.em));
    });
  }
}
