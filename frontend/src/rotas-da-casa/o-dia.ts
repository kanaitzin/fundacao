/*
 * O SERVIDOR DE MENTIRA DE UMA CASA: o dia da casa e as atividades.
 *
 * Estas rotas moravam no `responder` do `mock-casa.ts` e vieram para cá na fase 384, só
 * mudando de lugar: cada bloco na mesma ordem, com as mesmas frases. O estado da casa é o
 * `aCasa` (`Casa`), que a fábrica monta; o que não for deste assunto devolve `SEGUE`, e o
 * `responder` pergunta ao arquivo seguinte, na ordem de sempre.
 */
import { quantos } from '../../../backend/src/kernel/common/quantos';
import { acompanhaCrianca, FRASE_NAO_ACOMPANHA } from '../../../backend/src/modules/identity/quem-acompanha.regra';
import type { Casa } from '../mock-casa';
import { SEGUE } from './segue';

export function rotasODia(aCasa: Casa, rota: string, seg: string[], q: URLSearchParams,
                   b: any, metodo: string): unknown {
  // ---- o dia
  /*
   * O dia das unidades no protótipo.
   *
   * O servidor de mentira tem uma casa só, então a lista repete a linha do
   * tempo da Casa 03 com a etiqueta da unidade. O que a tela precisa mostrar
   * é o formato: tudo em ordem, com a origem em cada linha, sem contagem que
   * vire comparação entre casas.
   */
  if (rota === '/timeline/all') {
    /* Esta casa só; o `mock.ts` junta as casas que a pessoa alcança (fase 225). */
    const eventos = aCasa.linhaComChamadas().map((e) => ({ ...aCasa.comFeito(e), casa: aCasa.CASA.code }))
      .sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
    return {
      data: String(q.get('date') ?? ''),
      modo: 'casa',
      unidades: [{ casa: aCasa.CASA.code, nome: aCasa.CASA.name, eventos: eventos.length }],
      incompleta: false,
      fontesIndisponiveis: [],
      eventos,
      nota: 'Dia completo das unidades que você alcança, das 00h00 às 23h59 no horário '
          + 'de Porto Alegre, em ordem, sem contagem por pessoa nem comparação '
          + 'entre unidades.',
    };
  }

  /*
   * O PAINEL DA CASA — a visão dos 20 (§9). Uma linha por criança, em ORDEM
   * ALFABÉTICA: ordenar por pendência produziria a mesma lista de crianças no
   * topo todo dia, que é ranking de acolhido (§3.3).
   */
  if (rota.startsWith('/timeline/house-panel')) {
    const agora = new Date().toISOString();
    const porPessoa = new Map<string, Casa['LINHA']>();
    const coletivos: Casa['LINHA'] = [];
    for (const e of aCasa.linhaComChamadas()) {
      if (!e.personId) { coletivos.push(e); continue; }
      porPessoa.set(e.personId, [...(porPessoa.get(e.personId) ?? []), e]);
    }
    return {
      data: aCasa.HOJE, incompleta: false, fontesIndisponiveis: [],
      coletivos: coletivos.map((e) => ({
        titulo: e.title, horario: e.at, estado: e.state, severidade: e.severity })),
      acolhidos: [...porPessoa.entries()].map(([id, eventos]) => {
        const proxima = eventos.find((e) => e.at >= agora) ?? null;
        const ultimo = [...eventos].reverse().find((e) => e.at < agora) ?? null;
        const criticos = eventos.filter((e) => e.severity === 'critico');
        return {
          acolhidoId: id,
          nome: aCasa.kid(id)?.nome ?? '—',
          situacaoAtual: ultimo?.state ?? 'Sem registro hoje',
          ultimoRegistro: ultimo
            ? { titulo: ultimo.title, horario: ultimo.at, estado: ultimo.state } : null,
          proximaAtividade: proxima ? { titulo: proxima.title, horario: proxima.at } : null,
          pendencias: criticos.length,
          alertaEssencial: criticos[0]?.title ?? null,
        };
      }).sort((a, b) => a.nome.localeCompare(b.nome)),
    };
  }

  if (rota === '/timeline') {
    /* OS ATENDIMENTOS DE UMA CRIANÇA (fase 208): o modo individual, por dia. Hoje
       sai da linha viva; os dias anteriores são escritos por sorteio com semente
       na data e na criança, para o mesmo dia contar sempre a mesma coisa. */
    if (q.get('mode') === 'individual' && q.get('personId')) {
      const pid = String(q.get('personId'));
      const k = aCasa.todosKids().find((x) => x.id === pid);
      const data = String(q.get('date') || aCasa.HOJE);
      /* A criança cadastrada nesta demonstração não tem dia sorteado (fase 253): o
         dia a dia dela é só o que alguém registrou. */
      const sorteado = (d: string) => (k && aCasa.ehNova(k) ? [] : aCasa.diaDaCrianca(d, pid, k?.nome ?? ''));
      const eventos = data === aCasa.HOJE
        ? [...aCasa.LINHA.filter((e) => e.personId === pid).map((e) => ({ ...e, actions: [], note: null })),
           ...sorteado(data).filter((e) => Date.parse(e.at) <= Date.now())]
        : sorteado(data);
      return { data, modo: 'individual', incompleta: false, fontesIndisponiveis: [],
        resumo: { total: eventos.length, criticos: 0, atencao: 0, individuais: eventos.length, coletivos: 0 },
        eventos: eventos.map(aCasa.comFeito) };
    }
    const so = q.get('mode') === 'minhas';
    /*
     * QUEM NÃO ESTÁ NA CASA SAI DA GRADE DO DIA (migração 1470, regra 14).
     *
     * O servidor de verdade filtra a grade por `app_ausente_da_casa`: a criança
     * internada ou em convivência familiar não aparece com item individual, e a
     * atividade COLETIVA não muda. Sem esta linha, abrir uma internação no
     * protótipo deixaria a Fonoaudiologia da Lara pedindo "Estou ciente" com a
     * Lara no hospital — a demonstração ensinando o contrário do sistema.
     *
     * A dose já era filtrada aqui desde a 1010; o item da agenda não era.
     */
    const naCasa = aCasa.linhaComChamadas().filter((e) => !e.personId
      || !(aCasa.estaInternado(e.personId) || aCasa.estaComAFamilia(e.personId)));
    const eventos = so ? naCasa.filter((e) => e.responsible === aCasa.eu.fullName) : naCasa;
    const criticos = eventos.filter((e) => e.severity === 'critico').length;
    const atencao = eventos.filter((e) => e.severity === 'atencao').length;
    return {
      data: aCasa.HOJE, incompleta: false, fontesIndisponiveis: [],
      resumo: { total: eventos.length, criticos, atencao,
                individuais: eventos.filter((e) => e.personId).length,
                coletivos: eventos.filter((e) => !e.personId).length },
      eventos: eventos.map((e) => ({
        ...aCasa.comFeito(e),
        /* O cargo do responsável, como o servidor manda (fase 172). */
        responsibleCargo: aCasa.cargoPeloNome(e.responsible),
        actions: aCasa.acoes(e, aCasa.eu.role),
        note: aCasa.notaDaLinha(e, aCasa.eu.role),
      })),
    };
  }
  /* "CONCLUÍ TUDO ATÉ AGORA" (fase 181): só as coletivas pendentes até agora,
     sem remédio, saúde, urgência nem o que espera ciência — a mesma regra do
     servidor, e com o nome de quem marcou. */
  if (rota === '/activities/complete-collective' && metodo === 'POST') {
    const alvo = aCasa.LINHA.filter((e) => e.id.startsWith('activity:') && !e.personId
      && ['Agendada', 'Ciente', 'Em andamento', 'Sem confirmação'].includes(e.state)
      && !['medicamento', 'saude'].includes(e.kind) && !(e as any).urgente
      && new Date(e.at).getTime() <= Date.now());
    if (!alvo.length) {
      return new aCasa.Recusa(400, 'Não há atividade coletiva pendente até agora. Remédio, saúde, urgência '
        + 'e o que espera ciência continuam sendo registrados um por um.');
    }
    for (const e of alvo) {
      e.state = 'Concluída no horário'; e.responsible = aCasa.eu.fullName; e.actions = [];
    }
    return { quantas: alvo.length, atividades: alvo.map((e) => e.title),
      aviso: `${quantos(alvo.length, 'atividade coletiva marcada como concluída', 'atividades coletivas marcadas como concluídas')}, com o seu nome. `
        + 'Remédio e o que pede atenção uma a uma continuam na linha do dia.' };
  }
  /* A ATIVIDADE URGENTE (§8.2): pontual, com autoria e motivo. Antes dos
     ramos `:id`, porque "urgent" é palavra fixa no lugar do identificador. */
  if (rota === '/activities/urgent' && metodo === 'POST') {
    if (!aCasa.CRIA_URGENTE_MOCK.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403,
        'Somente líderes de plantão, equipe técnica e coordenação criam atividade urgente.');
    }
    if (String(b.reason ?? '').trim().length < 5) {
      return new aCasa.Recusa(400, 'Informe o motivo da atividade urgente.');
    }
    if (String(b.title ?? '').trim().length < 3) {
      return new aCasa.Recusa(400, 'Dê um nome à atividade. É o que a próxima pessoa lê na linha.');
    }
    const quem = b.personId ? aCasa.KIDS.find((k) => k.id === b.personId)?.nome ?? null : null;
    aCasa.LINHA.push({ id: `activity:${aCasa.uid()}`, source: 'agenda',
      at: String(b.scheduledAt), kind: 'outro', title: String(b.title).trim(),
      person: quem, responsible: aCasa.eu.fullName, state: 'Aguardando ciência',
      severity: 'alta', instructions: b.instructions ? String(b.instructions) : null,
      urgente: true, motivoUrgente: String(b.reason).trim() } as any);
    return { aviso: 'Atividade urgente e pontual registrada com autoria e motivo. O '
      + 'planejamento regular não foi alterado.' };
  }
  if (seg[0] === 'activities' && seg[2] === 'acknowledge') {
    const ev = aCasa.LINHA.find((e) => e.id.endsWith(seg[1]));
    if (ev) ev.state = 'Ciente';
    return { ok: true, aviso: 'Ciência registrada em seu nome.' };
  }
  /**
   * `POST /activities/:id/delegate` — o caminho de CIMA para baixo (§10).
   *
   * A decisão é da fase 10 e existia só no servidor: o líder passa a atividade
   * adiante, com motivo, sem apagar a designação anterior. Quem faltou não
   * pede nada — o pedido de substituição nasce de quem vai sair.
   */
  if (seg[0] === 'activities' && seg[2] === 'delegate' && metodo === 'POST') {
    const alvo = aCasa.LINHA.find((e) => (e.id.split(':')[1] ?? e.id) === seg[1]);
    if (!alvo) return new aCasa.Recusa(404, 'Atividade não encontrada.');
    if (!aCasa.decideSubstituicao(alvo.at, aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Quem passa esta atividade para outra pessoa é o líder do turno dela, '
        + 'a equipe técnica ou a coordenação.');
    }
    if (String(b.motivo ?? '').trim().length < 5) {
      return new aCasa.Recusa(400, 'Informe o motivo da delegação.');
    }
    const quem = aCasa.EQUIPE_CASA.find((m) => m.id === String(b.paraId ?? ''));
    if (!quem) return new aCasa.Recusa(400, 'Esta pessoa não está na equipe desta unidade hoje.');
    if (!acompanhaCrianca(quem.cargo)) return new aCasa.Recusa(400, FRASE_NAO_ACOMPANHA);
    const ev = aCasa.LINHA.find((e) => (e.id.split(':')[1] ?? e.id) === seg[1]);
    if (ev) {
      ev.responsible = quem.nome;
      // O estado aqui é RÓTULO, como no resto da linha do tempo: a tela mostra
      // o que está escrito. "aguardando_ciencia" cru vazava para o corredor.
      ev.state = 'Aguardando ciência';
      ev.actions = [{ command: 'activity.acknowledge', label: 'Estou ciente' }];
    }
    aCasa.AVISOS.unshift({ id: aCasa.uid(), titulo: 'Uma atividade passou para você',
      texto: `"${ev?.title ?? 'Atividade'}" — tome ciência para assumir.`,
      prioridade: 'alta', entidade: 'activity', entidadeId: seg[1],
      lida: false, ciente: false, em: new Date().toISOString() });
    return { ok: true, para: quem.nome,
      aviso: `Atividade passada para ${quem.nome}, com o motivo registrado. A designação `
        + 'anterior não foi apagada, e a atividade volta a aguardar ciência: designado não '
        + 'é o mesmo que avisado.' };
  }

  if (seg[0] === 'activities' && seg[2] === 'record') {
    const ev = aCasa.LINHA.find((e) => e.id.endsWith(seg[1]));
    // Registro pelo colega: os DOIS nomes, sempre juntos (§8.2). No protótipo
    // isso aparece exatamente como vai aparecer na linha do tempo real.
    if (b.realizadoPor && !acompanhaCrianca(aCasa.EQUIPE_CASA.find((m) => m.id === b.realizadoPor)?.cargo)) {
      return new aCasa.Recusa(400, FRASE_NAO_ACOMPANHA);
    }
    const colega = b.realizadoPor
      ? aCasa.EQUIPE_CASA.find((m) => m.id === b.realizadoPor)?.nome ?? 'Colega'
      : null;
    if (b.estado === 'concluida_no_horario' || b.estado === 'concluida_com_atraso') {
      aCasa.ATIVIDADES_CONCLUIDAS.push({ quem: colega ?? aCasa.eu.fullName, em: new Date().toISOString() });
    }
    if (ev) {
      ev.state = aCasa.ESTADO_LABEL[b.estado] ?? b.estado;
      ev.severity = b.estado === 'concluida_no_horario' ? 'normal' : 'atencao';
      if (colega) {
        ev.responsible = `${colega} — registrado por ${aCasa.eu.fullName}`;
        ev.note = `Registrado em nome do colega: ${b.motivoRegistroPorOutro ?? ''}`;
      } else {
        ev.note = b.nota ?? null;
      }
    }
    return colega
      ? { ok: true, aviso: 'Registrado em nome do colega. A atividade mostra os dois nomes, '
                         + 'quem realizou e quem registrou, com o motivo.' }
      : { ok: true, aviso: 'Registrado com o seu nome e o horário de agora.' };
  }
  /*
   * Substituição no protótipo. Um dos dois pedidos é justamente o caso que
   * o painel existe para explicar: a atividade foi concluída enquanto o
   * pedido aguardava, e a autorização não cabe mais. A tela precisa mostrar
   * isso, não quebrar no clique.
   */
  if (rota === '/activities/substitutions' && metodo === 'GET') {
    // Os decididos vêm junto: quem pediu precisa poder ler a recusa e o motivo
    // dela sem perguntar a ninguém. O cargo de quem pediu vai junto (fase 172).
    /* O motivo é de quem decide e de quem pediu (fase 330), como o servidor. */
    /* Quem decide ESTE pedido é o líder do turno da atividade, a técnica ou a coordenação (fase 392). */
    const decide = (p: Casa['PEDIDOS_SUB'][number]) => aCasa.decideSubstituicao(p.horario, aCasa.eu.role);
    const leOMotivo = (p: Casa['PEDIDOS_SUB'][number]) => decide(p) || p.pedidoPor === aCasa.eu.fullName;
    /* Quem pediu não decide o próprio pedido (fase 397), como o servidor. */
    const meu = (p: Casa['PEDIDOS_SUB'][number]) => p.pedidoPor === aCasa.eu.fullName;
    return aCasa.PEDIDOS_SUB.map((p) => ({ ...p, podeDecidir: decide(p) && !meu(p), pedidoPorMim: meu(p), motivo: leOMotivo(p) ? p.motivo : null,
      decidiuNota: leOMotivo(p) ? p.decidiuNota : null,
      pedidoPorCargo: aCasa.cargoPeloNome(p.pedidoPor) }));
  }
  /* O pedido nasce de QUEM VAI SAIR — e a atividade fica marcada na linha. */
  if (seg[0] === 'activities' && seg[2] === 'substitution' && metodo === 'POST') {
    if (String(b.motivo ?? '').trim().length < 5) {
      return new aCasa.Recusa(400, 'Informe o motivo do pedido de substituição.');
    }
    const ev = aCasa.LINHA.find((e) => e.id.endsWith(seg[1]));
    if (!ev) return new aCasa.Recusa(404, 'Atividade não encontrada');
    if (['Concluída no horário', 'Concluída com atraso', 'Cancelada externamente']
          .includes(ev.state)) {
      return new aCasa.Recusa(400,
        `Esta atividade já foi encerrada como "${ev.state}". Não cabe substituição no que já `
        + 'aconteceu, uma correção entra como adendo pela equipe técnica.');
    }
    aCasa.PEDIDOS_SUB.unshift({ id: aCasa.uid(), atividade: ev.title, horario: ev.at,
      motivo: String(b.motivo).trim(), status: 'solicitada', pedidoPor: aCasa.eu.fullName,
      substituto: null, decidiuNota: null, solicitadoEm: new Date().toISOString(),
      semEfeito: false, aviso: null });
    ev.state = 'Aguardando substituição';
    return { aviso: 'Pedido registrado, com o seu nome e o motivo. Ele fica em aberto até o '
      + 'líder do turno, a equipe técnica ou a coordenação decidir — ninguém é dado como '
      + 'substituído sozinho.' };
  }
  if (seg[0] === 'activities' && seg[1] === 'substitutions' && seg[3] === 'assign') {
    const p = aCasa.PEDIDOS_SUB.find((x) => x.id === seg[2]);
    if (!p || p.status !== 'solicitada') {
      return new aCasa.Recusa(404, 'Pedido não encontrado ou já decidido.');
    }
    if (!aCasa.DECIDE_SUB_MOCK.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403,
        'Somente o líder do turno, a equipe técnica ou a coordenação decidem substituição.');
    }
    if (p.pedidoPor === aCasa.eu.fullName) {
      return new aCasa.Recusa(403, 'Este pedido é seu: quem decide é outra pessoa, o líder do turno, a equipe '
        + 'técnica ou a coordenação.');
    }
    if (!aCasa.decideSubstituicao(p.horario, aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Esta atividade é do outro turno: quem decide é o líder daquele turno, '
        + 'a equipe técnica ou a coordenação.');
    }
    if (p.semEfeito) {
      return new aCasa.Recusa(400,
        'A atividade já foi encerrada enquanto o pedido esperava. Como ela já aconteceu, '
        + 'recuse o pedido escrevendo o motivo.');
    }
    if (!acompanhaCrianca(aCasa.EQUIPE_CASA.find((m) => m.id === b.substitutoId)?.cargo)) {
      return new aCasa.Recusa(400, FRASE_NAO_ACOMPANHA);
    }
    const nome = aCasa.EQUIPE_CASA.find((m) => m.id === b.substitutoId)?.nome ?? 'Colega';
    // `atribuida` é o valor que o banco aceita — o mock não pode inventar outro.
    p.status = 'atribuida'; p.substituto = nome;
    p.decidiuNota = b.nota ? String(b.nota) : null;
    const ev = aCasa.LINHA.find((e) => e.title === p.atividade);
    if (ev) { ev.state = 'Aguardando ciência'; ev.responsible = nome; }
    return { ok: true, status: 'atribuida',
      aviso: `Substituição autorizada: ${nome} assume, e precisa tomar ciência. O sistema não `
        + 'dá ninguém como avisado por ter sido escolhido.' };
  }
  if (seg[0] === 'activities' && seg[1] === 'substitutions' && seg[3] === 'decline') {
    const p = aCasa.PEDIDOS_SUB.find((x) => x.id === seg[2]);
    if (!p) return new aCasa.Recusa(404, 'Pedido não encontrado ou já decidido.');
    if (!aCasa.DECIDE_SUB_MOCK.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403,
        'Somente o líder do turno, a equipe técnica ou a coordenação decidem substituição.');
    }
    if (p.pedidoPor === aCasa.eu.fullName) {
      return new aCasa.Recusa(403, 'Este pedido é seu: quem decide é outra pessoa, o líder do turno, a equipe '
        + 'técnica ou a coordenação.');
    }
    if (!aCasa.decideSubstituicao(p.horario, aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Esta atividade é do outro turno: quem decide é o líder daquele turno, '
        + 'a equipe técnica ou a coordenação.');
    }
    if (String(b.motivo ?? '').trim().length < 5) {
      return new aCasa.Recusa(400, 'Informe o motivo da recusa. Quem pediu vai ler.');
    }
    p.status = 'recusada'; p.decidiuNota = String(b.motivo).trim();
    return { ok: true, status: 'recusada',
             aviso: 'Pedido recusado, com motivo e autoria. Quem pediu foi avisado.' };
  }
  if (rota === '/activities/shift-board') {
    // O servidor de verdade devolve o CÓDIGO do estado em `estado` e o texto em
    // `rotulo`; aqui a linha guarda só o texto. A conversão de volta mantém o
    // protótipo fiel ao contrato — sem ela, a tela não separava o que já foi
    // registrado do que está em aberto.
    const codigoDe = (texto: string) =>
      Object.keys(aCasa.ESTADO_LABEL).find((k) => aCasa.ESTADO_LABEL[k] === texto) ?? texto;
    return {
      linhas: aCasa.LINHA.filter((e) => e.id.startsWith('activity:')).map((e) => ({
        atividadeId: e.id, titulo: e.title, horario: e.at,
        estado: codigoDe(e.state), rotulo: e.state,
        responsavel: e.responsible ?? 'Equipe do plantão',
        responsavelCargo: e.responsible ? aCasa.cargoPeloNome(e.responsible) : null,
        acolhido: e.personName,
      })),
      nota: 'Quem está em quê neste turno, para a equipe se organizar. Não há contagem '
          + 'por pessoa nem ordem por desempenho.',
    };
  }
  return SEGUE;
}
