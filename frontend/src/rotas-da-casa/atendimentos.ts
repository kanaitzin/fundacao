/*
 * O SERVIDOR DE MENTIRA DE UMA CASA: os atendimentos da equipe técnica.
 *
 * Estas rotas moravam no `responder` do `mock-casa.ts` e vieram para cá na fase 384, só
 * mudando de lugar: cada bloco na mesma ordem, com as mesmas frases. O estado da casa é o
 * `aCasa` (`Casa`), que a fábrica monta; o que não for deste assunto devolve `SEGUE`, e o
 * `responder` pergunta ao arquivo seguinte, na ordem de sempre.
 */
import { quantos } from '../../../backend/src/kernel/common/quantos';
import { cargoNoDocumento, nomeDoArquivo as nomeDaFolha } from '../../../backend/src/kernel/documentos/folha';
import { AREAS_DO_ATENDIMENTO, FORMAS_DO_ATENDIMENTO, MAXIMO_DE_ANEXOS_DO_ATENDIMENTO, MAXIMO_DE_PARTICIPANTES, ONDE_FOI_O_ATENDIMENTO, podeRegistrarAtendimento, QUEM_BAIXA_ATENDIMENTOS, QUEM_LE_ATENDIMENTO, QUEM_REGISTRA_ATENDIMENTO, QUEM_REGISTRA_COMPORTAMENTAL, rotuloDaArea, rotuloDaForma } from '../../../backend/src/modules/people/atendimento-tecnico.regra';
import { prazoDaReavaliacao } from '../../../backend/src/modules/people/reavaliacao.regra';
import { timbreEmBytes } from '../timbre';
import type { Casa } from '../mock-casa';
import { SEGUE } from './segue';
import type { AtendimentoMock } from './tipos';

export function rotasAtendimentos(aCasa: Casa, rota: string, seg: string[], q: URLSearchParams,
                   b: any, metodo: string): unknown {
  /* O ATENDIMENTO DA EQUIPE TÉCNICA (fase 218): a mesma regra do servidor. */
  /* Baixar (fase 306) é a mesma leitura do arquivo, por POST, como no servidor. */
  if (seg[0] === 'people' && seg[1] === 'technical-sessions' && seg[2] === 'attachments'
      && ((seg[4] === 'file' && metodo === 'GET') || (seg[4] === 'download' && metodo === 'POST'))) {
    aCasa.semearAtendimentos();
    if (!QUEM_LE_ATENDIMENTO.includes(aCasa.eu.role)) return new aCasa.Recusa(404, 'Arquivo não encontrado.');
    const a = aCasa.ATENDIMENTOS_TECNICOS.flatMap((x) => x.anexos).find((x) => x.id === seg[3]);
    if (!a) return new aCasa.Recusa(404, 'Arquivo não encontrado.');
    const [cab, dados] = a.conteudo.split(',');
    return { nome: a.nome, tipo: (cab.match(/data:([^;]+)/) ?? [])[1] ?? a.tipo, conteudo: dados ?? '' };
  }
  if (seg[0] === 'people' && seg[2] === 'technical-sessions' && metodo === 'GET') {
    aCasa.semearAtendimentos();
    if (!QUEM_LE_ATENDIMENTO.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Os atendimentos da equipe técnica são lidos pela equipe técnica e pela coordenação.');
    }
    return aCasa.ATENDIMENTOS_TECNICOS.filter((x) => x.personId === seg[1])
      .map(({ personId: _p, anexos, criadoPorEmail, ...x }) => ({
        ...x, areaRotulo: rotuloDaArea(x.area, x.areaOutra),
        ondeFoi: x.ondeFoi ?? null, local: x.local ?? null, profissional: x.profissional ?? null,
        ondeFoiRotulo: ONDE_FOI_O_ATENDIMENTO.find((o) => o.cod === x.ondeFoi)?.label ?? null,
        forma: x.forma ?? null, formaRotulo: rotuloDaForma(x.forma),
        participantes: x.grupo ? aCasa.ATENDIMENTOS_TECNICOS.filter((o) => o.grupo === x.grupo && o.id !== x.id)
          .map((o) => aCasa.todosKids().find((k) => k.id === o.personId)?.nome ?? '').filter(Boolean).sort() : [],
        participantesFora: 0,
        /* Junta arquivo depois só quem registrou (fase 284); os semeados são da técnica. */
        podeAnexar: criadoPorEmail ? criadoPorEmail === aCasa.eu.id : (aCasa.eu.role === 'equipe_tecnica' && x.por === 'Tatiane Moraes'),
        anexos: anexos.map(({ conteudo: _c, ...r }) => r),
      }));
  }
  /* Juntar arquivo ao atendimento já registrado (fase 284): só quem registrou. */
  if (seg[0] === 'people' && seg[1] === 'technical-sessions' && seg[3] === 'attachments' && metodo === 'POST') {
    aCasa.semearAtendimentos();
    if (!QUEM_REGISTRA_ATENDIMENTO.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'O arquivo do atendimento é juntado por quem o registrou.');
    }
    const at = aCasa.ATENDIMENTOS_TECNICOS.find((x) => x.id === seg[2]);
    if (!at) return new aCasa.Recusa(404, 'Atendimento não encontrado, ou fora do seu alcance.');
    const meu = at.criadoPorEmail ? at.criadoPorEmail === aCasa.eu.id : (aCasa.eu.role === 'equipe_tecnica' && at.por === 'Tatiane Moraes');
    if (!meu) return new aCasa.Recusa(403, 'O arquivo do atendimento é juntado por quem o registrou.');
    const lista = Array.isArray(b.anexos) ? b.anexos : [];
    if (!lista.length) return new aCasa.Recusa(400, 'Escolha o arquivo para juntar.');
    if (at.anexos.length + lista.length > MAXIMO_DE_ANEXOS_DO_ATENDIMENTO) {
      return new aCasa.Recusa(400, `Um atendimento leva até ${MAXIMO_DE_ANEXOS_DO_ATENDIMENTO} arquivos, e este já tem ${at.anexos.length}.`);
    }
    const novos = [];
    for (const a of lista) {
      const dataUrl = String(a.conteudo ?? '').startsWith('data:') ? String(a.conteudo)
        : `data:application/octet-stream;base64,${a.conteudo ?? ''}`;
      const tipo = aCasa.tipoDoDataUrl(dataUrl);
      if (!tipo) return new aCasa.Recusa(400, 'O atendimento recebe foto ou PDF.');
      novos.push({ id: aCasa.uid(), nome: String(a.nomeArquivo ?? 'arquivo'), tipo,
        tamanho: Math.round(dataUrl.length * 0.75), legenda: a.legenda ? String(a.legenda) : null,
        conteudo: `data:${tipo};base64,${dataUrl.split(',')[1] ?? ''}` });
    }
    /* No grupo (fase 309), o arquivo vai a cada registro irmão que a mesma pessoa fez. */
    const irmaos = at.grupo ? aCasa.ATENDIMENTOS_TECNICOS.filter((x) => x.grupo === at.grupo && x.criadoPorEmail === at.criadoPorEmail) : [at];
    for (const x of irmaos) x.anexos.push(...novos.map((n) => ({ ...n, id: aCasa.uid() })));
    return { ok: true, aviso: `${quantos(novos.length, 'arquivo juntado', 'arquivos juntados')} ao atendimento.` };
  }
  /* Os atendimentos de um período em Word (fase 284): técnica e coordenação, com a finalidade. */
  if (seg[0] === 'people' && seg[2] === 'technical-sessions' && seg[3] === 'export' && metodo === 'POST') {
    aCasa.semearAtendimentos();
    if (!QUEM_BAIXA_ATENDIMENTOS.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Os atendimentos são baixados pela equipe técnica e pela coordenação.');
    }
    if (String(b.finalidade ?? '').trim().length < 10) {
      return new aCasa.Recusa(400, 'Descreva a finalidade da exportação (mínimo 10 caracteres).');
    }
    const de = b.de ? String(b.de) : null;
    const ate = b.ate ? String(b.ate) : null;
    if (de && ate && de > ate) return new aCasa.Recusa(400, 'A data inicial vem depois da final.');
    const k = aCasa.todosKids().find((x) => x.id === seg[1]);
    if (!k) return new aCasa.Recusa(404, 'Acolhido não encontrado, ou fora do seu alcance.');
    const lista = aCasa.ATENDIMENTOS_TECNICOS.filter((x) => x.personId === seg[1]
      && (!de || x.dia >= de) && (!ate || x.dia <= ate)).slice().sort((a, c) => a.dia.localeCompare(c.dia));
    const br = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`;
    const periodo = de && ate ? `de ${br(de)} a ${br(ate)}` : de ? `a partir de ${br(de)}` : ate ? `até ${br(ate)}` : 'todo o acolhimento';
    const f = {
      titulo: `Atendimentos da equipe técnica de ${k.nome}`, subtitulo: `Período: ${periodo}`,
      identificacao: [
        { rotulo: 'Criança', valor: k.nome }, { rotulo: 'Unidade', valor: aCasa.cfg.casa.name },
        { rotulo: 'Período', valor: periodo }, { rotulo: 'Atendimentos', valor: String(lista.length) },
      ],
      secoes: lista.length ? lista.map((a) => {
        const onde = ONDE_FOI_O_ATENDIMENTO.find((o) => o.cod === a.ondeFoi)?.label;
        return {
          titulo: `${br(a.dia)}${a.hora ? `, ${a.hora}` : ''}. ${rotuloDaArea(a.area, a.areaOutra)}`,
          paragrafos: [
            [a.profissional ? `Atendimento por ${a.profissional}, registrado por ${a.por}.` : `Atendimento por ${a.por}.`,
             onde ? `${onde}${a.local ? `, em ${a.local}` : ''}.` : (a.local ? `Local: ${a.local}.` : '')]
              .filter(Boolean).join(' '),
            a.relato,
          ],
          itens: a.anexos.length ? a.anexos.map((x) => `Arquivo no registro: ${x.legenda ?? x.nome}`) : undefined,
        };
      }) : [{ titulo: 'Atendimentos', paragrafos: ['Nenhum atendimento registrado no período.'] }],
      geradoPor: aCasa.eu.fullName, cargo: cargoNoDocumento(aCasa.eu.role),
      ressalva: 'Documento de acesso restrito à equipe técnica e à coordenação. Os arquivos citados ficam no registro do acolhimento.',
    };
    return { nomeArquivo: nomeDaFolha(f.titulo), conteudoBase64: aCasa.gerarDocx(f as any, timbreEmBytes()),
             aviso: 'Documento gerado em Word, com timbre. Exportação registrada com o seu nome, a finalidade e o horário.' };
  }
  if (seg[0] === 'people' && seg[2] === 'technical-sessions' && metodo === 'POST') {
    aCasa.semearAtendimentos();
    /* O plantão registra o atendimento comportamental (fase 307), como o servidor. */
    if (!podeRegistrarAtendimento(aCasa.eu.role, b.area)) {
      if (QUEM_REGISTRA_COMPORTAMENTAL.includes(aCasa.eu.role)) {
        return new aCasa.Recusa(403, 'Pelo plantão se registra o atendimento comportamental da casa. Os outros atendimentos são da equipe técnica ou da coordenação.');
      }
      return new aCasa.Recusa(403, 'O atendimento é registrado pela equipe técnica ou pela coordenação.');
    }
    if (!AREAS_DO_ATENDIMENTO.some((a) => a.cod === b.area)) {
      return new aCasa.Recusa(400, 'Diga a área do atendimento: psicologia, psicopedagogia, Assistência Social, pedagogia ou outra.');
    }
    if (b.ondeFoi && !ONDE_FOI_O_ATENDIMENTO.some((o) => o.cod === b.ondeFoi)) {
      return new aCasa.Recusa(400, 'Diga se o atendimento foi interno, na casa, ou externo, fora dela.');
    }
    if (b.area === 'outra' && String(b.areaOutra ?? '').trim().length < 3) {
      return new aCasa.Recusa(400, 'Escreva qual é a área do atendimento.');
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(b.dia ?? ''))) return new aCasa.Recusa(400, 'Diga o dia do atendimento.');
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(b.hora ?? ''))) return new aCasa.Recusa(400, 'Diga a hora do atendimento.');
    if (String(b.dia) > aCasa.HOJE) return new aCasa.Recusa(400, 'O dia do atendimento ainda não chegou.');
    const relato = String(b.relato ?? '').trim();
    if (relato.length < 10) return new aCasa.Recusa(400, 'Escreva o que foi trabalhado no atendimento.');
    /* A forma e as outras crianças da casa (fase 309), como o servidor. */
    const forma = b.forma ? String(b.forma) : null;
    if (forma && !FORMAS_DO_ATENDIMENTO.some((f) => f.cod === forma)) {
      return new aCasa.Recusa(400, 'Diga a forma do atendimento: individual, familiar ou coletivo.');
    }
    const juntas: string[] = [...new Set<string>((Array.isArray(b.participantes) ? b.participantes : []).map((x: unknown) => String(x)))]
      .filter((x) => x !== seg[1]);
    if (juntas.length && forma !== 'coletivo' && forma !== 'familiar') {
      return new aCasa.Recusa(400, 'Atendimento individual é de uma criança só. Para mais de uma, escolha coletivo ou familiar.');
    }
    if (forma === 'coletivo' && !juntas.length) {
      return new aCasa.Recusa(400, 'O atendimento coletivo leva ao menos mais uma criança da casa.');
    }
    if (juntas.length > MAXIMO_DE_PARTICIPANTES) {
      return new aCasa.Recusa(400, `Um atendimento em grupo leva até ${MAXIMO_DE_PARTICIPANTES + 1} crianças.`);
    }
    if (juntas.some((x) => !aCasa.todosKids().some((k) => k.id === x))) {
      return new aCasa.Recusa(400, 'O atendimento em grupo é com crianças da mesma casa. Confira quem participou.');
    }
    const lista = Array.isArray(b.anexos) ? b.anexos : [];
    if (lista.length > MAXIMO_DE_ANEXOS_DO_ATENDIMENTO) {
      return new aCasa.Recusa(400, `Um atendimento leva até ${MAXIMO_DE_ANEXOS_DO_ATENDIMENTO} arquivos. O resto vai num complemento.`);
    }
    const anexos: AtendimentoMock["anexos"] = [];
    for (const a of lista) {
      const dataUrl = String(a.conteudo ?? '').startsWith('data:') ? String(a.conteudo)
        : `data:application/octet-stream;base64,${a.conteudo ?? ''}`;
      const tipo = aCasa.tipoDoDataUrl(dataUrl);
      if (!tipo) return new aCasa.Recusa(400, 'O atendimento recebe foto ou PDF.');
      anexos.push({ id: aCasa.uid(), nome: String(a.nomeArquivo ?? 'arquivo'), tipo,
        tamanho: Math.round(dataUrl.length * 0.75), legenda: a.legenda ? String(a.legenda) : null,
        conteudo: `data:${tipo};base64,${dataUrl.split(',')[1] ?? ''}` });
    }
    const grupo = juntas.length ? aCasa.uid() : null;
    const ids = [String(seg[1]), ...juntas].map((pessoa) => {
      const id = aCasa.uid();
      aCasa.ATENDIMENTOS_TECNICOS.unshift({ id, personId: pessoa, area: String(b.area),
        areaOutra: b.area === 'outra' ? String(b.areaOutra).trim() : null, dia: String(b.dia), hora: String(b.hora), relato,
        registradoEm: new Date().toISOString(), por: aCasa.eu.fullName,
        anexos: anexos.map((a) => ({ ...a, id: aCasa.uid() })), criadoPorEmail: aCasa.eu.id,
        ondeFoi: b.ondeFoi ? String(b.ondeFoi) : null, local: String(b.local ?? '').trim() || null,
        profissional: String(b.profissional ?? '').trim() || null, forma, grupo });
      return id;
    });
    const id = ids[0];
    if (ids.length > 1) {
      return { id, ids, aviso: `Atendimento registrado no perfil de cada uma das ${ids.length} crianças`
        + (anexos.length ? ', com os arquivos.' : '.') };
    }
    return { id, aviso: anexos.length
      ? 'Atendimento registrado, com os arquivos. Aparece no perfil para a equipe técnica e a coordenação.'
      : 'Atendimento registrado. Aparece no perfil para a equipe técnica e a coordenação.' };
  }
  if (seg[0] === 'people' && seg[2] === 'correcoes' && metodo === 'GET') {
    return aCasa.CORRECOES.filter((c) => c.personId === seg[1]);
  }
  /* O que o perfil dizia antes (§6.4, migração 0850). Lê quem alcança a
     criança — inclusive o educador, que é quem age sobre o texto novo. */
  if (seg[0] === 'people' && seg[2] === 'detalhe-historico' && metodo === 'GET') {
    return aCasa.ALTERACOES.filter((a) => a.personId === seg[1]);
  }
  /*
   * A FICHA DE ENTRADA (fase 116).
   *
   * Antes do ramo `:id`, como o judicial. O `motivoProvisorio` sai SÓ para
   * quem abre a área restrita — o servidor decide igual, e o mock não pode
   * mostrar mais nem menos do que ele (§6.14).
   */
  /*
   * AS IDAS DELA (fase 118). Antes do ramo `:id`, como a ficha de entrada.
   * O servidor devolve a lista inteira, encerradas inclusive — é justamente o
   * histórico que faltava.
   */
  if (seg[0] === 'people' && seg[2] === 'family-stays' && metodo === 'GET') {
    return aCasa.CONVIVENCIAS.filter((f) => f.personId === seg[1])
      .slice().reverse()
      .map((f) => ({
        id: f.id, comQuem: f.comQuem, vinculo: f.vinculo, finalidade: f.finalidade,
        saiuEm: f.saiuEm, retornoPrevisto: f.retornoPrevisto,
        voltouEm: f.voltouEm ?? null,
        status: f.status ?? 'em_andamento',
        comoChegou: f.comoChegou ?? null, trouxeDeCasa: f.trouxe ?? null,
        liberou: 'Equipe técnica', recebeu: f.recebidaPor ?? null,
        /* Junto, numa consulta só, como o servidor (fase 122): a alternativa
           era a tela pedir um por saída, e o perfil de quem passou oito fins de
           semana com a avó faria nove chamadas para desenhar um bloco. */
        relatos: aCasa.RELATOS_DA_CONVIVENCIA.filter((n) => n.saidaId === f.id)
          .map((n) => ({ id: n.id, relato: n.relato, houveAlteracao: n.houveAlteracao,
                         por: n.por, quando: n.quando })),
      }));
  }
  if (seg[0] === 'people' && seg[2] === 'admission' && metodo === 'GET') {
    const a = aCasa.ACOLHIMENTOS[seg[1]];
    if (!a) return new aCasa.Recusa(404, 'Cadastro de acolhimento não encontrado.');
    const { motivoProvisorio, ...resto } = a;
    return ['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)
      ? a : resto;
  }
  if (seg[0] === 'people' && seg[2] === 'judicial' && metodo === 'PATCH') {
    const k = aCasa.kid(seg[1]);
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Somente equipe técnica e coordenação atualizam a área judicial.');
    }
    if (!k?.judicial) return new aCasa.Recusa(404, 'Não encontrado.');
    // A atualização vale para o acolhimento EM CURSO; o motivo e a medida são
    // do episódio e não se editam por aqui.
    for (const campo of ['vara', 'processo', 'guia', 'situacao', 'observacoes']) {
      if (b[campo] !== undefined) aCasa.JUDICIAL_EXTRA[campo] = b[campo] ? String(b[campo]) : null;
    }
    return { atualizado: true };
  }
  /* O prazo da reavaliação (fase 269), pela mesma regra do servidor: o último
     relatório de reavaliação do dossiê, ou o dia do ingresso. Área restrita. */
  if (seg[0] === 'people' && seg[2] === 'reavaliacao' && metodo === 'GET') {
    const k = aCasa.kid(seg[1]);
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'O prazo da reavaliação fica na área restrita, da equipe técnica e da coordenação.');
    }
    if (!k) return new aCasa.Recusa(404, 'Não há acolhimento em curso para esta criança.');
    aCasa.semearDossie();
    const desde = aCasa.ACOLHIMENTOS[k.id]?.ingressoEm
      ?? k.episodios?.find((e) => e.status === 'ativo')?.started_at?.slice(0, 10) ?? aCasa.diasAtras(40);
    const ultimo = aCasa.DOSSIE_DOCS.filter((d) => d.personId === k.id && d.chave === 'relatorio_reavaliacao')
      .map((d) => d.emitidoEm ?? d.anexadoEm.slice(0, 10)).sort().pop() ?? null;
    return prazoDaReavaliacao(desde, ultimo, aCasa.diasAtras(0));
  }
  if (seg[0] === 'people' && seg[2] === 'judicial') {
    const k = aCasa.kid(seg[1]);
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Seu cargo não tem acesso a este conteúdo.');
    }
    if (!k?.judicial) return new aCasa.Recusa(404, 'Não encontrado.');
    return { ...k.judicial, situacao: 'Em acompanhamento', observacoes: null,
             ...aCasa.JUDICIAL_EXTRA };
  }
  /* ATUALIZAR O QUE É DESCRIÇÃO (§6.4). Vem ANTES do ramo de leitura, que casa
     com o mesmo caminho: o verbo é o que separa os dois. Não pede motivo — o
     que fica é o rastro do que estava escrito antes. */
  /*
   * OS ANIVERSÁRIOS ANTES DO PERFIL (fase 98).
   *
   * `/people/birthdays` tem de ser lido ANTES de `/people/:id`, senão
   * "birthdays" é tratado como id de criança e a rota nunca chega aqui — foi o
   * que aconteceu: a faixa do Dia nascia vazia e nada acusava, porque o Dia
   * engole o erro de propósito (a festa não pode derrubar o turno).
   */
  if (rota.startsWith('/people/birthdays') && metodo === 'GET') {
    const dias = Math.min(Math.max(Number(q.get('dias') ?? 7), 0), 366);
    return { dias, aniversariantes: aCasa.aniversariantes(dias) };
  }

  if (seg[0] === 'people' && seg[1] === 'birthdays' && seg[3] === 'ack' && metodo === 'POST') {
    const k = aCasa.todosKids().find((x) => x.id === seg[2]);
    if (!k) return new aCasa.Recusa(404, 'Criança não encontrada, sem data de nascimento, ou fora do seu alcance.');
    aCasa.CIENTES[k.id] = { por: aCasa.eu.fullName, em: new Date().toISOString() };
    return { ok: true, aviso: `Ciente do aniversário de ${k.nome}. A casa para de ser avisada.` };
  }
  if (seg[0] === 'people' && seg.length === 2 && metodo === 'PATCH') {
    const k = aCasa.kid(seg[1]);
    if (!k) return new aCasa.Recusa(404, 'Perfil não encontrado, ou fora do seu alcance.');
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Educadores não alteram dados estruturais do perfil.');
    }
    const atual = aCasa.detalheDe(k);
    let n = 0;
    for (const campo of Object.keys(aCasa.ROTULO_DETALHE)) {
      if (b[campo] === undefined) continue;
      const novo = String(b[campo] ?? '').trim() || null;
      if (novo === atual[campo]) continue;   // campo que não mudou não vira linha
      aCasa.ALTERACOES.unshift({ id: aCasa.uid(), personId: k.id, campo: aCasa.ROTULO_DETALHE[campo],
        antes: atual[campo], depois: novo, por: aCasa.eu.fullName,
        quando: new Date().toISOString() });
      aCasa.DETALHE[k.id] = { ...(aCasa.DETALHE[k.id] ?? {}), [campo]: novo };
      n += 1;
    }
    if (n === 0) {
      return { ok: true, alterado: 0,
        aviso: 'Nada mudou: o que você enviou é igual ao que já estava.' };
    }
    return { ok: true, alterado: n,
      aviso: `${quantos(n, 'campo atualizado', 'campos atualizados')}. O que estava antes continua registrado, com o seu `
        + 'nome e o horário, e aparece no perfil para quem cuida da criança.' };
  }
  return SEGUE;
}
