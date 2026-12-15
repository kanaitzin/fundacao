/*
 * O SERVIDOR DE MENTIRA DE UMA CASA: os acompanhamentos, os relatórios e o arquivo documental.
 *
 * Estas rotas moravam no `responder` do `mock-casa.ts` e vieram para cá na fase 384, só
 * mudando de lugar: cada bloco na mesma ordem, com as mesmas frases. O estado da casa é o
 * `aCasa` (`Casa`), que a fábrica monta; o que não for deste assunto devolve `SEGUE`, e o
 * `responder` pergunta ao arquivo seguinte, na ordem de sempre.
 */
import { cargoNoDocumento, nomeDoArquivo as nomeDaFolha } from '../../../backend/src/kernel/documentos/folha';
import { folhaDosCombinados } from '../../../backend/src/modules/alignments/combinados-folha';
import { folhaDaOcorrencia } from '../../../backend/src/modules/incidents/ocorrencia-folha';
import { folhaDaGrade } from '../../../backend/src/modules/medications/grade-folha';
import { folhaDeSaude } from '../../../backend/src/modules/nursing/saude-folha';
import { TIPOS_DE_VIVENCIA } from '../../../backend/src/modules/people/dossie-exigido';
import { folhaDasVivencias, fotosForaPeloCargo, incluiTodasAsFotos, vivenciasEscolhidas } from '../../../backend/src/modules/people/vivencias-folha';
import { MAXIMO_DE_RETIRADOS, PARTES_DO_INDIVIDUAL, QUEM_GERA_A_HISTORIA, QUEM_LE_O_ATENDIMENTO_TECNICO, TIPOS_DA_HISTORIA } from '../../../backend/src/modules/reports/rotulos-dos-registros';
import { folhaDeTransicao, folhaDoLivroDaVida, QUEM_PREPARA_A_SAIDA, ROTULO_DA_VIVENCIA } from '../../../backend/src/modules/reports/saida-folha';
import { folhaDaAta } from '../../../backend/src/modules/shifts/ata-folha';
import { SECOES_ATA } from '../../../backend/src/modules/shifts/ata-secoes';
import { nomeDeArquivo } from '../docx';
import { timbreEmBytes } from '../timbre';
import type { Casa } from '../mock-casa';
import { SEGUE } from './segue';
import type { Acompanhamento, DocumentoMock, Relatorio } from './tipos';

export function rotasAcompanhamentosERelatorios(aCasa: Casa, rota: string, seg: string[], q: URLSearchParams,
                   b: any, metodo: string): unknown {
  // ---- acompanhamentos e relatórios
  if (rota === '/followups/axes') return aCasa.EIXOS;
  if (rota === '/followups' && metodo === 'GET') {
    return aCasa.ACOMPANHAMENTOS.map((f) => ({
      ...f, acolhido: aCasa.kid(f.personId)?.nome ?? '—',
      proprio: f.redator === aCasa.eu.fullName,
      podeAprovar: ['coordenador', 'gestor_geral'].includes(aCasa.eu.role),
    }));
  }
  /**
   * `GET /followups/:id/sources` — o que PODE virar fonte (fase 134).
   *
   * Palavra fixa depois do `:id`, e por isso vem ANTES dos ramos que tratam
   * `followups/:id` — palavra literal caindo num `:param` é falha silenciosa.
   */
  if (seg[0] === 'followups' && seg[2] === 'sources' && metodo === 'GET') {
    const f = aCasa.ACOMPANHAMENTOS.find((x) => x.id === seg[1]);
    if (!f) return new aCasa.Recusa(404, 'Acompanhamento não encontrado.');
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Somente equipe técnica e coordenação redigem acompanhamentos.');
    }
    const tipo = q.get('tipo');
    const candidatos = (aCasa.FONTES_CANDIDATAS[f.id] ?? [])
      .filter((c) => !tipo || c.tipo === tipo)
      .map((c) => ({ ...c,
        jaEscolhida: aCasa.FONTES_ESCOLHIDAS.some((e) =>
          e.followupId === f.id && e.entidade === c.entidade && e.id === c.id) }))
      .sort((a, x) => (a.quando < x.quando ? 1 : -1));
    return {
      periodo: { de: null, ate: null },
      aberto: f.situacao !== 'aprovado',
      tipos: [
        { cod: 'atividade', label: 'Linha do tempo' },
        { cod: 'ocorrencia', label: 'Ocorrências' },
        { cod: 'saude', label: 'Evoluções de saúde' },
        { cod: 'atendimento_tecnico', label: 'Atendimentos da equipe técnica' },
      ],
      candidatos,
      aviso: 'O acompanhamento guarda a REFERÊNCIA ao registro, nunca a cópia. '
        + 'O conteúdo de ocorrência restrita não aparece aqui: esta folha se imprime, '
        + 'e quem precisa lê na tela da ocorrência, onde cada abertura fica registrada.',
    };
  }

  /** `POST /followups/:id/sources` — a escolha humana, guardada por referência. */
  if (seg[0] === 'followups' && seg[2] === 'sources' && metodo === 'POST') {
    const f = aCasa.ACOMPANHAMENTOS.find((x) => x.id === seg[1]);
    if (!f) return new aCasa.Recusa(404, 'Acompanhamento não encontrado.');
    if (f.situacao === 'aprovado') {
      return new aCasa.Recusa(409, 'Acompanhamento aprovado não recebe fonte nova. Corrigir cria a '
        + 'versão seguinte. A aprovada continua sendo o retrato daquele momento.');
    }
    if (!b.entidade || !b.entityId) {
      return new aCasa.Recusa(400, 'Informe a fonte que está sendo escolhida.');
    }
    const ja = aCasa.FONTES_ESCOLHIDAS.some((e) => e.followupId === f.id
      && e.entidade === b.entidade && e.id === b.entityId);
    if (!ja) {
      aCasa.FONTES_ESCOLHIDAS.push({ followupId: f.id, entidade: String(b.entidade),
        id: String(b.entityId) });
    }
    return { escolhida: true,
      aviso: b.classificacao === 'restrito'
        ? 'Fonte restrita: o acompanhamento guarda a referência, não a narrativa. Copiar o '
          + 'texto é decisão sua, feita à mão.'
        : null };
  }

  if (rota === '/followups/generate') {
    /* Sem a casa, o servidor recusa (fase 173): o botão mandava corpo vazio,
       o protótipo aceitava e o sistema de verdade não criava nada. */
    if (!b.houseId) return new aCasa.Recusa(400, 'Informe a casa dos acompanhamentos.');
    return { criadas: 0, aviso: 'Pendências da semana e do mês criadas para os acolhidos '
      + 'ativos. Os eixos nascem vazios: a automação cria a pendência e nunca escreve a '
      + 'avaliação — o texto é de quem acompanha o caso.' };
  }
  /**
   * Rascunho e envio são DOIS atos, como no servidor: `draft` recebe os eixos
   * direto no corpo e `submit` é a decisão de entregar para aprovação. A tela
   * mandava tudo junto para `/save`, que não existe.
   */
  if (seg[0] === 'followups' && seg[2] === 'draft' && metodo === 'POST') {
    const f = aCasa.ACOMPANHAMENTOS.find((x) => x.id === seg[1]);
    if (!f) return new aCasa.Recusa(404, 'Acompanhamento não encontrado.');
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Somente equipe técnica e coordenação redigem acompanhamentos.');
    }
    if (f.situacao === 'aprovado') {
      return new aCasa.Recusa(400, 'Acompanhamento aprovado não se edita. Corrigir cria a versão '
        + 'seguinte, que precisa de nova aprovação, e a anterior continua legível.');
    }
    const eixos = b as Record<string, string>;
    if (!Object.keys(eixos).length) return new aCasa.Recusa(400, 'Nenhum eixo informado.');
    f.eixos = eixos;
    f.redator = aCasa.eu.fullName;
    f.situacao = 'rascunho';
    f.historico = [...f.historico, { id: aCasa.uid(), quem: aCasa.eu.fullName, acao: 'rascunho salvo',
      em: new Date().toISOString(), nota: null }];
    return { ok: true, aviso: 'Rascunho salvo. Ninguém além de você o lê enquanto não for enviado.' };
  }

  if (seg[0] === 'followups' && seg[2] === 'submit' && metodo === 'POST') {
    const f = aCasa.ACOMPANHAMENTOS.find((x) => x.id === seg[1]);
    if (!f) return new aCasa.Recusa(404, 'Acompanhamento não encontrado.');
    const vazios = aCasa.EIXOS.filter((e) => !String(f.eixos[e.cod] ?? '').trim());
    if (vazios.length) {
      return new aCasa.Recusa(400, `Faltam eixos: ${vazios.map((e) => e.label).join('; ')}. `
        + 'Os eixos são obrigatórios. O que não foi observado se escreve como não observado, '
        + 'não se deixa em branco.');
    }
    f.situacao = 'em_aprovacao'; f.devolucao = null;
    f.historico = [...f.historico, { id: aCasa.uid(), quem: aCasa.eu.fullName,
      acao: 'enviado para aprovação', em: new Date().toISOString(), nota: null }];
    return { ok: true, aviso: 'Enviado para aprovação, com o seu nome como quem redigiu.' };
  }
  if (seg[0] === 'followups' && seg[2] === 'approve') {
    const f = aCasa.ACOMPANHAMENTOS.find((x) => x.id === seg[1]);
    if (!f) return new aCasa.Recusa(404, 'Não encontrado.');
    if (!['coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Aprovar acompanhamento é da coordenação.');
    }
    if (f.redator === aCasa.eu.fullName) {
      return new aCasa.Recusa(400, 'Você redigiu este acompanhamento. Revisão feita pelo próprio '
        + 'autor não é revisão.');
    }
    f.situacao = 'aprovado'; f.aprovador = aCasa.eu.fullName;
    f.historico = [...f.historico, { id: aCasa.uid(), quem: aCasa.eu.fullName, acao: 'aprovado',
      em: new Date().toISOString(), nota: String(b.nota ?? '') || null }];
    aCasa.ARQUIVO = [{ id: aCasa.uid(), categoria: 'Acompanhamento',
      caminho: `ACOLHIMENTO/${aCasa.CASA.code}/2026/08/acompanhamento`,
      arquivo: `acompanhamento_${aCasa.HOJE}_${aCasa.uid()}_V${f.versao}.pdf`, estado: 'aguardando',
      restrito: false, tentativas: 0, erro: null, fechadoEm: new Date().toISOString() },
      ...aCasa.ARQUIVO];
    return { ok: true, aviso: 'Aprovado. Esta versão virou o retrato daquele momento: não se '
      + 'edita mais, e a cópia documental entrou na fila do arquivo.' };
  }
  /*
   * `/followups/:id/return` — a devolução com motivo (fase 181, decisão de
   * 30/09). As mesmas recusas do servidor: só quem aprova, nunca o próprio
   * texto, só o que aguarda aprovação, motivo de 15 caracteres.
   */
  if (seg[0] === 'followups' && seg[2] === 'return' && metodo === 'POST') {
    const f = aCasa.ACOMPANHAMENTOS.find((x) => x.id === seg[1]);
    if (!f) return new aCasa.Recusa(404, 'Acompanhamento não encontrado.');
    if (!['coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Devolver para correção é de quem aprova: a coordenação e o Gestor Geral.');
    }
    if (f.situacao !== 'em_aprovacao') return new aCasa.Recusa(409, 'Este acompanhamento não está aguardando aprovação.');
    if (f.redator === aCasa.eu.fullName) return new aCasa.Recusa(403, 'Quem redigiu não devolve o próprio texto.');
    const motivo = String(b.motivo ?? '').trim();
    if (motivo.length < 15) {
      return new aCasa.Recusa(400, 'Escreva o que precisa ser corrigido (mínimo 15 caracteres). É o que quem redigiu vai ler.');
    }
    const em = new Date().toISOString();
    f.devolucoes = [...(f.devolucoes ?? []), { id: aCasa.uid(), quem: aCasa.eu.fullName, em, motivo,
      eixos: { saude: f.eixos.saude ?? null, escola: f.eixos.escola ?? null,
               convivencia: f.eixos.convivencia ?? null, familia: f.eixos.familia ?? null } }];
    f.situacao = 'rascunho'; f.devolucao = motivo;
    f.historico = [...f.historico, { id: aCasa.uid(), quem: aCasa.eu.fullName, acao: 'devolvido para correção', em, nota: motivo }];
    return { situacao: 'rascunho', aviso: 'Devolvido para correção. Quem redigiu foi avisado, e a versão '
      + 'devolvida fica guardada no histórico, como estava.' };
  }
  if (seg[0] === 'followups' && seg.length === 2 && metodo === 'GET') {
    const f = aCasa.ACOMPANHAMENTOS.find((x) => x.id === seg[1]);
    if (!f) return new aCasa.Recusa(404, 'Acompanhamento não encontrado.');
    return { ...f, acolhido: aCasa.kid(f.personId)?.nome ?? '—', devolucoes: f.devolucoes ?? [] };
  }
  if (seg[0] === 'followups' && seg[2] === 'amend' && metodo === 'POST') {
    const f = aCasa.ACOMPANHAMENTOS.find((x) => x.id === seg[1]);
    if (!f) return new aCasa.Recusa(404, 'Não encontrado.');
    if (String(b.motivo ?? '').trim().length < 10) {
      return new aCasa.Recusa(400, 'Diga o que está sendo corrigido e por quê.');
    }
    const nova: Acompanhamento = {
      ...f, id: aCasa.uid(), versao: f.versao + 1, situacao: 'rascunho',
      aprovador: null, redator: aCasa.eu.fullName, devolucao: null,
      historico: [{ id: aCasa.uid(), quem: aCasa.eu.fullName,
        acao: `nova versão a partir da V${f.versao}`, em: new Date().toISOString(),
        nota: b.motivo }],
    };
    aCasa.ACOMPANHAMENTOS = [nova, ...aCasa.ACOMPANHAMENTOS];
    return { ok: true, aviso: `Criada a versão ${nova.versao}, que precisa de nova aprovação. `
      + `A V${f.versao} continua legível exatamente como foi aprovada.` };
  }
  /* A prévia da história (fase 369): as mesmas recusas do servidor. */
  if (rota === '/reports/historia/previa' && metodo === 'POST') {
    if (!QUEM_GERA_A_HISTORIA.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'A história da criança é da equipe técnica, da coordenação e da gestão.');
    }
    const k = aCasa.kid(String(b.personId ?? ''));
    if (!k) return new aCasa.Recusa(404, 'Acolhido não encontrado, ou fora do seu alcance.');
    const todos = aCasa.registrosDaHistoriaMock(k.id);
    const desde = aCasa.ACOLHIMENTOS[k.id]?.ingressoEm?.slice(0, 10) ?? todos[0]?.dia ?? aCasa.HOJE;
    const de = typeof b.de === 'string' && b.de ? b.de : desde;
    const ate = typeof b.ate === 'string' && b.ate ? b.ate : aCasa.HOJE;
    if (de > ate) return new aCasa.Recusa(400, 'A data inicial vem depois da final.');
    const regs = todos.filter((x) => x.dia >= de && x.dia <= ate);
    return {
      acolhido: k.nome, de, ate, desdeOAcolhimento: desde,
      tipos: TIPOS_DA_HISTORIA.map((t) => ({ ...t, quantos: regs.filter((x) => x.tipo === t.cod).length })),
      registros: regs.map((x) => ({ chave: x.chave, tipo: x.tipo, dia: x.dia, hora: x.hora, titulo: x.titulo,
        por: x.por, resumo: x.texto.length > 220 ? `${x.texto.slice(0, 217).trimEnd()}…` : x.texto })),
    };
  }
  if (rota === '/reports/kinds') {
    // Mesma lista do servidor, com o mesmo filtro por cargo: quem não pode
    // ver dado bancário não recebe o tipo de benefícios.
    const podeBanco = ['coordenador', 'gestor_geral'].includes(aCasa.eu.role);
    return [
      { cod: 'diario', label: 'Diário', escopo: 'casa' },
      { cod: 'semanal', label: 'Semanal', escopo: 'pessoa' },
      { cod: 'mensal', label: 'Mensal', escopo: 'pessoa' },
      { cod: 'periodo', label: 'Período personalizado', escopo: 'casa' },
      { cod: 'individual', label: 'Individual completo', escopo: 'pessoa',
        partes: PARTES_DO_INDIVIDUAL.filter((x) => x !== 'Atendimentos da equipe técnica'
          || QUEM_LE_O_ATENDIMENTO_TECNICO.includes(aCasa.eu.role)) },
      ...(QUEM_GERA_A_HISTORIA.includes(aCasa.eu.role)
        ? [{ cod: 'historia', label: 'História da criança em ordem de data', escopo: 'pessoa',
             tiposDaHistoria: TIPOS_DA_HISTORIA }] : []),
      { cod: 'desenvolvimento', label: 'Desenvolvimento da criança na casa', escopo: 'pessoa' },
      { cod: 'ocorrencias', label: 'Ocorrências', escopo: 'casa' },
      { cod: 'alimentacao', label: 'Alimentação e restrições', escopo: 'casa' },
      { cod: 'saude', label: 'Evolução e Resumo de Saúde', escopo: 'pessoa' },
      { cod: 'judiciario', label: 'Judiciário', escopo: 'pessoa', exigeAprovacao: true },
      { cod: 'audiencia', label: 'Audiência concentrada', escopo: 'pessoa', exigeAprovacao: true },
      { cod: 'mensal_da_casa', label: 'Mensal da casa', escopo: 'casa', exigeAprovacao: true },
      ...(podeBanco
        ? [{ cod: 'beneficios', label: 'Benefícios e dados bancários', escopo: 'pessoa' }]
        : []),
    ];
  }
  if (rota === '/reports' && metodo === 'POST') {
    /* As mesmas recusas do servidor (fase 331): o protótipo aceitava sem a casa e com a
       finalidade curta, e o relatório só falhava no sistema de verdade. */
    if (String(b.finalidade ?? '').trim().length < 10) {
      return new aCasa.Recusa(400, 'Descreva a finalidade do relatório (mínimo 10 caracteres). Ela fica no documento e no registro de exportação.');
    }
    if (!b.personId && !b.houseId) return new aCasa.Recusa(400, 'Este relatório é da casa: informe a unidade.');
    const cod = String(b.kind ?? '');
    const partes = b.partes === undefined || b.partes === null ? null
      : (Array.isArray(b.partes) ? [...new Set((b.partes as unknown[]).map((x) => String(x)))] : []);
    if (cod === 'historia' && !QUEM_GERA_A_HISTORIA.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'A história da criança é da equipe técnica, da coordenação e da gestão.');
    }
    const listaDasPartes: readonly string[] = cod === 'historia'
      ? TIPOS_DA_HISTORIA.map((t) => t.cod) : PARTES_DO_INDIVIDUAL;
    if (partes && (!['individual', 'historia'].includes(cod) || !partes.length
        || partes.some((x) => !listaDasPartes.includes(x)))) {
      return new aCasa.Recusa(400, 'Escolha ao menos uma das partes do relatório.');
    }
    const retirados = b.retirados === undefined || b.retirados === null ? null
      : (Array.isArray(b.retirados) && cod === 'historia' && b.retirados.length <= MAXIMO_DE_RETIRADOS
          && (b.retirados as unknown[]).every((x) => typeof x === 'string' && x.length <= 120)
        ? [...new Set(b.retirados as string[])] : 'invalido' as const);
    if (retirados === 'invalido') {
      return new aCasa.Recusa(400, 'A lista dos registros retirados não veio inteira. Abra a prévia de novo.');
    }
    const acolhido = b.personId ? aCasa.kid(String(b.personId))?.nome ?? null : null;
    const novo: Relatorio = {
      id: `rel-${Date.now()}`,
      tipo: aCasa.TIPOS_RELATORIO_ROTULO[cod] ?? cod,
      tipoCod: cod,
      personId: (b.personId as string) ?? null,
      periodo: { de: String(b.de ?? ''), ate: String(b.ate ?? '') },
      unidade: b.personId ? null : aCasa.CASA.code,
      finalidade: String(b.finalidade ?? ''),
      partes,
      retirados,
      situacao: 'rascunho',
      autor: aCasa.eu.fullName,
      em: new Date().toISOString(),
      entregas: [],
    };
    aCasa.RELATORIOS.unshift(novo);
    return {
      id: novo.id, situacao: 'rascunho', acolhido,
      exigeAprovacao: aCasa.EXIGEM_APROVACAO.includes(cod),
      aviso: aCasa.EXIGEM_APROVACAO.includes(cod)
        ? 'Rascunho criado, com a parte factual já preenchida pelo sistema. Ele ainda NÃO '
          + 'vale: envie para aprovação, e outra pessoa confere e assina.'
        : 'Rascunho criado com a parte factual já preenchida pelo sistema. '
          + 'Os campos de avaliação ficam em branco para a equipe escrever.',
    };
  }
  if (rota === '/reports' && metodo === 'GET') {
    return aCasa.RELATORIOS.map((r) => ({
      ...r, acolhido: r.personId ? aCasa.kid(r.personId)?.nome ?? '—' : null,
      exigeAprovacao: aCasa.EXIGEM_APROVACAO.includes(r.tipoCod),
      // A mesma regra do servidor: em aprovação, cargo que aprova, e nunca
      // quem redigiu.
      podeAprovar: r.situacao === 'em_aprovacao'
        && ['coordenador', 'gestor_geral'].includes(aCasa.eu.role) && r.autor !== aCasa.eu.fullName,
    }));
  }
  /* ENVIAR PARA APROVAÇÃO — o passo que faltava entre gerar e aprovar. */
  if (seg[0] === 'reports' && seg[2] === 'submit' && metodo === 'POST') {
    const r = aCasa.RELATORIOS.find((x) => x.id === seg[1]);
    if (!r) return new aCasa.Recusa(404, 'Relatório não encontrado.');
    if (r.situacao === 'em_aprovacao') {
      return new aCasa.Recusa(409, 'Este relatório já está aguardando aprovação da coordenação.');
    }
    if (r.situacao === 'aprovado') {
      return new aCasa.Recusa(409,
        'Este relatório já foi aprovado. Aprovado não se reenvia: corrigir gera a versão '
        + 'seguinte, e a anterior continua legível como estava.');
    }
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403,
        'Seu cargo gera o relatório, mas não o envia para aprovação. Quem envia é a equipe '
        + 'técnica ou a coordenação da casa.');
    }
    r.situacao = 'em_aprovacao';
    return { situacao: 'em_aprovacao',
      aviso: 'Enviado para aprovação. Quem redigiu não aprova o próprio relatório: a '
        + 'coordenação da casa é quem confere e assina (§14.6).' };
  }
  if (seg[0] === 'reports' && seg[2] === 'delivery' && metodo === 'GET') {
    return aCasa.RELATORIOS.find((x) => x.id === seg[1])?.entregas ?? [];
  }
  /*
   * EXPORTAÇÃO EM WORD, DE VERDADE, NO PROTÓTIPO.
   *
   * Antes daqui saía um .txt explicando que "no sistema real isto vem em
   * Word". Era verdade — o servidor gera .docx com timbre desde a fase 7 —,
   * mas quem testa clica em baixar, abre um bloco de notas e conclui, com toda
   * a razão, que o relatório não existe. A parte mais visível da entrega
   * parecia a menos pronta.
   *
   * Agora o protótipo monta o documento no navegador (`docx.ts`), com o timbre
   * do Pão dos Pobres e a folha na ABNT. O CONTEÚDO continua fictício e a
   * primeira folha diz isso — o que muda é que a forma do documento é a de
   * verdade, e é a forma que precisa ser conferida por quem assina.
   */
  /**
   * `POST /reports/:id/preview` — a folha ANTES de baixar.
   *
   * Devolve a ESTRUTURA do documento, não o arquivo: a tela desenha a mesma
   * folha que o Word vai imprimir, e quem confere confere de verdade, sem
   * baixar, achar na pasta e abrir o Word. Baixar continua sendo outro ato, com
   * finalidade declarada e registro próprio — a pré-visualização não substitui
   * nem dispensa isso.
   */

  /*
   * AS FOLHAS DOS DOCUMENTOS (§16).
   *
   * Estas rotas montam a folha com as MESMAS funções que o servidor usa —
   * `ata-folha.ts`, `ocorrencia-folha.ts`, `saude-folha.ts`, `grade-folha.ts`,
   * `combinados-folha.ts` —, e a partir dos MESMOS dados que a tela recebe,
   * chamando aqui dentro a rota de leitura. Um mock que montasse a folha por
   * conta própria seria a terceira versão do documento, e a demonstração
   * ensaiaria um sistema que não existe (a lição que a aba de relatórios
   * cobrou caro).
   *
   * Gerar o .docx no navegador, AQUI, é legítimo: o servidor de mentira é o
   * navegador. No aplicativo de verdade quem gera é o servidor, e é ele que
   * registra a saída.
   */
  const autorDaFolha = () => ({
    nome: aCasa.eu.fullName, cargo: cargoNoDocumento(aCasa.eu.role),
  });
  const casaDaFolha = `${aCasa.CASA.code} · ${aCasa.CASA.name}`;

  /** Exportar exige a finalidade escrita — a mesma recusa do servidor. */
  const exportarFolha = (folha: any) => {
    const finalidade = String(b.finalidade ?? '').trim();
    if (finalidade.length < 10) {
      return new aCasa.Recusa(400, 'Descreva a finalidade da exportação (mínimo 10 caracteres).');
    }
    return {
      nomeArquivo: nomeDaFolha(folha.titulo),
      conteudoBase64: aCasa.gerarDocx(folha, timbreEmBytes()),
      aviso: folha.rascunho
        ? 'Documento gerado em Word, marcado como RASCUNHO na primeira página. '
          + 'Exportação registrada com o seu nome, a finalidade e o horário.'
        : 'Documento gerado em Word, com timbre. Exportação registrada com o seu nome, '
          + 'a finalidade e o horário. Converta para PDF na hora de enviar.',
    };
  };

  const folhaDoPlantao = (plantaoId: string) => {
    const p: any = aCasa.responder(`/shifts/${plantaoId}`, ['shifts', plantaoId], q, {}, 'GET');
    if (p instanceof aCasa.Recusa) return p;
    return folhaDaAta(
      {
        data: aCasa.dataDoPlantao(p), turno: p.turno,
        status: p.ata?.status ?? p.status,
        conteudo: p.ata?.conteudo ?? null,
        pendencias: p.ata?.pendencias ?? null,
        episodios: (p.episodios ?? []).map((e: any) => ({
          quando: e.quando, classificacao: e.classificacao,
          relato: e.relato, por: e.registradoPor,
        })),
        passagens: (p.passagens ?? []).map((h: any) => ({
          quem: h.quem, cargo: cargoNoDocumento(h.cargo), assinadaEm: h.assinadaEm,
        })),
        /* As linhas da equipe, como o servidor passa desde a fase 166. */
        linhas: (p.linhas?.notas ?? []).map((n: any) => ({
          quando: n.quando, texto: n.texto, quem: n.quem,
          cargo: n.cargo ? cargoNoDocumento(n.cargo) : null, restrita: !!n.restrita,
        })),
        restritas: p.linhas?.restritas ?? 0,
      },
      SECOES_ATA.map((x) => ({ chave: x.chave, titulo: x.titulo })),
      casaDaFolha, autorDaFolha());
  };

  const folhaDaOcorrenciaMock = (id: string) => {
    const o: any = aCasa.responder(`/incidents/${id}`, ['incidents', id], q, {}, 'GET');
    if (o instanceof aCasa.Recusa) return o;
    return folhaDaOcorrencia({
      categoria: o.categoria, quando: o.quando, status: o.status,
      fato: o.fato, medidasImediatas: o.medidasImediatas,
      abertaPor: o.abertaPor, presentes: o.presentes, contatos: o.contatos, pendencias: o.pendencias,
      acolhidos: (o.acolhidos ?? []).map((a: any) => ({ nome: a.nome })),
      relatos: { relatos: (o.relatos?.relatos ?? []) },
      sinteses: o.sinteses ?? [],
    }, autorDaFolha());
  };

  const folhaDaSaudeMock = (pid: string) => {
    const h: any = aCasa.responder(`/nursing/history/${pid}`, ['nursing', 'history', pid], q, {}, 'GET');
    if (h instanceof aCasa.Recusa) return h;
    const pessoa = aCasa.kid(pid);
    if (!pessoa) return new aCasa.Recusa(404, 'Acolhido não encontrado, ou fora do seu alcance.');
    return folhaDeSaude({ nome: pessoa.nome }, h, casaDaFolha, autorDaFolha());
  };

  const folhaDaGradeMock = () => {
    const doses: any = aCasa.responder('/medications', ['medications'], q, {}, 'GET');
    if (doses instanceof aCasa.Recusa) return doses;
    return folhaDaGrade(casaDaFolha, doses, autorDaFolha());
  };

  const folhaDosCombinadosMock = () => {
    const d: any = aCasa.responder('/alignments', ['alignments'], q, {}, 'GET');
    if (d instanceof aCasa.Recusa) return d;
    return folhaDosCombinados(
      casaDaFolha,
      (d.combinados ?? []).map((a: any) => ({
        texto: a.texto, responsavel: a.responsavel, prazo: a.prazo,
        por: a.por, criadoEm: a.criadoEm, situacao: a.situacao,
      })),
      (d.reunioes ?? []).map((m: any) => ({ data: m.data, titulo: m.titulo, por: m.por })),
      autorDaFolha());
  };

  {
    const doImpacto = aCasa.responderImpacto(rota, seg, q, b, metodo, {
      eu: aCasa.eu, chamar: aCasa.responder, exportarFolha,
    });
    if (doImpacto !== undefined) return doImpacto;
    const doPeriodo = aCasa.responderPeriodo(rota, q, b, metodo, {
      eu: aCasa.eu, chamar: aCasa.responder, exportarFolha, autorDaFolha,
    });
    if (doPeriodo !== undefined) return doPeriodo;
  }

  if (seg[0] === 'shifts' && seg[2] === 'folha' && metodo === 'GET') {
    return folhaDoPlantao(seg[1]);
  }
  if (seg[0] === 'shifts' && seg[2] === 'export' && metodo === 'POST') {
    const f = folhaDoPlantao(seg[1]);
    return f instanceof aCasa.Recusa ? f : exportarFolha(f);
  }
  if (seg[0] === 'incidents' && seg[2] === 'folha' && metodo === 'GET') {
    return folhaDaOcorrenciaMock(seg[1]);
  }
  if (seg[0] === 'incidents' && seg[2] === 'export' && metodo === 'POST') {
    const f = folhaDaOcorrenciaMock(seg[1]);
    return f instanceof aCasa.Recusa ? f : exportarFolha(f);
  }
  if (seg[0] === 'nursing' && seg[1] === 'history' && seg[3] === 'folha' && metodo === 'GET') {
    return folhaDaSaudeMock(seg[2]);
  }
  if (seg[0] === 'nursing' && seg[1] === 'history' && seg[3] === 'export' && metodo === 'POST') {
    const f = folhaDaSaudeMock(seg[2]);
    return f instanceof aCasa.Recusa ? f : exportarFolha(f);
  }
  if (rota === '/medications/folha' || rota.startsWith('/medications/folha?')) {
    return folhaDaGradeMock();
  }
  if (rota === '/medications/export' && metodo === 'POST') {
    const f = folhaDaGradeMock();
    return f instanceof aCasa.Recusa ? f : exportarFolha(f);
  }
  if (rota === '/alignments/folha' || rota.startsWith('/alignments/folha?')) {
    return folhaDosCombinadosMock();
  }
  if (rota === '/alignments/export' && metodo === 'POST') {
    const f = folhaDosCombinadosMock();
    return f instanceof aCasa.Recusa ? f : exportarFolha(f);
  }

  /* O RELATÓRIO DAS VIVÊNCIAS (fase 237): a mesma regra do servidor
     (`vivencias-folha.ts`), com as escolhas de quem pede e as fotos conforme o cargo.
     Os bytes das fotos só vão para gerar o Word, como no servidor. */
  if (seg[0] === 'people' && seg[2] === 'memories' && (seg[3] === 'folha' || seg[3] === 'export') && metodo === 'POST') {
    aCasa.semearDossie();
    const crianca = aCasa.todosKids().find((k) => k.id === seg[1]);
    if (!crianca) return new aCasa.Recusa(404, 'Acolhido não encontrado, ou fora do seu alcance.');
    const dados = {
      crianca: { nome: crianca.nome, casa: `${aCasa.CASA.code} · ${aCasa.CASA.name}` },
      itens: aCasa.VIVENCIAS.filter((v) => v.personId === seg[1]).map((v) => ({
        id: v.id, tipo: v.tipo, quando: String(v.quando).slice(0, 10), descricao: v.descricao,
        registradoPor: v.registradoPor ?? null,
        fotos: v.fotos.map((f) => ({ id: f.id, autorizada: f.autorizacaoRegistrada,
          foto: seg[3] === 'export' ? aCasa.fotoParaOWord(f.conteudo) : null })),
      })),
      rotulos: Object.fromEntries(TIPOS_DE_VIVENCIA.map((t) => [t.code, t.label])),
    };
    const escolhas = {
      de: b.de || null, ate: b.ate || null,
      tipos: Array.isArray(b.tipos) ? b.tipos : null, ids: Array.isArray(b.ids) ? b.ids : null,
      comFotos: b.comFotos !== false,
    };
    const folha = folhaDasVivencias(dados, escolhas, aCasa.eu.role, autorDaFolha());
    if (seg[3] === 'export') return exportarFolha(folha);
    return {
      folha,
      fotosForaPeloCargo: escolhas.comFotos ? fotosForaPeloCargo(vivenciasEscolhidas(dados.itens, escolhas), aCasa.eu.role) : 0,
      incluiTodasAsFotos: incluiTodasAsFotos(aCasa.eu.role),
    };
  }

  /* A SAÍDA COM A HISTÓRIA (fase 270): a mesma folha do servidor (`saida-folha.ts`),
     com o perfil, os remédios, o dossiê e o álbum do protótipo. O Word leva só as
     fotografias com autorização de imagem, e os bytes só vão para gerar o arquivo. */
  if (seg[0] === 'impacto' && seg[1] === 'saida' && seg.length === 5
      && (seg[4] === 'folha' ? metodo === 'GET' : seg[4] === 'export' && metodo === 'POST')) {
    if (!QUEM_PREPARA_A_SAIDA.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'A folha de transição e o livro da vida são preparados pela equipe técnica e pela coordenação.');
    }
    aCasa.semearDossie();
    const k = aCasa.todosKids().find((x) => x.id === seg[2]);
    if (!k) return new aCasa.Recusa(404, 'Acolhido não encontrado, ou fora do seu alcance.');
    const perfil: any = aCasa.responder(`/people/${k.id}`, ['people', k.id], q, {}, 'GET');
    if (perfil instanceof aCasa.Recusa) return perfil;
    const desde = aCasa.ACOLHIMENTOS[k.id]?.ingressoEm
      ?? k.episodios?.find((e) => e.status === 'ativo')?.started_at?.slice(0, 10) ?? null;
    const crianca = { nome: k.nome, nascimento: k.nascimento ?? null, casa: `${aCasa.CASA.code} · ${aCasa.CASA.name}`, desde };
    let folha;
    if (seg[3] === 'transicao') {
      const ultimoDeCada = new Map<string, DocumentoMock>();
      for (const d of aCasa.DOSSIE_DOCS.filter((x) => x.personId === k.id && x.categoria !== 'judicial_socioassistencial')) {
        const chave = d.chave ?? d.id;
        const antes = ultimoDeCada.get(chave);
        if (!antes || antes.anexadoEm < d.anexadoEm) ultimoDeCada.set(chave, d);
      }
      folha = folhaDeTransicao({
        crianca,
        cuidados: perfil.cuidadosEssenciais ?? null,
        saude: (perfil.condicoesSaude ?? []).map((c: any) => ({
          tipo: c.kind, descricao: c.rotulo ?? c.description, gravidade: c.severity ?? null })),
        alimentacao: (perfil.restricoesAlimentares ?? []).map((r: any) => ({
          restricao: r.restriction, substituicao: r.substitution ?? null, orientacao: r.guidance ?? null })),
        remedios: aCasa.ESQUEMAS.filter((e) => e.acolhido.id === k.id && e.status === 'ativa'
            && (!e.fim || e.fim >= aCasa.diasAtras(0)))
          .map((e) => ({ nome: e.medicamento, dose: e.dose, via: e.via, horarios: [...e.horarios].sort(),
                         orientacao: e.condicaoUso, ate: e.fim })),
        escola: perfil.escola?.nome
          ? { nome: perfil.escola.nome, serie: perfil.escola.serie ?? null, turno: perfil.escola.turno ?? null } : null,
        documentos: [...ultimoDeCada.values()]
          .map((d) => ({ titulo: d.titulo, data: d.emitidoEm ?? null }))
          .sort((a, b) => a.titulo.localeCompare(b.titulo)),
      }, autorDaFolha());
    } else if (seg[3] === 'livro') {
      const traj: any = aCasa.responder(`/impacto/trajetoria/${k.id}`, ['impacto', 'trajetoria', k.id], q, {}, 'GET');
      folha = folhaDoLivroDaVida({
        crianca: { nome: crianca.nome, casa: crianca.casa, desde },
        marcos: traj instanceof aCasa.Recusa ? [] : (traj.marcos ?? []).map((m: any) => ({
          tipo: m.tipoRotulo ?? 'Conquista', quando: String(m.quando).slice(0, 10),
          descricao: m.descricao, instituicao: m.instituicao ?? null })),
        vivencias: aCasa.VIVENCIAS.filter((v) => v.personId === k.id).map((v) => ({
          tipo: ROTULO_DA_VIVENCIA[v.tipo] ?? v.tipo, quando: String(v.quando).slice(0, 10), descricao: v.descricao,
          fotos: v.fotos.map((f) => ({ autorizada: f.autorizacaoRegistrada,
            foto: seg[4] === 'export' && f.autorizacaoRegistrada ? aCasa.fotoParaOWord(f.conteudo) : null })) })),
      }, autorDaFolha());
    } else return new aCasa.Recusa(404, 'Não encontrado.');
    return seg[4] === 'export' ? exportarFolha(folha) : folha;
  }

  if (seg[0] === 'reports' && seg[2] === 'preview' && metodo === 'POST') {
    const r = aCasa.RELATORIOS.find((x) => x.id === seg[1]);
    if (!r) return new aCasa.Recusa(404, 'Relatório não encontrado.');
    return aCasa.documentoDoRelatorio(
      r, r.personId ? aCasa.kid(r.personId) : null,
      r.finalidade, r.situacao !== 'aprovado');
  }

  if (seg[0] === 'reports' && seg[2] === 'export') {
    const r = aCasa.RELATORIOS.find((x) => x.id === seg[1]);
    if (!r) return new aCasa.Recusa(404, 'Relatório não encontrado.');
    const finalidade = String(b.finalidade ?? '').trim();
    if (!finalidade) return new aCasa.Recusa(400, 'Informe a finalidade da exportação.');
    const crianca = r.personId ? aCasa.kid(r.personId) : null;
    const rascunho = r.situacao !== 'aprovado';

    const doc = aCasa.documentoDoRelatorio(r, crianca, finalidade, rascunho);
    aCasa.anotarNoRastro(r.id, { acao: 'Relatório exportado', codigo: 'report.export', finalidade,
      detalhe: { formato: 'docx' } });
    return {
      formato: 'docx',
      nomeArquivo: nomeDeArquivo(`relatorio-${r.tipo}-${r.periodo.de}-a-${r.periodo.ate}`),
      conteudoBase64: aCasa.gerarDocx(doc, timbreEmBytes()),
      aviso: rascunho
        ? 'Documento gerado em Word, marcado como RASCUNHO na primeira página. '
          + 'Ele só deixa de ser rascunho depois da aprovação de outra pessoa.'
        : 'Documento gerado em Word, com timbre. Exportação registrada com o seu nome, '
          + 'a finalidade e o horário. Converta para PDF na hora de enviar.',
    };
  }
  if (seg[0] === 'reports' && seg[2] === 'approve') {
    const r = aCasa.RELATORIOS.find((x) => x.id === seg[1]);
    if (!r) return new aCasa.Recusa(404, 'Não encontrado.');
    if (r.autor === aCasa.eu.fullName) {
      return new aCasa.Recusa(400, 'Você escreveu este relatório. Quem aprova é outra pessoa.');
    }
    r.situacao = 'aprovado';
    aCasa.anotarNoRastro(r.id, { acao: 'Relatório aprovado', codigo: 'report.approve' });
    return { ok: true, aviso: 'Relatório aprovado. O sistema gera e não envia: a entrega ao '
      + 'Judiciário, ao Conselho Tutelar ou ao Ministério Público é feita por uma pessoa e '
      + 'registrada aqui.' };
  }
  if (seg[0] === 'reports' && seg[2] === 'delivery') {
    const r = aCasa.RELATORIOS.find((x) => x.id === seg[1]);
    if (!r) return new aCasa.Recusa(404, 'Não encontrado.');
    if (!String(b.destino ?? '').trim()) return new aCasa.Recusa(400, 'Informe o destinatário.');
    r.entregas = [...r.entregas, { id: aCasa.uid(), destino: b.destino,
      meio: b.meio ?? 'Protocolo presencial', em: new Date().toISOString(),
      protocolo: String(b.protocolo ?? '').trim() || null, por: aCasa.eu.fullName }];
    return { ok: true, aviso: 'Entrega registrada com destinatário, meio, data e o seu nome. '
      + 'Nenhum envio automático saiu do sistema.' };
  }

  // ---- arquivo documental
  // ---- arquivo documental: as rotas do servidor (§16)
  //
  // Chamava /archive (é /archive/queue), /archive/:id/retry (não existe: a
  // retentativa é da FILA, em /archive/process) e /archive/documents, que
  // casava com GET /archive/:id — o servidor leria "documents" como um id.

  if (rota === '/archive/queue' && metodo === 'GET') {
    if (['educador', 'cozinha', 'enfermagem'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'A fila do arquivo é da equipe técnica, da coordenação e do '
        + 'Gestor Geral. Educadores não têm acesso às pastas (§16.5).');
    }
    return aCasa.ARQUIVO
      // A pasta restrita é outra raiz e outra permissão: quem não alcança não
      // recebe a linha. Não é filtro de tela — o item não é devolvido.
      .filter((a) => !a.restrito || ['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role))
      .map((a) => ({
        id: a.id, caminho: a.caminho, arquivo: a.arquivo, entidade: a.categoria,
        versao: a.arquivo.includes('_V2') ? 'V2_ADENDO' : 'V1',
        situacao: a.estado, tentativas: a.tentativas, areaRestrita: a.restrito,
      }));
  }

  if (rota === '/archive/reconcile' && metodo === 'GET') {
    if (['educador', 'cozinha'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Seu cargo não tem acesso a este conteúdo.');
    }
    const cats = [...new Set(aCasa.ARQUIVO.map((a) => a.categoria))];
    const porCategoria = cats.map((c) => {
      const dela = aCasa.ARQUIVO.filter((a) => a.categoria === c);
      return {
        categoria: c,
        aguardando: dela.filter((a) => ['aguardando', 'enviando'].includes(a.estado)).length,
        falhou: dela.filter((a) => a.estado === 'falhou').length,
        verificado: dela.filter((a) => a.estado === 'verificado').length,
      };
    });
    const pendentes = porCategoria.reduce((n, c) => n + c.aguardando + c.falhou, 0);
    return {
      porCategoria, pendentes,
      aviso: pendentes
        ? 'Há documentos fechados que ainda não estão no arquivo. Eles continuam íntegros no sistema.'
        : 'Nada pendente: tudo o que fechou está arquivado e verificado.',
    };
  }

  /** Retentativa é da FILA e é idempotente: mesma versão, mesmo arquivo. */
  if (rota === '/archive/process' && metodo === 'POST') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Sem permissão para processar a fila do arquivo.');
    }
    const limite = Number(b.limite ?? 5);
    const pendentes = aCasa.ARQUIVO
      .filter((a) => ['aguardando', 'enviando', 'falhou', 'salvo'].includes(a.estado))
      .slice(0, limite);
    const itens = pendentes.map((a) => {
      a.tentativas += 1;
      a.estado = 'verificado';
      a.erro = null;
      return { id: a.id, situacao: 'verificado' };
    });
    return { processados: itens.length, itens };
  }

  if (seg[0] === 'archive' && seg.length === 2 && metodo === 'GET') {
    const a = aCasa.ARQUIVO.find((x) => x.id === seg[1]);
    if (!a) return new aCasa.Recusa(404, 'Item de arquivo não encontrado.');
    return {
      id: a.id, caminho: a.caminho, arquivo: a.arquivo, categoria: a.categoria,
      entidade: a.categoria, entityId: a.id,
      versao: a.arquivo.includes('_V2') ? 'V2_ADENDO' : 'V1',
      situacao: a.estado, tentativas: a.tentativas, ultimoErro: a.erro,
      driveFileId: null, sha256: null, areaRestrita: a.restrito,
      fechadoEm: a.fechadoEm,
      enviadoEm: a.estado === 'aguardando' ? null : a.fechadoEm,
      verificadoEm: a.estado === 'verificado' ? a.fechadoEm : null,
      historico: a.estado === 'falhou'
        ? [{ de: 'aguardando', para: 'enviando', erro: null, em: a.fechadoEm },
           { de: 'enviando', para: 'falhou', erro: a.erro, em: a.fechadoEm }]
        : [{ de: 'aguardando', para: 'salvo', erro: null, em: a.fechadoEm }],
    };
  }
  return SEGUE;
}
