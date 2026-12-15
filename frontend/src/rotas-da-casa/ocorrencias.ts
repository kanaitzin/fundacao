/*
 * O SERVIDOR DE MENTIRA DE UMA CASA: as ocorrências.
 *
 * Estas rotas moravam no `responder` do `mock-casa.ts` e vieram para cá na fase 384, só
 * mudando de lugar: cada bloco na mesma ordem, com as mesmas frases. O estado da casa é o
 * `aCasa` (`Casa`), que a fábrica monta; o que não for deste assunto devolve `SEGUE`, e o
 * `responder` pergunta ao arquivo seguinte, na ordem de sempre.
 */
import { bytesDoBase64, recusaDosAnexos } from '../../../backend/src/kernel/arquivos/anexos-da-mensagem.regra';
import type { Casa } from '../mock-casa';
import { SEGUE } from './segue';
import type { ComunicacaoMock, Ocorrencia } from './tipos';

export function rotasOcorrencias(aCasa: Casa, rota: string, seg: string[], q: URLSearchParams,
                   b: any, metodo: string): unknown {
  // ---- ocorrências: as rotas do servidor (§13)
  //
  // Chamava /incidents/categories, /:id/note, /:id/close e /:id/reopen. O
  // catálogo é /incidents/catalog; a nota é uma SÍNTESE; fechar e reabrir são
  // a MESMA rota de revisão, com decisões opostas. E /categories casava com
  // GET /incidents/:id: o servidor leria "categories" como um id.

  /* Abrir anexo: palavra fixa antes de `/incidents/:id`. */
  if (seg[0] === 'incidents' && seg[1] === 'attachments' && seg[3] === 'open'
      && metodo === 'POST') {
    const a = aCasa.ANEXOS.find((x) => x.id === seg[2]);
    if (!a) return new aCasa.Recusa(404, 'Anexo não encontrado.');
    if (a.restrito && !['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Anexo restrito. Você pode ver que ele existe; abri-lo cabe à '
        + 'equipe técnica e à coordenação.');
    }
    if (a.restrito && String(b.finalidade ?? '').trim().length < 15) {
      return new aCasa.Recusa(400, 'Descreva a finalidade da abertura (mínimo 15 caracteres).');
    }
    /* AS DUAS FORMAS, como o servidor (fase 108): com o papel guardado aqui
       dentro vem `arquivo`; por referência vem o caminho no Drive. */
    return {
      referencia: a.arquivo ? null : a.referencia, tipo: a.tipo, nome: a.nome,
      arquivo: a.arquivo
        ? { nome: a.nomeDoArquivo ?? a.nome, tipo: a.mime ?? 'application/pdf',
            conteudo: a.arquivo }
        : null,
      aviso: a.arquivo
        ? 'Abertura registrada em auditoria, com o seu nome e o horário.'
        : 'Abertura registrada em auditoria. O arquivo está no Drive da instituição, '
          + 'no caminho abaixo.',
    };
  }

  if (seg[0] === 'incidents' && seg[2] === 'attachments' && metodo === 'POST') {
    const o = aCasa.OCORRENCIAS.find((x) => x.id === seg[1]);
    if (!o) return new aCasa.Recusa(404, 'Ocorrência não encontrada.');
    const tipo = aCasa.TIPOS_ANEXO.find((t) => t.cod === String(b.tipo ?? ''));
    if (!tipo) {
      return new aCasa.Recusa(400,
        'Escolha o tipo do anexo: ' + aCasa.TIPOS_ANEXO.map((t) => t.label).join('; ') + '.');
    }
    const nome = String(b.nome ?? '').trim();
    if (!nome) return new aCasa.Recusa(400, 'Informe um nome de exibição para o anexo.');
    // §3.3 — a mesma recusa do servidor, pelas mesmas expressões.
    if (/\d{11}|\d{3}\.?\d{3}\.?\d{3}-?\d{2}/.test(nome)
        || /\b(hiv|aids|soropositiv|cid[\s-]?\d|autis|esquizo|depress|transtorn|psiquiatr)/i.test(nome)) {
      return new aCasa.Recusa(400, 'O nome do arquivo não pode conter CPF, diagnóstico ou '
        + 'referência judicial. Use um nome neutro; o conteúdo fica protegido dentro do anexo.');
    }
    const varios: any[] = Array.isArray(b.anexos) ? b.anexos : [];
    if (!String(b.referencia ?? '').trim() && !String(b.conteudo ?? '').trim() && !varios.length) {
      return new aCasa.Recusa(400, 'Anexe o documento digitalizado, ou informe onde ele está: a '
        + 'pasta ou o link no Drive da instituição.');
    }
    if (tipo.exigeJustificativa && String(b.justificativa ?? '').trim().length < 15) {
      return new aCasa.Recusa(400,
        'Foto exige justificativa: para que ela é necessária e qual autorização a ampara.');
    }
    /* Até dez de uma vez (fase 233), com o mesmo tipo e o nome numerado, como no servidor. */
    if (varios.length) {
      const recusa = recusaDosAnexos(varios.map((a) => bytesDoBase64(String(a?.conteudo ?? ''))));
      if (recusa) return new aCasa.Recusa(400, recusa);
      const novos = varios.map((a, k) => {
        const c = String(a.conteudo ?? '');
        const exibicao = varios.length > 1 ? `${nome} (${k + 1} de ${varios.length})` : nome;
        return { id: aCasa.uid(), ocorrenciaId: o.id, tipo: tipo.cod, nome: exibicao, referencia: null,
          restrito: b.restrito ?? tipo.restritoPorPadrao, autor: aCasa.eu.fullName, arquivo: c,
          nomeDoArquivo: String(a.nomeArquivo ?? '').trim() || exibicao,
          mime: c.startsWith('JVBER') ? 'application/pdf' : c.startsWith('iVBOR') ? 'image/png' : 'image/jpeg' };
      });
      aCasa.ANEXOS = [...aCasa.ANEXOS, ...novos];
      return { id: novos[0].id, ids: novos.map((x) => x.id),
        aviso: `${novos.length === 1 ? 'Anexo guardado' : `${novos.length} anexos guardados`} no sistema. `
          + 'Quem abrir vê o documento, e a abertura fica registrada.' };
    }
    const conteudo = String(b.conteudo ?? '').trim();
    aCasa.ANEXOS = [...aCasa.ANEXOS, {
      id: aCasa.uid(), ocorrenciaId: o.id, tipo: tipo.cod, nome,
      referencia: conteudo ? null : String(b.referencia ?? '').trim(),
      restrito: b.restrito ?? tipo.restritoPorPadrao, autor: aCasa.eu.fullName,
      /* O protótipo guarda o base64 em memória, que é o que ele tem. O
         servidor guarda os bytes em `ARQUIVOS_DIR` e só a chave no banco. */
      arquivo: conteudo || null,
      nomeDoArquivo: conteudo ? (String(b.nomeArquivo ?? '').trim() || nome) : null,
      mime: conteudo ? 'application/pdf' : null,
    }];
    return { id: aCasa.ANEXOS[aCasa.ANEXOS.length - 1].id,
      aviso: conteudo
        ? 'Anexo guardado no sistema. Quem abrir vê o documento, e a abertura fica registrada.'
        : 'Anexo registrado por referência: o arquivo continua no Drive da instituição.' };
  }

  /*
   * Fala espontânea e sinais observados (§13.2), DEPOIS da abertura — que é
   * quando a criança fala de verdade. As mesmas três recusas do servidor:
   * vazio não registra, ocorrência fechada não recebe, e o registro é único.
   */
  if (seg[0] === 'incidents' && seg[2] === 'protected' && metodo === 'POST') {
    const o = aCasa.OCORRENCIAS.find((x) => x.id === seg[1]);
    if (!o) return new aCasa.Recusa(404, 'Ocorrência não encontrada, ou fora do seu alcance.');
    const fala = String(b.falaEspontanea ?? '').trim();
    const sinais = String(b.sinaisObservados ?? '').trim();
    if (!fala && !sinais) {
      return new aCasa.Recusa(400,
        'Escreva ao menos a fala espontânea ou os sinais observados. Este registro é um só por '
        + 'ocorrência, e depois de gravado não se reescreve.');
    }
    if (o.status === 'fechada') {
      return new aCasa.Recusa(400,
        'A ocorrência está fechada e a cópia documental dela já foi arquivada. Para acrescentar '
        + 'algo, peça a reabertura à equipe técnica. A reabertura fica registrada, e o que '
        + 'você escrever depois nasce datado do dia em que foi escrito.');
    }
    if (o.falaEspontanea || o.sinaisObservados) {
      // Não diz o que já está lá: quem não pode LER o conteúdo protegido não
      // fica sabendo o que ele diz por causa de uma recusa.
      return new aCasa.Recusa(400,
        'Esta ocorrência não recebe outro registro protegido: ele é único e não se reescreve. '
        + 'Escreva um relato em seu nome. Ele fica ao lado, com a sua assinatura e a sua hora, '
        + 'e ninguém o altera depois.');
    }
    o.falaEspontanea = fala || null;
    o.sinaisObservados = sinais || null;
    o.protegidoPor = aCasa.eu.fullName;
    o.protegidoPorCargo = aCasa.eu.role;
    o.protegidoEm = new Date().toISOString();
    return { ok: true, aviso: 'Registrado. Este conteúdo não aparece para colegas do plantão.' };
  }

  /* Contenção (§13.3): cinco campos obrigatórios, e nenhuma avaliação. */
  if (seg[0] === 'incidents' && seg[2] === 'restraint' && metodo === 'POST') {
    const o = aCasa.OCORRENCIAS.find((x) => x.id === seg[1]);
    if (!o) return new aCasa.Recusa(404, 'Ocorrência não encontrada.');
    if (aCasa.CONTENCOES[o.id]) {
      return new aCasa.Recusa(400, 'Esta contenção já foi registrada e não é reescrita.');
    }
    const obrigatorios: [string, string][] = [
      ['antecedentes', 'fatos antecedentes'], ['local', 'local'],
      ['presentes', 'pessoas presentes'], ['tentativasAnteriores', 'tentativas anteriores'],
      ['metodo', 'método utilizado'],
    ];
    const faltando = obrigatorios.filter(([k]) => !String(b[k] ?? '').trim());
    if (faltando.length) {
      return new aCasa.Recusa(400,
        'Registro de contenção exige: ' + faltando.map(([, l]) => l).join(', ') + '.');
    }
    aCasa.CONTENCOES[o.id] = { ...b, registradoPor: aCasa.eu.fullName, em: new Date().toISOString() };
    return { ok: true,
      aviso: 'Registrado. O sistema não avalia se a medida foi adequada — a análise é da '
        + 'equipe técnica.' };
  }

  /*
   * As rotas da comunicação externa. Ficam ANTES de `/incidents/:id`:
   * `['incidents','communications']` tem o mesmo tamanho de
   * `['incidents', id]` — palavra fixa primeiro, como no servidor.
   */
  if (rota === '/incidents/communications' && metodo === 'GET') {
    return aCasa.COMUNICACOES.map((c) => ({ ...c }));
  }

  if (rota === '/incidents/communications' && metodo === 'POST') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403,
        'A comunicação externa é registrada pela equipe técnica ou pela coordenação.');
    }
    if (!aCasa.ORGAOS_EXTERNOS.some((o) => o.cod === String(b.orgao ?? ''))) {
      return new aCasa.Recusa(400, 'Órgão inválido.');
    }
    if (!aCasa.CANAIS_EXTERNOS.some((c) => c.cod === String(b.canal ?? ''))) {
      return new aCasa.Recusa(400, 'Canal inválido.');
    }
    if (String(b.resumo ?? '').trim().length < 20) {
      return new aCasa.Recusa(400, 'Descreva o teor da comunicação (mínimo 20 caracteres).');
    }
    if (!String(b.destinatarioFuncional ?? '').trim()) {
      return new aCasa.Recusa(400,
        'Informe o destinatário funcional (o cargo ou setor), não o nome de uma pessoa.');
    }
    const nova: ComunicacaoMock = {
      id: aCasa.uid(), orgao: String(b.orgao), canal: String(b.canal),
      destinatarioFuncional: String(b.destinatarioFuncional).trim(),
      status: 'rascunho', resumo: String(b.resumo).trim(),
      quando: String(b.quando ?? new Date().toISOString()),
      aprovadaEm: null, entregueEm: null,
      ocorrenciaId: b.incidentId ? String(b.incidentId) : null,
      responsavel: aCasa.eu.fullName, autorId: aCasa.eu.id,
    };
    aCasa.COMUNICACOES = [nova, ...aCasa.COMUNICACOES];
    return { id: nova.id, status: 'rascunho',
      aviso: 'Registrada como rascunho. O sistema NÃO envia nada para fora: depois de revisada '
        + 'e aprovada, a entrega é feita por uma pessoa e registrada aqui.' };
  }

  if (seg[0] === 'incidents' && seg[1] === 'communications' && seg[3] === 'submit') {
    const c = aCasa.COMUNICACOES.find((x) => x.id === seg[2]);
    if (!c) return new aCasa.Recusa(404, 'Comunicação não encontrada.');
    if (c.status !== 'rascunho') {
      return new aCasa.Recusa(400, 'Transição não permitida a partir do estado atual.');
    }
    c.status = 'em_revisao';
    return { status: 'em_revisao', aviso: 'Enviada para revisão interna.' };
  }

  if (seg[0] === 'incidents' && seg[1] === 'communications' && seg[3] === 'approve') {
    const c = aCasa.COMUNICACOES.find((x) => x.id === seg[2]);
    if (!c) return new aCasa.Recusa(404, 'Comunicação não encontrada.');
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403,
        'A aprovação cabe à equipe técnica, à coordenação ou ao Gestor Geral.');
    }
    // Padrão protetivo: quem redigiu não aprova. Uma comunicação ao Conselho
    // Tutelar aprovada pelo próprio autor não passou por revisão nenhuma.
    if (c.autorId === aCasa.eu.id) {
      return new aCasa.Recusa(400, 'Quem redigiu a comunicação não pode aprová-la. A aprovação é de '
        + 'outra pessoa da equipe técnica, da coordenação ou do Gestor Geral.');
    }
    if (!['rascunho', 'em_revisao'].includes(c.status)) {
      return new aCasa.Recusa(400, 'Só se aprova comunicação em rascunho ou em revisão.');
    }
    c.status = 'aprovado'; c.aprovadaEm = new Date().toISOString();
    return { status: 'aprovado',
      aviso: 'Aprovada. O documento pode ser gerado e entregue por uma pessoa — o sistema não '
        + 'realiza o envio.' };
  }

  if (seg[0] === 'incidents' && seg[1] === 'communications' && seg[3] === 'delivery') {
    const c = aCasa.COMUNICACOES.find((x) => x.id === seg[2]);
    if (!c) return new aCasa.Recusa(404, 'Comunicação não encontrada.');
    if (c.status !== 'aprovado') {
      return new aCasa.Recusa(400, 'A entrega só é registrada depois da aprovação.');
    }
    c.status = 'entregue_manualmente';
    c.entregueEm = String(b.quando ?? new Date().toISOString());
    return { status: 'entregue_manualmente',
      aviso: 'Entrega registrada, com responsável e horário.' };
  }

  if (rota === '/incidents/catalog') {
    return {
      categorias: aCasa.CATEGORIAS_OCORRENCIA.map((c) => ({
        code: c.cod, label: c.label, revisaoTecnica: c.exigeRevisao, restrito: c.restrita,
      })),
      orgaos: aCasa.ORGAOS_EXTERNOS, canais: aCasa.CANAIS_EXTERNOS, tiposAnexo: aCasa.TIPOS_ANEXO,
      avisoAnexo: 'O sistema não guarda o arquivo: guarda a REFERÊNCIA dele no Drive da '
        + 'instituição, o nome neutro e quem pode abrir. Nome de arquivo nunca leva CPF, '
        + 'diagnóstico nem conteúdo judicial (§3.3), e abrir um anexo restrito exige dizer '
        + 'para quê — a abertura fica registrada com o seu nome.',
      aviso: 'O registro nunca deve atrasar proteção imediata, atendimento de saúde ou o '
        + 'protocolo institucional. Abra a ocorrência com o mínimo e complete depois.',
      avisoComunicacao: 'O sistema NÃO envia nada para fora. Ele registra o que foi redigido, '
        + 'quem revisou, quem aprovou e quem entregou — a entrega é sempre de uma pessoa.',
    };
  }

  /** Lista MAGRA, como a do servidor: nada de fato, medidas ou fala espontânea. */
  if (rota === '/incidents' && metodo === 'GET') {
    return aCasa.OCORRENCIAS.map((o) => {
      const cat = aCasa.CATEGORIAS_OCORRENCIA.find((c) => c.cod === o.categoria)!;
      return {
        id: o.id, categoria: cat.label, codigoCategoria: cat.cod,
        quando: o.quando ?? o.abertaEm, status: o.status,
        nivelAcesso: cat.restrita ? 'restrito' : 'equipe',
        revisaoTecnicaObrigatoria: cat.exigeRevisao,
        prazo: null, abertaPor: o.abertaPor,
        acolhidos: o.personId ? 1 : 0,
        anexos: aCasa.ANEXOS.filter((a) => a.ocorrenciaId === o.id).length,
      };
    });
  }

  /** Detalhe: é AQUI que a política decide o que devolver. */
  if (seg[0] === 'incidents' && seg.length === 2 && metodo === 'GET') {
    const o = aCasa.OCORRENCIAS.find((x) => x.id === seg[1]);
    if (!o) return new aCasa.Recusa(404, 'Ocorrência não encontrada, ou fora do seu alcance.');
    const cat = aCasa.CATEGORIAS_OCORRENCIA.find((c) => c.cod === o.categoria)!;
    const tecnica = ['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role);
    // Conteúdo protegido não é escondido na tela: NÃO É DEVOLVIDO.
    /*
     * A política real é `author_id = app_current_user()` — quem ESCREVEU lê o
     * que escreveu. Aqui o "Ver como" troca o cargo e mantém a pessoa, então
     * comparar só o nome faria toda troca de cargo continuar lendo o registro
     * protegido, e a demonstração mentiria justamente sobre a política mais
     * estreita do sistema. No protótipo, portanto, "a mesma pessoa" é o mesmo
     * nome NO MESMO cargo.
     */
    const souAutorDoProtegido = o.protegidoPor === aCasa.eu.fullName
      && o.protegidoPorCargo === aCasa.eu.role;
    /*
     * O LÍDER DIURNO ENTROU NA FASE 144 (decisão da Fundação de 22/09) — a mesma
     * lista da política `iprot_select`. A assimetria que existia era real: o
     * RELATO restrito o incluía desde a 0730 e o BLOCO PROTEGIDO não.
     *
     * A SÍNTESE técnica continua fora dele (`tecnica`), e é outra coisa: ela é a
     * leitura que a equipe técnica faz do caso, não o registro do que houve.
     */
    const podeProtegido = tecnica || souAutorDoProtegido
      || aCasa.eu.role === 'lider_diurno'
      || (aCasa.eu.role === 'enfermagem' && /saude|medicamento/.test(cat.cod));
    return {
      id: o.id, casaId: 'AI3', categoria: cat.label, codigoCategoria: cat.cod,
      quando: o.quando ?? o.abertaEm, atividade: null,
      /* Quem registrou e quando (fase 310): o fato aparece com o nome e a hora do registro. */
      abertaPor: o.abertaPor, registradaEm: o.abertaEm,
      fato: o.fato, presentes: o.presentes ?? null, medidasImediatas: o.medidas,
      saude: /saude|medicamento/.test(cat.cod), medicamento: cat.cod === 'erro_medicamento',
      contatos: o.contatos ?? null, pendencias: o.pendencias ?? null, prazo: null,
      status: o.status, nivelAcesso: cat.restrita ? 'restrito' : 'equipe',
      revisaoTecnicaObrigatoria: cat.exigeRevisao,
      acolhidos: o.personId
        ? [{ id: o.personId, nome: aCasa.kid(o.personId)?.nome ?? '(fora do seu alcance)', visivel: true }]
        : [],
      protegido: podeProtegido && (o.falaEspontanea || o.sinaisObservados)
        ? { falaEspontanea: o.falaEspontanea, sinaisObservados: o.sinaisObservados ?? null,
            registradoEm: o.protegidoEm ?? o.abertaEm }
        : null,
      /* A frase nomeava dois cargos e envelheceu na 144: quem lê o aviso precisa
         saber a quem pedir (regra 14 — é a frase do servidor). */
      avisoProtegido: podeProtegido ? null
        : 'Fala espontânea e sinais observados, quando existem, são acessíveis a quem os '
          + 'escreveu, à equipe técnica, à coordenação e ao Líder Diurno da casa — e à '
          + 'Enfermagem quando o registro é de saúde.',
      contencao: aCasa.CONTENCOES[o.id] ?? null,
      sinteses: tecnica ? o.sinteses : [],
      relatos: aCasa.relatosDe('incident', o.id),
      avisoAnaliseTecnica: tecnica ? null
        : 'Sínteses técnicas e comunicações externas, quando existem, são acessíveis à '
          + 'equipe técnica e à coordenação.',
      anexos: aCasa.ANEXOS.filter((a) => a.ocorrenciaId === o.id).map((a) => ({
        id: a.id, tipo: a.tipo, nome: a.nome, restrito: a.restrito, autor: a.autor,
        /* A tela escreve "no sistema" ou "no Drive" ANTES do clique. */
        temArquivo: !!a.arquivo, nomeDoArquivo: a.nomeDoArquivo ?? null,
      })),
      comunicacoesExternas: aCasa.COMUNICACOES
        .filter((c) => c.ocorrenciaId === o.id)
        .map((c) => ({ id: c.id, orgao: c.orgao, canal: c.canal, status: c.status })),
    };
  }

  if (rota === '/incidents' && metodo === 'POST') {
    const opIdOc = String(b.__clientOpId ?? b.clientOpId ?? '');
    if (opIdOc && aCasa.OCORRENCIAS.some((o: any) => o.clientOpId === opIdOc && o.abertaPor === aCasa.eu.fullName)) {
      return { duplicada: true, aviso: 'Esta ocorrência já estava registrada.' };
    }
    if (!['educador', 'lider_diurno', 'lider_noturno_geral', 'equipe_tecnica', 'coordenador', 'enfermagem'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Quem registra ocorrência é a equipe da casa.');
    }
    const cat = aCasa.CATEGORIAS_OCORRENCIA.find((c) => c.cod === b.categoria);
    if (!cat) return new aCasa.Recusa(400, 'Categoria inválida.');
    if (String(b.fato ?? '').trim().length < 15) {
      return new aCasa.Recusa(400, 'Descreva o fato objetivamente: o que aconteceu, onde e quando. '
        + 'Sem interpretação e sem juízo sobre a pessoa.');
    }
    if (!b.quando) return new aCasa.Recusa(400, 'Informe a data e a hora do fato.');
    if (new Date(String(b.quando)).getTime() > Date.now() + 5 * 60_000) {
      return new aCasa.Recusa(400, 'A hora do fato ainda não chegou. Confira o dia e a hora.');
    }
    const avisados = ['Líder Diurno', 'equipe técnica', 'coordenação']
      .concat(/saude|medicamento/.test(String(b.categoria)) ? ['Enfermagem'] : []);
    const acolhidos: string[] = Array.isArray(b.acolhidos) ? b.acolhidos : [];
    const nova: Ocorrencia = {
      id: aCasa.uid(), categoria: cat.cod, personId: acolhidos[0] ?? null,
      fato: String(b.fato), medidas: String(b.medidasImediatas ?? ''),
      falaEspontanea: cat.restrita ? (String(b.falaEspontanea ?? '').trim() || null) : null,
      protegidoPor: aCasa.eu.fullName, protegidoPorCargo: aCasa.eu.role,
      protegidoEm: new Date().toISOString(),
      abertaPor: aCasa.eu.fullName, abertaEm: new Date().toISOString(), quando: String(b.quando),
      presentes: String(b.presentes ?? '').trim() || null,
      contatos: String(b.contatos ?? '').trim() || null,
      pendencias: String(b.pendencias ?? '').trim() || null,
      status: 'aberta', avisados, sinteses: [],
      ...(opIdOc ? { clientOpId: opIdOc } : {}), ...(b.__daFila === true ? { semSinal: true } : {}),
    } as Ocorrencia;
    aCasa.OCORRENCIAS = [nova, ...aCasa.OCORRENCIAS];
    return { id: nova.id, avisados, exigeRevisao: cat.exigeRevisao,
      aviso: (cat.exigeRevisao
        ? 'Ocorrência aberta. Encerrada a etapa operacional, ela AGUARDA revisão técnica — '
          + 'não se encerra sozinha.'
        : 'Ocorrência aberta e em acompanhamento. Ela não se encerra sozinha.')
        + ` Avisados agora: ${avisados.join(', ')}. O Gestor Geral não recebe automaticamente: `
        + 'quem escalona é a equipe técnica ou a coordenação.' };
  }

  /** Síntese: registro NOVO, ao lado. Nunca reescreve relato nenhum. */
  if (seg[0] === 'incidents' && seg[2] === 'synthesis' && metodo === 'POST') {
    const o = aCasa.OCORRENCIAS.find((x) => x.id === seg[1]);
    if (!o) return new aCasa.Recusa(404, 'Não encontrado.');
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'A síntese cabe à equipe técnica e à coordenação.');
    }
    if (String(b.texto ?? '').trim().length < 20) {
      return new aCasa.Recusa(400, 'A síntese precisa de conteúdo (mínimo 20 caracteres).');
    }
    o.sinteses = [...o.sinteses, { id: aCasa.uid(), autor: aCasa.eu.fullName,
      texto: String(b.texto), quando: new Date().toISOString() }];
    return { ok: true, aviso: 'Síntese gravada. Nenhum relato original foi alterado ou apagado.' };
  }

  if (seg[0] === 'incidents' && seg[2] === 'operational-close' && metodo === 'POST') {
    const o = aCasa.OCORRENCIAS.find((x) => x.id === seg[1]);
    if (!o) return new aCasa.Recusa(404, 'Ocorrência não encontrada.');
    if (o.status === 'fechada') return new aCasa.Recusa(400, 'Esta ocorrência já está fechada.');
    if (['encerrada_operacional', 'aguardando_revisao_tecnica'].includes(o.status)) {
      return new aCasa.Recusa(400, 'A etapa operacional desta ocorrência já foi encerrada.');
    }
    if (!['lider_diurno', 'lider_noturno_geral', 'equipe_tecnica', 'coordenador', 'gestor_geral']
        .includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'O encerramento da etapa operacional cabe ao líder responsável, '
        + 'à equipe técnica ou à coordenação.');
    }
    const cat = aCasa.CATEGORIAS_OCORRENCIA.find((c) => c.cod === o.categoria)!;
    o.status = cat.exigeRevisao ? 'aguardando_revisao_tecnica' : 'encerrada_operacional';
    return { status: o.status,
      aviso: cat.exigeRevisao
        ? 'Etapa operacional encerrada. A ocorrência permanece AGUARDANDO REVISÃO TÉCNICA — '
          + 'ela não está fechada.'
        : 'Etapa operacional encerrada.' };
  }

  /** Fechar e reabrir: a MESMA rota, decisões opostas — como no servidor. */
  if (seg[0] === 'incidents' && seg[2] === 'review' && metodo === 'POST') {
    const o = aCasa.OCORRENCIAS.find((x) => x.id === seg[1]);
    if (!o) return new aCasa.Recusa(404, 'Ocorrência não encontrada.');
    const decisao = String(b.decisao ?? '');
    if (!['validar', 'reabrir'].includes(decisao)) {
      return new aCasa.Recusa(400, 'Decisão deve ser "validar" ou "reabrir".');
    }
    if (!['equipe_tecnica', 'coordenador'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'A validação técnica cabe à equipe técnica e à coordenação.');
    }
    if (decisao === 'reabrir') {
      if (!['fechada', 'encerrada_operacional', 'aguardando_revisao_tecnica'].includes(o.status)) {
        return new aCasa.Recusa(400, 'Só se reabre uma ocorrência encerrada ou fechada.');
      }
      o.status = 'reaberta';
      return { status: 'reaberta', aviso: 'Reaberta, com histórico preservado.' };
    }
    if (o.status === 'fechada') return new aCasa.Recusa(400, 'Esta ocorrência já está fechada.');
    if (!['aguardando_revisao_tecnica', 'encerrada_operacional'].includes(o.status)) {
      return new aCasa.Recusa(400, 'A revisão técnica vem depois do encerramento da etapa '
        + 'operacional. O líder responsável precisa encerrá-la primeiro.');
    }
    const cat = aCasa.CATEGORIAS_OCORRENCIA.find((c) => c.cod === o.categoria)!;
    const grave = /saude|medicamento/.test(cat.cod)
      || ['contencao', 'violencia_ou_suspeita'].includes(cat.cod);
    if (grave && o.sinteses.length === 0) {
      return new aCasa.Recusa(400, 'Registre a síntese técnica antes de fechar. Em caso de saúde, '
        + 'medicamento, contenção ou violência, o fechamento precisa dizer a que se chegou.');
    }
    o.status = 'fechada';
    aCasa.enfileirarCopia('ocorrencia', 'incident', o.id);
    return { status: 'fechada',
      aviso: 'Fechada após validação técnica. O histórico permanece consultável e pode ser reaberto.' };
  }
  return SEGUE;
}
