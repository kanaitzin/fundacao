/*
 * O SERVIDOR DE MENTIRA DE UMA CASA: a chamada, a frequência escolar, os vínculos educacionais e o adendo da chamada.
 *
 * Estas rotas moravam no `responder` do `mock-casa.ts` e vieram para cá na fase 384, só
 * mudando de lugar: cada bloco na mesma ordem, com as mesmas frases. O estado da casa é o
 * `aCasa` (`Casa`), que a fábrica monta; o que não for deste assunto devolve `SEGUE`, e o
 * `responder` pergunta ao arquivo seguinte, na ordem de sempre.
 */
import { ESCREVEM_ADENDO } from '../../../backend/src/modules/checks/adendo.regra';
import type { Casa } from '../mock-casa';
import { SEGUE } from './segue';
import type { Chamada, ModeloDeChamada, VinculoMock } from './tipos';

export function rotasChamadaEEscola(aCasa: Casa, rota: string, seg: string[], q: URLSearchParams,
                   b: any, metodo: string): unknown {
  // ---- chamada
  if (rota === '/checks' && metodo === 'GET') {
    return aCasa.CHAMADAS.map((k) => ({
      id: k.id, tipo: k.tipo, titulo: k.titulo, status: k.status, horario: k.horario,
      /* Os mesmos que a folha da chamada lista: sem internado e sem quem está
         com a família, salvo quem já foi marcado (fase 89). */
      esperados: aCasa.todosKids().filter((p) =>
        (!aCasa.estaInternado(p.id) && !aCasa.estaComAFamilia(p.id)) || k.resultados[p.id]).length,
      conferidos: Object.keys(k.resultados).length,
      /* Quem abriu e quem confirmou, com a hora (fase 276), como o servidor. */
      abertaPor: k.abertaPor ?? null, abertaEm: k.abertaEm ?? null,
      confirmadaPor: k.confirmadaPor ?? null, confirmadaEm: k.confirmadaEm ?? null,
    }));
  }
  /* As chamadas da casa (fase 211): palavra fixa antes de `/checks/:id`. */
  if (rota === '/checks/models' && metodo === 'GET') {
    return {
      podeEditar: aCasa.DEFINE_CHAMADAS.includes(aCasa.eu.role),
      modelos: aCasa.CHAMADAS_DA_CASA.filter((m) => !m.encerrado)
        .sort((a, b) => a.hora.localeCompare(b.hora) || a.titulo.localeCompare(b.titulo))
        .map(({ encerrado: _e, substitui: _s, ...m }) => m),
    };
  }
  if (rota === '/checks/models' && metodo === 'POST') {
    if (!aCasa.DEFINE_CHAMADAS.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Quem define as chamadas da casa é a coordenação, a equipe técnica ou o Líder Diurno.');
    }
    const tipo = aCasa.TIPOS_DE_CHAMADA.find((t) => t.cod === String(b.tipo ?? ''));
    if (!tipo) {
      return new aCasa.Recusa(400, 'Escolha o tipo da chamada: ' + aCasa.TIPOS_DE_CHAMADA.map((t) => t.label).join('; ') + '.');
    }
    const titulo = String(b.titulo ?? '').trim();
    if (titulo.length < 3 || titulo.length > 60) {
      return new aCasa.Recusa(400, 'Dê um nome à chamada, entre 3 e 60 letras. É o nome que a equipe lê na tela.');
    }
    const hora = String(b.hora ?? '');
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) return new aCasa.Recusa(400, 'O horário vem como HH:MM, por exemplo 07:30.');
    let pessoas: number | null = null;
    if (b.pessoas !== undefined && b.pessoas !== null && b.pessoas !== '') {
      pessoas = Number(b.pessoas);
      if (!Number.isInteger(pessoas) || pessoas < 1 || pessoas > 200) {
        return new aCasa.Recusa(400, 'Quantas pessoas: um número de 1 a 200, ou deixe em branco.');
      }
    }
    const cor = String(b.cor ?? '');
    if (!/^[a-z0-9-]{2,24}$/.test(cor)) return new aCasa.Recusa(400, 'Escolha uma cor para a chamada.');
    if (b.substitui) {
      const antes = aCasa.CHAMADAS_DA_CASA.find((m) => m.id === b.substitui);
      if (!antes) return new aCasa.Recusa(404, 'Chamada da casa não encontrada.');
      if (antes.encerrado) return new aCasa.Recusa(409, 'Esta chamada já tinha saído da lista da casa.');
      antes.encerrado = true;
    }
    const novo: ModeloDeChamada = { id: aCasa.uid(), tipo: tipo.cod, titulo, hora, pessoas, cor,
      por: aCasa.eu.fullName, desde: new Date().toISOString(), substitui: b.substitui ? String(b.substitui) : undefined };
    aCasa.CHAMADAS_DA_CASA = [...aCasa.CHAMADAS_DA_CASA, novo];
    return { id: novo.id, aviso: b.substitui ? 'Chamada da casa mudada.' : 'Chamada da casa criada.' };
  }
  {
    const m = rota.match(/^\/checks\/models\/([^/]+)\/encerrar$/);
    if (m && metodo === 'POST') {
      if (!aCasa.DEFINE_CHAMADAS.includes(aCasa.eu.role)) {
        return new aCasa.Recusa(403, 'Quem define as chamadas da casa é a coordenação, a equipe técnica ou o Líder Diurno.');
      }
      const alvo = aCasa.CHAMADAS_DA_CASA.find((x) => x.id === m[1]);
      if (!alvo) return new aCasa.Recusa(404, 'Chamada da casa não encontrada.');
      if (alvo.encerrado) return new aCasa.Recusa(409, 'Esta chamada já tinha saído da lista da casa.');
      alvo.encerrado = true;
      return { aviso: 'A chamada saiu da lista da casa. As que já foram feitas continuam no registro.' };
    }
  }
  /* Palavra fixa antes de `/checks/:id`: dois segmentos dos dois lados. */
  if (rota === '/checks/kinds' && metodo === 'GET') {
    return {
      tipos: aCasa.TIPOS_DE_CHAMADA.map((t) => ({ ...t, opcoes: aCasa.opcoesDoTipo(t.cod) })),
      aviso: 'A chamada confere UMA pessoa por vez. Não existe marcar todos de uma vez: '
        + 'a conferência coletiva é justamente o que impede que alguém passe despercebido.',
    };
  }

  if (rota === '/checks' && metodo === 'POST') {
    const tipo = aCasa.TIPOS_DE_CHAMADA.find((t) => t.cod === String(b.kind ?? ''));
    if (!tipo) {
      return new aCasa.Recusa(400, 'Escolha o tipo da chamada: '
        + aCasa.TIPOS_DE_CHAMADA.map((t) => t.label).join('; ') + '.');
    }
    const titulo = String(b.titulo ?? '').trim() || tipo.sugestao;
    if (titulo.length < 3) {
      return new aCasa.Recusa(400,
        'Dê um nome à chamada. É o que a próxima pessoa lê na lista do dia.');
    }
    const nova: Chamada = { id: aCasa.uid(), tipo: tipo.cod, titulo,
                            status: 'aberta', horario: new Date().toISOString(), resultados: {},
                            /* Quem abre assina, como no servidor (`created_by`). */
                            abertaPor: aCasa.eu.fullName, abertaEm: new Date().toISOString() };
    aCasa.CHAMADAS = [...aCasa.CHAMADAS, nova];
    return { id: nova.id,
             esperados: aCasa.todosKids().filter((p) => !aCasa.estaInternado(p.id) && !aCasa.estaComAFamilia(p.id)).length,
             opcoes: aCasa.opcoesDoTipo(tipo.cod) };
  }
  /**
   * `GET /checks/person/:personId` — a presença de UMA criança (fase 110).
   *
   * Mesmo dado da chamada, recortado pela vida dela. Sem contar nada: nem
   * faltas, nem recusas, nem percentual — um número desses na tela de uma
   * criança é o começo de uma ficha de comportamento (regra 3).
   */
  /**
   * A AUDITORIA, LIDA (fase 112).
   *
   * Duas entradas e nenhuma terceira: pela CRIANÇA e pelo REGISTRO. Não há
   * `/audit/actor/:id` aqui porque não há no servidor — e a ausência é a
   * decisão, não um esquecimento.
   *
   * Quem lê é a coordenação (própria casa) e o Gestor Geral, como a policy
   * `audit_select` já dizia desde a migração 0920.
   */
  if (seg[0] === 'audit') {
    if (!['coordenador', 'gestor_geral', 'admin_tecnico'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403,
        'A auditoria é lida pela coordenação, na própria casa, e pela gestão geral. '
        + 'Quem age no sistema tem o nome em cada registro, mas ler o rastro é outro ato.');
    }
    if (seg[1] === 'person') {
      return { dias: 90, cortado: false, linhas: aCasa.AUDITORIA[seg[2]] ?? [] };
    }
    /* A rota é a do servidor, /audit/report/:id (auditoria.controller). O protótipo respondia
       /audit/entity/report/:id, que a tela não chama: o rastro do relatório não abria. */
    if (seg[1] === 'report' || seg[1] === 'entity') {
      if (seg[1] === 'report') seg = ['audit', 'entity', 'report', seg[2]];
      /* O rastro de um relatório: a segunda entrada, pelo DOCUMENTO. Com
         conteúdo, porque bloco vazio nasce invisível (§6.19) — e porque é aqui
         que a FINALIDADE aparece, que é a razão de a tela existir. */
      /* O rastro sai do que foi feito com o relatório: quem escreveu, cada exportação com a
         finalidade, a aprovação e cada entrega. Até a revisão de 11/11 eram duas linhas
         escritas à mão, iguais para todo relatório, mesmo o que ninguém tinha exportado. */
      const r = seg[2] === 'report' ? aCasa.RELATORIOS.find((x) => x.id === seg[3]) : undefined;
      const doRelatorio = r ? [
        { id: `${r.id}-escrito`, acao: 'Relatório escrito', codigo: 'report.create', quando: r.em,
          por: r.autor, finalidade: r.finalidade, detalhe: {} },
        ...(aCasa.RASTRO_DOS_RELATORIOS.get(r.id) ?? []),
        ...r.entregas.map((e) => ({ id: e.id, acao: 'Entrega registrada', codigo: 'report.delivery',
          quando: e.em, por: e.por, finalidade: null, detalhe: { destino: e.destino, meio: e.meio } })),
      ].sort((a, b) => String(b.quando).localeCompare(String(a.quando))) : [];
      return { entidade: seg[2], entidadeId: seg[3], linhas: doRelatorio };
    }
  }

  /* O prontuário de educação (fase 111) — leitura e as duas escritas. */
  if (seg[0] === 'nursing' && seg[1] === 'education' && seg[2] === 'kinds') {
    return {
      servicos: [{ cod: 'fono', label: 'Fonoaudiologia' },
                 { cod: 'pedagoga', label: 'Pedagogia' },
                 { cod: 'psicopedagoga', label: 'Psicopedagogia' },
                 { cod: 'outro', label: 'Outro serviço' }],
      modos: [{ cod: 'presencial', label: 'Presencial' }, { cod: 'online', label: 'Online' }],
      /* A lista do conceito vem do servidor, como a dos serviços (§12.2). */
      conceitos: [{ cod: 'acompanha', label: 'Está acompanhando o ano' },
                  { cod: 'acompanha_com_apoio', label: 'Acompanha, com apoio em curso' },
                  { cod: 'nao_acompanha', label: 'Não está acompanhando — pede providência' }],
      bimestres: [1, 2, 3, 4].map((n) => ({ cod: n, label: `${n}º bimestre` })),
      tiposDeVinculo: aCasa.TIPOS_DE_VINCULO_MOCK,
      turnos: aCasa.TURNOS_DO_VINCULO_MOCK,
      aviso: 'O que ficar em branco aqui sai como "não há" no relatório e na audiência.',
    };
  }
  if (seg[0] === 'nursing' && seg[1] === 'education' && seg.length === 3 && metodo === 'GET') {
    return { apoio: aCasa.APOIO_EDU[seg[2]] ?? null, evolucoes: aCasa.EVOLUCOES_EDU[seg[2]] ?? [],
      conceitos: aCasa.CONCEITOS_EDU[seg[2]] ?? [],
      vinculos: (aCasa.VINCULOS_EDU[seg[2]] ?? []).map((v) => ({ ...v, frequencia: aCasa.frequenciaMock(v) })) };
  }

  /* A FREQUÊNCIA (fase 283): as mesmas recusas do servidor. */
  if (seg[0] === 'nursing' && seg[1] === 'education-attendance' && seg.length === 2 && metodo === 'GET') {
    const dia = q.get('date') || aCasa.HOJE;
    const vinculos = aCasa.todosKids().flatMap((k) => (aCasa.VINCULOS_EDU[k.id] ?? [])
      .filter((v) => v.inicio <= dia && (!v.encerradoEm || v.encerradoEm >= dia)
        && (v.turno === 'variavel' || v.dias.includes(aCasa.diaIsoDaSemana(dia))))
      .map((v) => {
        const m = (aCasa.FREQUENCIA_EDU[v.id] ?? []).find((x) => x.dia === dia && !x.corrigida);
        return { id: v.id, personId: k.id, nome: k.nome, tipoRotulo: v.tipoRotulo, instituicao: v.instituicao,
          turnoRotulo: v.turnoRotulo, situacao: m?.situacao ?? 'nao_verificado',
          rotulo: aCasa.ROTULO_FREQ_MOCK[m?.situacao ?? 'nao_verificado'], motivo: m?.motivo ?? null,
          por: m?.por ?? null, em: m?.em ?? null };
      }));
    return { dia, marca: ['educador', 'lider_diurno', 'lider_noturno_geral', 'equipe_tecnica', 'coordenador'].includes(aCasa.eu.role),
      corrige: ['equipe_tecnica', 'coordenador'].includes(aCasa.eu.role), vinculos };
  }
  if (seg[0] === 'nursing' && seg[1] === 'education-attendance' && seg[3] === 'proof' && metodo === 'POST') {
    const m = Object.values(aCasa.FREQUENCIA_EDU).flat().find((x) => x.id === seg[2]);
    if (!m?.comprovante) return new aCasa.Recusa(404, 'Comprovante não encontrado, ou fora do seu alcance.');
    return { nome: m.comprovante.nome, tipo: m.comprovante.tipo, conteudo: aCasa.COMPROVANTES_EDU[m.id] ?? '' };
  }
  if (seg[0] === 'nursing' && seg[1] === 'education-links' && seg[3] === 'attendance' && metodo === 'POST') {
    const papel = aCasa.eu.role;
    if (!['educador', 'lider_diurno', 'lider_noturno_geral', 'equipe_tecnica', 'coordenador'].includes(papel)) {
      return new aCasa.Recusa(403, 'Quem marca a frequência é o plantão: educador, líderes, técnica e coordenação.');
    }
    const v = Object.values(aCasa.VINCULOS_EDU).flat().find((x) => x.id === seg[2]);
    if (!v) return new aCasa.Recusa(404, 'Vínculo não encontrado.');
    const dia = String(b.dia ?? aCasa.HOJE);
    const situacao = String(b.situacao ?? '');
    const motivo = String(b.motivo ?? '').trim();
    if (!['presente', 'ausente', 'sem_aula'].includes(situacao)) return new aCasa.Recusa(400, 'Escolha: foi, não foi, ou não teve aula.');
    if (situacao !== 'presente' && motivo.length < 3) {
      return new aCasa.Recusa(400, situacao === 'ausente' ? 'Diga o motivo informado: doença, consulta, a escola avisou.'
        : 'Diga por que não teve aula: feriado, recesso, suspensão.');
    }
    if (dia > aCasa.HOJE) return new aCasa.Recusa(400, 'Este dia ainda não chegou.');
    if (dia < v.inicio || (v.encerradoEm && dia > v.encerradoEm)) return new aCasa.Recusa(400, 'Este dia está fora do começo e do encerramento do vínculo.');
    if (v.turno !== 'variavel' && !v.dias.includes(aCasa.diaIsoDaSemana(dia))) {
      return new aCasa.Recusa(400, 'Este dia da semana não é dia de aula deste vínculo. Corrija os dias no vínculo, se mudaram.');
    }
    const lista = aCasa.FREQUENCIA_EDU[v.id] ?? (aCasa.FREQUENCIA_EDU[v.id] = []);
    const viva = lista.find((x) => x.dia === dia && !x.corrigida);
    const doPlantao = ['educador', 'lider_diurno', 'lider_noturno_geral'].includes(papel);
    if (doPlantao && viva) return new aCasa.Recusa(400, 'Este dia já foi marcado. Quem corrige é a técnica ou a coordenação.');
    if (doPlantao && dia < aCasa.diaRelativo(-1)) return new aCasa.Recusa(400, 'O plantão marca hoje e ontem. Os dias de antes, a técnica ou a coordenação marca.');
    const correcao = String(b.correcao ?? '').trim();
    if (viva && correcao.length < 5) return new aCasa.Recusa(400, 'Este dia já tinha uma marca. Escreva o motivo da correção.');
    if (viva) viva.corrigida = true;
    const id = aCasa.uid();
    if (b.comprovante) aCasa.COMPROVANTES_EDU[id] = String(b.comprovante);
    lista.unshift({ id, dia, situacao, rotulo: aCasa.ROTULO_FREQ_MOCK[situacao], motivo: motivo || null,
      comprovante: b.comprovante ? { nome: 'comprovante.jpg', tipo: 'image/jpeg' } : null,
      corrigida: false, corrigeUmaAnterior: viva != null, motivoDaCorrecao: viva ? correcao : null,
      em: new Date().toISOString(), por: aCasa.eu.fullName });
    return { ok: true, aviso: viva ? 'Frequência corrigida. A marca anterior continua legível, com o nome de quem marcou.'
      : `Marcado como ${aCasa.ROTULO_FREQ_MOCK[situacao]}.` };
  }

  /* OS VÍNCULOS EDUCACIONAIS (fase 282): as mesmas recusas do servidor. */
  const ESCREVE_VINCULO = ['educador', 'lider_diurno', 'equipe_tecnica', 'coordenador', 'gestor_geral'];
  const acharVinculo = (id: string) => {
    for (const [pessoa, lista] of Object.entries(aCasa.VINCULOS_EDU)) {
      const v = lista.find((x) => x.id === id);
      if (v) return { pessoa, v };
    }
    return null;
  };
  const fotografia = (v: VinculoMock): Record<string, unknown> => ({
    kind: v.tipo, kind_other: v.tipoOutro, institution: v.instituicao, course: v.curso, grade: v.serie,
    class_group: v.turma, shift: v.turno, weekdays: v.dias, training_unit: v.unidade, company: v.empresa,
    address: v.endereco, starts_on: v.inicio, expected_end: v.fimPrevisto,
    ended_on: v.encerradoEm, end_reason: v.motivoDoEncerramento,
  });
  if (seg[0] === 'nursing' && seg[1] === 'education' && seg[3] === 'links' && metodo === 'POST') {
    if (!ESCREVE_VINCULO.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Quem cadastra e corrige os vínculos educacionais é a equipe da casa: educador, líder, técnica ou coordenação.');
    }
    if (!aCasa.TIPOS_DE_VINCULO_MOCK.some((t) => t.cod === b.tipo)) {
      return new aCasa.Recusa(400, 'Escolha o tipo do vínculo: escola, SCFV, aprendizagem, estágio ou outro da lista.');
    }
    if (String(b.instituicao ?? '').trim().length < 2) return new aCasa.Recusa(400, 'Escreva o nome da escola, do serviço ou da empresa.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.inicio ?? ''))) return new aCasa.Recusa(400, 'Diga quando o vínculo começou.');
    const v = aCasa.vinculoMock({
      id: aCasa.uid(), tipo: b.tipo, tipoOutro: b.tipoOutro || null, instituicao: String(b.instituicao).trim(),
      curso: b.curso || null, serie: b.serie || null, turma: b.turma || null, turno: b.turno || null,
      dias: Array.isArray(b.dias) ? b.dias.map(Number) : [1, 2, 3, 4, 5], unidade: b.unidade || null,
      empresa: b.empresa || null, endereco: b.endereco || null, inicio: b.inicio,
      fimPrevisto: b.fimPrevisto || null, criadoPor: aCasa.eu.fullName, criadoEm: new Date().toISOString(),
      mudadoPor: aCasa.eu.fullName, mudadoEm: new Date().toISOString() });
    if (v.tipo === 'outro') v.tipoRotulo = v.tipoOutro ?? 'Outro';
    aCasa.VINCULOS_EDU[seg[2]] = [v, ...(aCasa.VINCULOS_EDU[seg[2]] ?? [])];
    return { id: v.id, aviso: 'Vínculo cadastrado com o seu nome.' };
  }
  if (seg[0] === 'nursing' && seg[1] === 'education-links' && metodo === 'POST') {
    if (!ESCREVE_VINCULO.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Quem cadastra e corrige os vínculos educacionais é a equipe da casa: educador, líder, técnica ou coordenação.');
    }
    const achado = acharVinculo(seg[2]);
    if (!achado) return new aCasa.Recusa(404, 'Vínculo ou acolhido não encontrado.');
    const v = achado.v;
    if (seg[3] === 'correct') {
      const motivo = String(b.motivo ?? '').trim();
      if (motivo.length < 5) return new aCasa.Recusa(400, 'Escreva o motivo da correção, em poucas palavras.');
      v.historico = [{ id: aCasa.uid(), tipo: 'correcao', antes: fotografia(v), motivo,
                       em: new Date().toISOString(), por: aCasa.eu.fullName }, ...v.historico];
      const campos = ['tipo', 'tipoOutro', 'instituicao', 'curso', 'serie', 'turma', 'turno', 'dias',
                      'unidade', 'empresa', 'endereco', 'inicio', 'fimPrevisto'] as const;
      for (const c of campos) if (b[c] !== undefined) (v as any)[c] = b[c] === '' ? null : b[c];
      v.tipoRotulo = v.tipo === 'outro' ? (v.tipoOutro ?? 'Outro')
        : aCasa.TIPOS_DE_VINCULO_MOCK.find((t) => t.cod === v.tipo)?.label ?? 'Outro';
      v.turnoRotulo = aCasa.TURNOS_DO_VINCULO_MOCK.find((t) => t.cod === v.turno)?.label ?? null;
      v.mudadoPor = aCasa.eu.fullName; v.mudadoEm = new Date().toISOString();
      return { ok: true, aviso: 'Vínculo corrigido. O que constava antes ficou no histórico, com o motivo.' };
    }
    if (seg[3] === 'end') {
      const em = String(b.em ?? '');
      const motivo = String(b.motivo ?? '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(em)) return new aCasa.Recusa(400, 'Diga em que dia o vínculo terminou.');
      if (motivo.length < 5) return new aCasa.Recusa(400, 'Escreva por que terminou: concluiu, mudou de escola, desistiu.');
      if (v.encerradoEm) return new aCasa.Recusa(400, 'Este vínculo já foi encerrado.');
      if (em < v.inicio) return new aCasa.Recusa(400, 'O encerramento não pode ser antes do começo do vínculo.');
      if (em > aCasa.HOJE) return new aCasa.Recusa(400, 'Encerre no dia em que terminou. Para um fim que ainda vem, use a previsão de término.');
      v.historico = [{ id: aCasa.uid(), tipo: 'encerramento', antes: fotografia(v), motivo,
                       em: new Date().toISOString(), por: aCasa.eu.fullName }, ...v.historico];
      v.encerradoEm = em; v.motivoDoEncerramento = motivo; v.vigente = false;
      return { ok: true, aviso: 'Vínculo encerrado. Ele continua na linha da criança.' };
    }
    if (seg[3] === 'grades') {
      const periodo = String(b.periodo ?? '').trim();
      const disciplina = String(b.disciplina ?? '').trim();
      const nota = String(b.nota ?? '').trim();
      if (periodo.length < 2) return new aCasa.Recusa(400, 'Diga o período da nota: 1º trimestre de 2026, por exemplo.');
      if (disciplina.length < 2) return new aCasa.Recusa(400, 'Diga a disciplina ou a área.');
      if (!nota) return new aCasa.Recusa(400, 'Escreva a nota como a escola deu.');
      const anterior = b.substitui ? v.notas.find((n) => n.id === b.substitui) : null;
      if (b.substitui && !anterior) return new aCasa.Recusa(404, 'Nota não encontrada neste vínculo.');
      if (anterior?.substituida) return new aCasa.Recusa(400, 'Esta nota já foi corrigida. Corrija a mais nova.');
      if (anterior) anterior.substituida = true;
      const id = aCasa.uid();
      v.notas = [{ id, periodo, disciplina, nota, observacao: b.observacao || null,
                   corrigeUmaAnterior: anterior != null, substituida: false,
                   em: new Date().toISOString(), por: aCasa.eu.fullName }, ...v.notas];
      return { id, aviso: anterior ? 'Nota corrigida. A anterior continua legível, com o nome de quem a lançou.'
        : 'Nota lançada com o seu nome.' };
    }
  }

  /**
   * `POST /nursing/education/:personId/concepts` — o conceito do bimestre (1430).
   *
   * As recusas são as do servidor: **só a equipe técnica, a coordenação e o
   * Líder Diurno** (decisão de 21/09), o porquê obrigatório, e o bimestre que
   * ainda não aconteceu recusado. E registrar de novo o mesmo bimestre CORRIGE:
   * a versão anterior fica, marcada como substituída.
   */
  if (seg[0] === 'nursing' && seg[1] === 'education' && seg[3] === 'concepts'
      && metodo === 'POST') {
    if (!['equipe_tecnica', 'coordenador', 'lider_diurno'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Quem escreve o conceito do bimestre é a equipe técnica, a '
        + 'coordenação ou o Líder Diurno. Quem acompanha a lição de casa registra a evolução '
        + 'educacional, logo acima.');
    }
    const ROT: Record<string, string> = {
      acompanha: 'Está acompanhando o ano',
      acompanha_com_apoio: 'Acompanha, com apoio em curso',
      nao_acompanha: 'Não está acompanhando — pede providência',
    };
    const conceito = String(b.conceito ?? '');
    if (!ROT[conceito]) return new aCasa.Recusa(400, 'Escolha um dos conceitos da lista.');
    const motivo = String(b.motivo ?? '').trim();
    if (motivo.length < 10) {
      return new aCasa.Recusa(400, 'Escreva por que o conceito é esse. Um conceito sozinho atravessa '
        + 'meses e vira característica da criança. O motivo é o que o mantém sendo sobre o '
        + 'bimestre.');
    }
    const ano = Number(b.ano); const bim = Number(b.bimestre);
    if (!Number.isInteger(ano) || !Number.isInteger(bim) || bim < 1 || bim > 4) {
      return new aCasa.Recusa(400, 'Informe o ano e o bimestre (1 a 4).');
    }
    /* O bimestre no futuro não existe — a mesma conta do banco, com o relógio
       da instituição e não o do navegador. */
    const agoraBR = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }));
    const bimAgora = Math.min(4, Math.max(1, Math.ceil((agoraBR.getMonth() + 1) / 3)));
    if (ano * 10 + bim > agoraBR.getFullYear() * 10 + bimAgora) {
      return new aCasa.Recusa(400, 'Este bimestre ainda não terminou. O conceito dele se escreve quando o bimestre acabar.');
    }
    const lista = aCasa.CONCEITOS_EDU[seg[2]] ?? [];
    const anterior = lista.find((k) => k.ano === ano && k.bimestre === bim && !k.substituido);
    if (anterior) anterior.substituido = true;
    aCasa.CONCEITOS_EDU[seg[2]] = [
      { id: aCasa.uid(), ano, bimestre: bim, conceito, rotulo: ROT[conceito], motivo,
        por: aCasa.eu.fullName, escritoEm: new Date().toISOString(),
        substituido: false, corrigeUmAnterior: anterior != null },
      ...lista,
    ];
    return { id: aCasa.uid(), substituiu: anterior?.id ?? null,
      aviso: anterior
        ? 'Conceito corrigido. O anterior continua legível, com o nome de quem o escreveu — '
          + 'nada se apaga.'
        : 'Conceito registrado com o seu nome. Ele fala do acompanhamento neste bimestre, '
          + 'e não da criança.' };
  }
  if (seg[0] === 'nursing' && seg[1] === 'education' && seg[3] === 'support'
      && metodo === 'POST') {
    if (!['educador', 'lider_diurno', 'equipe_tecnica', 'coordenador',
          'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Quem escreve o apoio educacional é a equipe da casa: '
        + 'educador, líder, técnica ou coordenação.');
    }
    if (b.salaDeRecursos && !String(b.motivoDaSala ?? '').trim()) {
      return new aCasa.Recusa(400,
        'Sala de recursos exige o motivo: é ele que a escola e a audiência perguntam.');
    }
    if (b.aprendiz && !String(b.curso ?? '').trim()) {
      return new aCasa.Recusa(400,
        'Aprendizagem profissional sem o nome do curso não diz nada a quem ler o relatório.');
    }
    aCasa.APOIO_EDU[seg[2]] = {
      personId: seg[2],
      salaDeRecursos: b.salaDeRecursos === true, motivoDaSala: b.motivoDaSala ?? null,
      professorDaSala: b.professorDaSala ?? null, servico: b.servico ?? null,
      servicoOutro: b.servicoOutro ?? null, servicoLocal: b.servicoLocal ?? null,
      servicoProfissional: b.servicoProfissional ?? null,
      aprendiz: b.aprendiz === true, modo: b.modo ?? null, curso: b.curso ?? null,
      cursoInicio: b.cursoInicio ?? null, cursoFim: b.cursoFim ?? null,
      turno: b.turno ?? null, unidade: b.unidade ?? null, empresa: b.empresa ?? null,
      enderecoDaEmpresa: b.enderecoDaEmpresa ?? null,
      atualizadoEm: new Date().toISOString(), atualizadoPor: aCasa.eu.fullName,
    };
    return { id: aCasa.uid(), aviso: 'Apoio educacional registrado. O anterior continua no histórico.' };
  }
  if (seg[0] === 'nursing' && seg[1] === 'education' && seg[3] === 'evolutions'
      && metodo === 'POST') {
    if (!['educador', 'lider_diurno', 'equipe_tecnica', 'coordenador',
          'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Quem escreve a evolução educacional é a equipe da casa.');
    }
    const texto = String(b.texto ?? '').trim();
    if (texto.length < 10) {
      return new aCasa.Recusa(400, 'Escreva o que aconteceu: o que a criança fez, ou o que a escola '
        + 'disse, de um jeito que quem ler daqui a um ano entenda.');
    }
    aCasa.EVOLUCOES_EDU[seg[2]] = [
      { id: aCasa.uid(), em: String(b.em ?? '').slice(0, 10) || aCasa.HOJE, texto,
        por: aCasa.eu.fullName, escritoEm: new Date().toISOString() },
      ...(aCasa.EVOLUCOES_EDU[seg[2]] ?? []),
    ];
    return { id: aCasa.uid(), aviso: 'Evolução registrada com o seu nome e a data. Ela não se edita — '
      + 'correção é um registro novo, como no caderno.' };
  }

  if (seg[0] === 'checks' && seg[1] === 'person' && metodo === 'GET') {
    const pid = seg[2];
    const rotulo = (tipo: string, code: string) =>
      aCasa.opcoesDoTipo(tipo).find((o: any) => o.code === code);
    const deHoje = aCasa.CHAMADAS
      .filter((k) => k.resultados[pid])
      .map((k) => {
        const r = k.resultados[pid];
        const o = rotulo(k.tipo, r.opcao);
        return {
          id: `${k.id}:${pid}`, chamadaId: k.id, tipo: k.tipo, titulo: k.titulo,
          quando: k.horario, registradoEm: k.horario,
          resultado: o?.label ?? r.opcao, excecao: o?.excecao ?? false,
          justificativa: r.nota ?? null, por: r.por ?? 'Equipe do plantão', offline: false,
          correcoes: [] as unknown[],
          adendos: (k.adendos ?? []).filter((a) => a.personId === pid).map((a) => ({
            resultado: rotulo(k.tipo, a.opcao)?.label ?? a.opcao, nota: a.nota, por: a.por, em: a.em })),
        };
      });
    const anteriores = aCasa.PRESENCA_ANTERIOR.filter((a) => a.personId === pid).map((a) => {
      const o = rotulo(a.tipo, a.opcao);
      return {
        id: a.id, chamadaId: a.id, tipo: a.tipo, titulo: a.titulo,
        quando: a.quando, registradoEm: a.quando,
        resultado: o?.label ?? a.opcao, excecao: o?.excecao ?? false,
        justificativa: a.nota, por: a.por, offline: false,
        correcoes: a.correcoes ?? [],
      };
    });
    /* O período pedido, como o servidor (`?dias=`, de 1 a 90; a tela pede 30). */
    const pedidos = Math.min(90, Math.max(1, Number(q.get('dias')) || 14));
    return {
      dias: pedidos,
      linhas: [...deHoje, ...anteriores]
        .sort((x, y) => (x.quando < y.quando ? 1 : -1)),
    };
  }

  if (seg[0] === 'checks' && seg.length === 2) {
    const k = aCasa.CHAMADAS.find((x) => x.id === seg[1])!;
    /*
     * Quem está internado sai da chamada — e quem JÁ FOI marcado antes de ser
     * internado continua na lista, como no servidor: o registro de quem foi
     * olhado não some.
     */
    const linhas = aCasa.efetivoDaChamada(k)
      .map((p) => {
      const res = k.resultados[p.id];
      return {
        acolhidoId: p.id, nome: p.nome, idade: p.idade, ativo: true,
        alertas: aCasa.alertasDe(p).map((a) => a.descricao).join(' · ') || null,
        restricoes: aCasa.restricoesDe(p).map((r) => r.restriction).join(' · ') || null,
        resultado: res?.opcao ?? null, justificativa: res?.nota ?? null,
        /* Quem marcou e quando, como o servidor (fase 320): antes, toda marcação
           dizia o nome de quem estava olhando, com a hora de agora. */
        registradoPor: res?.por ?? null, registradoEm: res?.em ?? null,
        naConferenciaDeMesa: !!res?.mesa,
        adendos: (k.adendos ?? []).filter((a) => a.personId === p.id).map((a) => ({
          id: a.id, resultado: aCasa.opcoesDoTipo(k.tipo).find((o) => o.code === a.opcao)?.label ?? a.opcao,
          nota: a.nota, por: a.por, em: a.em })),
      };
    });
    const conferidos = linhas.filter((l) => l.resultado).length;
    const comum = aCasa.opcoesDoTipo(k.tipo).find((o) => !o.excecao) ?? null;
    return {
      id: k.id, tipo: k.tipo, titulo: k.titulo, status: k.status,
      abertaPor: k.abertaPor ?? null, abertaEm: k.abertaEm ?? null,
      confirmadaPor: k.confirmadaPor ?? null, confirmadaEm: k.confirmadaEm ?? null,
      esperados: linhas.length, conferidos, faltam: linhas.length - conferidos,
      quemFalta: linhas.filter((l) => !l.resultado).map((l) => l.nome),
      linhas, opcoes: aCasa.opcoesDoTipo(k.tipo),
      podeEscreverAdendo: k.status === 'confirmada' && ESCREVEM_ADENDO.includes(aCasa.eu.role),
      // A chamada final do turno é um a um: ela existe para alguém CONTAR as
      // crianças antes de dormir, e "todos" ali seria suposição.
      aceitaConferenciaDeMesa: k.tipo !== 'chamada_final' && k.status === 'aberta',
      opcaoDaMesa: comum?.code ?? null,
      conferenciasDeMesa: k.mesas ?? [],
      avisoDaMesa: k.tipo === 'chamada_final'
        ? 'A chamada final do turno é feita criança por criança, contando cada uma antes de dormir.'
        : 'Conferir a mesa registra, de uma vez, o que você olhou de uma vez — com o seu nome, '
          + 'o horário e quantos. Quem já foi marcado NÃO é sobrescrito, e exceção continua '
          + 'sendo uma a uma, com o motivo escrito.',
    };
  }
  // A conferência de mesa ANTES do ramo `mark`/`confirm` não é necessária aqui
  // (os três segmentos diferem), mas fica junto deles por leitura.
  if (seg[0] === 'checks' && seg[2] === 'bulk' && metodo === 'POST') {
    const k = aCasa.CHAMADAS.find((x) => x.id === seg[1]);
    if (!k) return new aCasa.Recusa(404, 'Chamada não encontrada');
    if (k.status !== 'aberta') {
      return new aCasa.Recusa(400,
        'Chamada já confirmada. A correção agora é um adendo, escrito pela equipe técnica ou pela coordenação.');
    }
    if (k.tipo === 'chamada_final') {
      return new aCasa.Recusa(400,
        'A chamada final do turno é feita criança por criança, contando cada uma antes de dormir.');
    }
    const comum = aCasa.opcoesDoTipo(k.tipo).find((o) => !o.excecao);
    if (!comum) {
      return new aCasa.Recusa(400, 'Este tipo de chamada não tem uma opção comum a conferir em bloco.');
    }
    // Só quem AINDA NÃO tem registro. Quem já foi marcado fica como está —
    // inclusive a criança marcada "recusou" antes de a mesa ser conferida.
    const pendentes = aCasa.efetivoDaChamada(k).filter((p) => !k.resultados[p.id]);
    if (!pendentes.length) {
      return new aCasa.Recusa(400, 'Todos já foram conferidos nesta chamada, não há o que marcar em bloco.');
    }
    const mesa = aCasa.uid();
    const quando = new Date().toISOString();
    for (const p of pendentes) k.resultados[p.id] = { opcao: comum.code, mesa, por: aCasa.eu.fullName, em: quando };
    k.mesas = [...(k.mesas ?? []), { id: mesa, opcao: comum.code, quantos: pendentes.length,
                                     por: aCasa.eu.fullName, quando: new Date().toISOString() }];
    return { id: mesa, marcados: pendentes.length, opcao: comum.label,
      aviso: `Conferência de mesa registrada: ${pendentes.length} como "${comum.label}", com o `
        + 'seu nome e o horário. Quem já estava marcado não foi tocado. Se alguém não estiver '
        + 'assim, abra o nome dessa criança e corrija — a correção guarda o que constava antes.' };
  }
  /* O ADENDO DA CHAMADA CONFIRMADA (fase 320), com as travas do `app_adendo_da_chamada`. */
  if (seg[0] === 'checks' && seg[2] === 'adendo' && metodo === 'POST') {
    if (!ESCREVEM_ADENDO.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'O adendo da chamada é escrito pela equipe técnica ou pela coordenação.');
    }
    const k = aCasa.CHAMADAS.find((x) => x.id === seg[1]);
    if (!k) return new aCasa.Recusa(404, 'Chamada não encontrada');
    const opcao = aCasa.opcoesDoTipo(k.tipo).find((o) => o.code === b.opcao);
    if (!opcao) {
      return new aCasa.Recusa(400, `Escolha o que de fato aconteceu: ${aCasa.opcoesDoTipo(k.tipo).map((o) => o.label).join('; ')}.`);
    }
    const nota = String(b.nota ?? '').trim();
    if (nota.length < 10) return new aCasa.Recusa(400, 'Escreva o que aconteceu e por que o adendo, com pelo menos 10 letras.');
    if (k.status !== 'confirmada') {
      return new aCasa.Recusa(400, 'A chamada ainda está aberta: a correção se faz na própria marcação.');
    }
    /* Só quem foi marcado, como o `app_adendo_da_chamada` (1720): a criança que chegou
       depois da chamada não recebe adendo dela. */
    if (!k.resultados[b.personId]) {
      return new aCasa.Recusa(400, 'Esta criança não está nesta chamada: não foi marcada nela e não estava na casa naquela hora.');
    }
    const id = aCasa.uid();
    k.adendos = [...(k.adendos ?? []), { id, personId: b.personId, opcao: opcao.code, nota,
                                         por: aCasa.eu.fullName, em: new Date().toISOString() }];
    return { id, aviso: `Adendo registrado: "${opcao.label}", com o seu nome e o horário. A marcação da hora continua como foi registrada.` };
  }
  if (seg[0] === 'checks' && seg[2] === 'mark') {
    const k = aCasa.CHAMADAS.find((x) => x.id === seg[1])!;
    if (k.status === 'confirmada') {
      return new aCasa.Recusa(400,
        'Chamada já confirmada. A correção agora é um adendo, escrito pela equipe técnica ou pela coordenação.');
    }
    // Corrigir uma linha que veio da mesa a torna INDIVIDUAL: alguém olhou
    // aquela criança. A procedência não pode continuar dizendo "na mesa".
    k.resultados[b.personId] = { opcao: b.opcao, nota: b.nota, por: aCasa.eu.fullName, em: new Date().toISOString() };
    return { ok: true };
  }
  if (seg[0] === 'checks' && seg[2] === 'confirm') {
    const k = aCasa.CHAMADAS.find((x) => x.id === seg[1])!;
    const faltam = aCasa.efetivoDaChamada(k).filter((p) => !k.resultados[p.id]);
    if (faltam.length) {
      return new aCasa.Recusa(400,
        `Faltam ${faltam.length}: ${faltam.slice(0, 5).map((p) => p.nome).join(', ')}`
        + `${faltam.length > 5 ? ' e outros' : ''}. Ninguém é dado como conferido sem registro.`);
    }
    k.status = 'confirmada';
    /* E quem fecha assina (`confirmed_by`, fase 113). */
    k.confirmadaPor = aCasa.eu.fullName;
    k.confirmadaEm = new Date().toISOString();
    /* A linha do Dia acompanha sozinha (fase 320): ela é lida das chamadas. */
    return { aviso: 'Chamada confirmada. O que foi registrado na hora continua como foi registrado.' };
  }
  return SEGUE;
}
