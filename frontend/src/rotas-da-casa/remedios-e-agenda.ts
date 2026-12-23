/*
 * O SERVIDOR DE MENTIRA DE UMA CASA: os medicamentos e a agenda.
 *
 * Estas rotas moravam no `responder` do `mock-casa.ts` e vieram para cá na fase 384, só
 * mudando de lugar: cada bloco na mesma ordem, com as mesmas frases. O estado da casa é o
 * `aCasa` (`Casa`), que a fábrica monta; o que não for deste assunto devolve `SEGUE`, e o
 * `responder` pergunta ao arquivo seguinte, na ordem de sempre.
 */
import { acompanhaCrianca } from '../../../backend/src/modules/identity/quem-acompanha.regra';
import { ErroApi } from '../api';
import { periodoDaHora } from '../turno';
import type { Casa } from '../mock-casa';
import { SEGUE } from './segue';
import type { EscalaMock } from './tipos';

export function rotasRemediosEAgenda(aCasa: Casa, rota: string, seg: string[], q: URLSearchParams,
                   b: any, metodo: string): unknown {
  // ---- medicamentos
  /*
   * `GET /medications?houseId=&personId=` — a grade do dia (`mapDose` no
   * servidor).
   *
   * ESTA ROTA ESTAVA ESCRITA DUAS VEZES, e a de cima ganhava. A de baixo,
   * inalcançável, era a completa: a que devolvia `alergias` e `offline`. O
   * protótipo rodava sem o ⚠ da alergia ao lado da dose — a informação mais
   * cara da tela — e ninguém veria isso numa revisão de olho, porque as duas
   * respondiam e as duas pareciam certas. Agora é uma só.
   */
  if (rota === '/medications' || rota.startsWith('/medications?')) {
    const pid = q.get('personId');
    /* A criança internada sai da grade da casa — igual ao servidor. A dose
     * dela não é dada aqui, e uma grade cheia de pendência impossível é uma
     * grade que a equipe aprende a não olhar. */
    return aCasa.DOSES.filter((d) => (!pid || d.personId === pid) && !aCasa.estaInternado(d.personId))
      .map((d) => ({
        ...d,
        acolhido: { id: d.personId, nome: aCasa.kid(d.personId)?.nome ?? '—', temFoto: !!aCasa.kid(d.personId)?.foto },
        offline: false,
        // Ao lado de uma dose, "Dipirona" sozinha se lê como o que dar.
        alergias: aCasa.kid(d.personId) ? aCasa.alergiasDe(aCasa.kid(d.personId)!).map((a) => `Alergia a ${a}`).join(' · ') || null : null,
        ...aCasa.excecaoDaDose(d.medicamento),
        /* `mapDose` as devolve desde a 1390 — o `...d` já as traz, e isto só
           garante que a chave EXISTA mesmo na dose que não é "se necessário". */
        motivoQuandoNecessario: d.motivoQuandoNecessario ?? null,
        desfechoQuandoNecessario: d.desfechoQuandoNecessario ?? null,
      }))
      /* Na ordem da hora, e no empate pelo nome: igual ao servidor (`ORDER BY
         a.scheduled_at, pessoa`). Sem isto a grade lia 08:30, 08:50, 04:35 (fase 256). */
      .sort((a, b) => {
        /* A dose "se necessário" não tem hora e vai para o fim, como o NULL no Postgres. */
        const t = (h: string | null | undefined) => (h ? new Date(h).getTime() : Number.POSITIVE_INFINITY);
        return (t(a.horario) - t(b.horario) || 0) || a.acolhido.nome.localeCompare(b.acolhido.nome, 'pt-BR');
      });
  }

  // ---- agenda
  if (rota === '/activities/agenda/options') {
    return {
      tipos: [['atividade', 'Atividade'], ['saude', 'Saúde — consulta, exame, terapia'],
        ['tratamento', 'Tratamento continuado'], ['escola', 'Escola'],
        ['curso', 'Curso ou profissionalização'], ['visita', 'Visita ou convivência familiar'],
        ['documentacao', 'Documentação'], ['lazer', 'Lazer'], ['outro', 'Outro'],
      ].map(([cod, label]) => ({ cod, label })),
      recorrencias: [['unica', 'Uma vez'], ['diaria', 'Todos os dias'],
        ['semanal', 'Toda semana, nos dias escolhidos'], ['quinzenal', 'A cada 15 dias'],
        ['mensal', 'Todo mês, no mesmo dia'],
      ].map(([cod, label]) => ({ cod, label })),
      diasSemana: ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((label, n) => ({ n, label })),
      responsaveis: [
        { cod: 'plantao', label: 'Quem estiver no plantão do horário',
          ajuda: 'Para a rotina e o que qualquer educador de serviço faz.' },
        { cod: 'pessoa', label: 'Um educador com nome',
          ajuda: 'Para o que precisa de preparo — consulta, saída, audiência.' },
      ],
    };
  }
  if (rota === '/activities/agenda/staff') {
    /*
     * A ESCALA LANÇADA DAQUELE DIA (1380) — e não uma regra de dia da semana.
     *
     * Havia aqui "das 7h às 19h, de segunda a sexta", uma escala inventada pelo
     * servidor de mentira. No servidor de verdade a pergunta era feita à
     * `work_schedule`, que nenhuma casa nunca preencheu — então o mock mostrava
     * uma escala que o servidor nunca teria, e a demonstração escondia o defeito
     * em vez de mostrá-lo. É a regra 14 nos dois sentidos de uma vez.
     *
     * Agora os dois olham a escala POR DATA, e o protótipo passa a mostrar os
     * DOIS BURACOS que a `ESCALA` tem de propósito — a noite de depois de amanhã
     * e o dia do sábado seguinte. É justamente a coisa que o Marcelo pediu para
     * ver: o turno sem gente, antes de virar noite sem educador.
     */
    const hora = Number((q.get('hora') ?? '12:00').slice(0, 2));
    const data = String(q.get('data') ?? aCasa.HOJE);
    const doDia = aCasa.ESCALA.filter((e) => e.data === data && !e.revogadaEm);
    const haEscala = doDia.length > 0;
    /* A janela: o que a escala gravou, ou a do turno — diurno 08:00–20:00,
       noturno 20:01–07:59 (157). A mesma conta que a 1575 faz no banco. */
    const noHorario = (e: EscalaMock) => {
      if (e.inicio && e.fim) {
        const i = Number(e.inicio.slice(0, 2)); const f = Number(e.fim.slice(0, 2));
        return f > i ? hora >= i && hora < f : hora >= i || hora < f;
      }
      return periodoDaHora(String(q.get('hora') ?? '12:00').slice(0, 5)) === e.turno;
    };
    return {
      haEscala,
      /* A cozinha e a portaria não acompanham criança (1724), como no servidor. */
      equipe: aCasa.EQUIPE_CASA.filter((m) => acompanhaCrianca(m.cargo)).map((m) => ({
        id: m.id, nome: m.nome, cargo: m.cargo,
        naEscala: doDia.some((e) => e.userId === m.id && noHorario(e)),
      }))
        /* Quem está na escala do horário primeiro, como o servidor ordena. */
        .sort((a, b2) => Number(b2.naEscala) - Number(a.naEscala) || a.nome.localeCompare(b2.nome)),
    };
  }
  if (rota === '/activities/agenda/commitments') {
    return aCasa.COMPROMISSOS.map((c) => ({
      id: c.id, tipo: c.tipo, titulo: c.titulo, local: c.local,
      pessoa: c.personId ? aCasa.kid(c.personId)?.nome ?? '—' : 'Casa toda', coletivo: !c.personId,
      inicio: c.inicio, fim: c.fim, indeterminado: c.fim === null,
      motivoSemPrazo: c.motivoSemPrazo, hora: c.hora, duracaoMin: c.duracaoMin,
      recorrencia: c.recorrencia, diasSemana: c.diasSemana,
      responsavel: c.responsavelModo === 'pessoa' ? c.responsavelNome : 'Plantão do horário',
      responsavelNomeado: c.responsavelModo === 'pessoa',
      observacaoResponsavel: null, marcadoPor: c.marcadoPor, marcadoEm: aCasa.HOJE,
    }));
  }
  /* O que ainda está marcado para quem vai sair (fase 401), como `app_compromissos_da_saida`. */
  if (seg[0] === 'activities' && seg[1] === 'agenda' && seg[2] === 'saida' && metodo === 'GET') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Somente equipe técnica e coordenação registram saída.');
    }
    return aCasa.marcadosParaAFrente(seg[3]);
  }
  if (rota === '/activities/agenda' && metodo === 'GET') {
    // A projeção do período: os dias em que cada compromisso cai.
    const de = q.get('de')!, ate = q.get('ate')!;
    const saida: unknown[] = [];
    for (let d = new Date(`${de}T12:00:00`); d <= new Date(`${ate}T12:00:00`);
         d.setDate(d.getDate() + 1)) {
      const iso = d.toISOString().slice(0, 10);
      const dow = d.getDay();
      for (const c of aCasa.COMPROMISSOS) {
        if (iso < c.inicio || (c.fim && iso > c.fim)) continue;
        /* O filtro por criança, como o servidor (o perfil pergunta assim desde a fase 202). */
        if (q.get('personId') && c.personId !== q.get('personId')) continue;
        const cai = c.recorrencia === 'diaria'
          || (c.recorrencia === 'unica' && iso === c.inicio)
          || (['semanal', 'quinzenal'].includes(c.recorrencia) && c.diasSemana.includes(dow))
          || (c.recorrencia === 'mensal' && iso.slice(8) === c.inicio.slice(8));
        if (!cai) continue;
        saida.push({
          compromissoId: c.id, em: iso, hora: c.hora, duracaoMin: c.duracaoMin,
          tipo: c.tipo, titulo: c.titulo, local: c.local, personId: c.personId,
          pessoa: c.personId ? aCasa.kid(c.personId)?.nome ?? '—' : 'Casa toda',
          coletivo: !c.personId, recorrencia: c.recorrencia, indeterminado: c.fim === null,
          horaSaida: c.horaSaida ?? null, endereco: c.endereco ?? null,
          responsavel: c.responsavelModo === 'pessoa' ? c.responsavelNome : null,
          /* O servidor de mentira responde o que o servidor responde: a
             ocorrência desmarcada CONTINUA na lista, marcada. */
          desmarcada: aCasa.DESMARCADAS.has(`${c.id}:${iso}`),
          motivoDesmarque: aCasa.DESMARCADAS.get(`${c.id}:${iso}`) ?? null,
        });
      }
    }
    return saida;
  }
  if (rota === '/activities/agenda' && metodo === 'POST') {
    const modo = b.responsavel === 'pessoa' ? 'pessoa' : 'plantao';
    const nome = aCasa.EQUIPE_CASA.find((m) => m.id === b.responsavelId)?.nome ?? null;
    aCasa.COMPROMISSOS = [...aCasa.COMPROMISSOS, {
      id: aCasa.uid(), tipo: b.tipo, titulo: b.titulo, local: b.local ?? null,
      personId: b.personId ?? null, hora: b.hora, duracaoMin: b.duracaoMin ?? null,
      recorrencia: b.recorrencia, diasSemana: b.diasSemana ?? [],
      inicio: b.inicio, fim: b.recorrencia === 'unica' ? b.inicio : (b.fim ?? null),
      motivoSemPrazo: b.motivoSemPrazo ?? null,
      responsavelModo: modo, responsavelNome: nome, marcadoPor: aCasa.eu.fullName,
    }];
    return {
      id: 'novo', coletivo: !b.personId, indeterminado: !b.fim, responsavel: modo,
      foraDaEscala: null,
      aviso: (b.fim ? 'Marcado. Aparece na linha do tempo no dia e no horário, inclusive semanas à frente.'
                    : 'Marcado por tempo indeterminado. Vai continuar aparecendo até alguém encerrar.')
        + (modo === 'pessoa'
            ? ' O responsável recebe isto em "Minhas responsabilidades" no dia.'
            : ' Sem nome: quem estiver no plantão daquele horário assume.'),
    };
  }
  if (seg[0] === 'activities' && seg[1] === 'agenda' && seg[3] === 'skip') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      throw new ErroApi(403, 'Só a equipe técnica ou a coordenação desmarcam um atendimento.');
    }
    if (String(b.motivo ?? '').trim().length < 5) {
      throw new ErroApi(400, 'Escreva o motivo. Quem abrir a agenda depois precisa saber por que não houve.');
    }
    aCasa.DESMARCADAS.set(`${seg[2]}:${b.data}`, String(b.motivo).trim());
    return { desmarcada: true, atividadeCancelada: b.data === aCasa.HOJE };
  }
  if (seg[0] === 'activities' && seg[1] === 'agenda' && seg[3] === 'unskip') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      throw new ErroApi(403, 'Só a equipe técnica ou a coordenação remarcam um atendimento.');
    }
    aCasa.DESMARCADAS.delete(`${seg[2]}:${b.data}`);
    return { remarcada: true };
  }
  if (seg[0] === 'activities' && seg[1] === 'agenda' && seg[3] === 'cancel') {
    aCasa.COMPROMISSOS = aCasa.COMPROMISSOS.filter((c) => c.id !== seg[2]);
    return { cancelado: true, futurasRemovidas: 0,
             aviso: 'Compromisso encerrado. O que já aconteceu continua na linha do tempo.' };
  }
  return SEGUE;
}
