/*
 * O SERVIDOR DE MENTIRA DE UMA CASA: o cofre de acessos e os encontros.
 *
 * Estas rotas moravam no `responder` do `mock-casa.ts` e vieram para cá na fase 384, só
 * mudando de lugar: cada bloco na mesma ordem, com as mesmas frases. O estado da casa é o
 * `aCasa` (`Casa`), que a fábrica monta; o que não for deste assunto devolve `SEGUE`, e o
 * `responder` pergunta ao arquivo seguinte, na ordem de sempre.
 */
import { cargoNoDocumento, nomeDoArquivo as nomeDaFolha } from '../../../backend/src/kernel/documentos/folha';
import { folhaDoEstatuto } from '../../../backend/src/modules/alignments/estatuto-folha';
import { timbreEmBytes } from '../timbre';
import type { Casa } from '../mock-casa';
import { SEGUE } from './segue';
import type { CombinadoMock } from './tipos';

export function rotasCofreEEncontros(aCasa: Casa, rota: string, seg: string[], q: URLSearchParams,
                   b: any, metodo: string): unknown {
  // ---- cofre de acessos
  // ---- cofre de acessos: as rotas do servidor (§6.10)
  //
  // Chamava /vault, /vault/history e /vault/reauth — e, pior que o 404, com o
  // desenho errado: no servidor o cofre é DE UM ACOLHIDO
  // (/people/:id/credentials/*), não uma lista da casa. Uma lista única com as
  // senhas de vinte crianças é a planilha solta de novo.

  // ---- alinhamentos: reuniões e combinados (§9.4)
  //
  // Ler é de todo mundo com alcance na casa. Escrever é da equipe técnica e da
  // coordenação — e o servidor recusa de novo por baixo, na policy.

  if (rota === '/alignments/kinds' && metodo === 'GET') {
    return {
      tipos: aCasa.TIPOS_REUNIAO_MOCK,
      aviso: 'A reunião e os combinados são escritos pela equipe técnica e pela coordenação, '
        + 'e lidos por todo mundo da casa — inclusive por quem não estava na reunião, que é '
        + 'justamente quem mais precisa deles.',
    };
  }

  if (seg[0] === 'alignments' && seg.length === 1 && metodo === 'GET') {
    const escreve = ['equipe_tecnica', 'coordenador'].includes(aCasa.eu.role);
    const comRotulo = (c: CombinadoMock) => ({
      ...c, situacaoRotulo: aCasa.SITUACAO_COMBINADO[c.situacao] ?? c.situacao,
    });
    const todos = [...aCasa.COMBINADOS]
      .sort((a, b2) => (Number(b2.situacao === 'vigente') - Number(a.situacao === 'vigente'))
        || (a.criadoEm < b2.criadoEm ? 1 : -1))
      .map(comRotulo);
    const vigentes = todos.filter((c) => c.situacao === 'vigente');
    return {
      reunioes: aCasa.REUNIOES.map((r) => ({
        ...r,
        tipoRotulo: aCasa.TIPOS_REUNIAO_MOCK.find((t) => t.code === r.tipo)?.label ?? r.tipo,
        combinados: todos.filter((c) => c.reuniaoId === r.id),
      })),
      combinados: todos,
      ultimo: vigentes[0] ?? null,
      vigentes: vigentes.length,
      podeEscrever: escreve,
      aviso: escreve
        ? 'Mudou o combinado? Registre outro dizendo que substitui o anterior. O de antes '
          + 'fica guardado, com o que a equipe cumpriu até aqui.'
        : 'Aqui está o que a equipe combinou. Quem registra é a equipe técnica e a '
          + 'coordenação; ler é de todo mundo da casa, e é para isso que existe.',
    };
  }

  /* -------- Os aniversários (fase 98) -------- */


  /* -------- O estatuto: regras de convivência (fase 95) -------- */
  if (rota.startsWith('/alignments/statute/folha')) {
    const publico = q.get('publico') ?? 'todos';
    if (!aCasa.PUBLICO_ESTATUTO[publico]) return new aCasa.Recusa(400, 'Público inválido para a folha do estatuto.');
    return folhaDoEstatuto(`${aCasa.CASA.code} · ${aCasa.CASA.name}`, aCasa.regrasParaTela(), publico,
      { nome: aCasa.eu.fullName, cargo: cargoNoDocumento(aCasa.eu.role) });
  }
  if (rota === '/alignments/statute/export' && metodo === 'POST') {
    const publico = String(b.publico ?? 'todos');
    if (!aCasa.PUBLICO_ESTATUTO[publico]) return new aCasa.Recusa(400, 'Público inválido para a folha do estatuto.');
    if (String(b.finalidade ?? '').trim().length < 10) {
      return new aCasa.Recusa(400, 'Descreva a finalidade da exportação (mínimo 10 caracteres).');
    }
    const f = folhaDoEstatuto(`${aCasa.CASA.code} · ${aCasa.CASA.name}`, aCasa.regrasParaTela(), publico,
      { nome: aCasa.eu.fullName, cargo: cargoNoDocumento(aCasa.eu.role) });
    return { nomeArquivo: nomeDaFolha(f.titulo), conteudoBase64: aCasa.gerarDocx(f as any, timbreEmBytes()),
      aviso: 'Documento gerado em Word, com timbre. Exportação registrada com o seu nome, a '
        + 'finalidade e o horário.' };
  }
  if (rota.startsWith('/alignments/statute') && metodo === 'GET') {
    return {
      casa: `${aCasa.CASA.code} · ${aCasa.CASA.name}`,
      podeEscrever: aCasa.ESCREVE_ESTATUTO.includes(aCasa.eu.role),
      podeEscreverDaInstituicao: aCasa.eu.role === 'gestor_geral',
      publicos: Object.entries(aCasa.PUBLICO_ESTATUTO).map(([code, label]) => ({ code, label })),
      regras: aCasa.regrasParaTela(),
    };
  }
  if (rota === '/alignments/statute' && metodo === 'POST') {
    if (!aCasa.ESCREVE_ESTATUTO.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Escrever o estatuto é da coordenação da casa. Ler é de todo mundo '
        + 'que trabalha nela.');
    }
    if (b.daInstituicao && aCasa.eu.role !== 'gestor_geral') {
      return new aCasa.Recusa(403, 'Regra que vale para as oito casas é da gestão geral. Nesta tela '
        + 'você escreve a regra desta casa.');
    }
    if (String(b.texto ?? '').trim().length < 15) {
      return new aCasa.Recusa(400, 'Escreva a regra por inteiro. Ela vai ser lida por quem chegar '
        + 'depois de você, sem ninguém do lado para explicar.');
    }
    const publico = String(b.publico ?? 'todos');
    if (!aCasa.PUBLICO_ESTATUTO[publico]) {
      return new aCasa.Recusa(400, 'Diga para quem é esta regra: todos, equipe, ou crianças e adolescentes.');
    }
    if (b.substituiId) {
      const velha = aCasa.ESTATUTO.find((r) => r.id === b.substituiId);
      if (!velha) return new aCasa.Recusa(404, 'Regra não encontrada, ou fora do seu alcance.');
      if (velha.situacao !== 'vigente') {
        return new aCasa.Recusa(409, 'A regra que você ia substituir já tinha sido encerrada por outra '
          + 'pessoa. Abra o estatuto de novo antes de escrever.');
      }
      velha.situacao = 'substituida'; velha.mudadaPor = aCasa.eu.fullName;
    }
    const id = aCasa.uid();
    aCasa.ESTATUTO.unshift({
      id, texto: String(b.texto).trim(), publico,
      desde: String(b.desde ?? '').trim() || aCasa.HOJE,
      daInstituicao: !!b.daInstituicao, situacao: 'vigente',
      motivoDaSituacao: null, mudadaPor: null, substitui: (b.substituiId as string) ?? null,
      por: aCasa.eu.fullName, em: new Date().toISOString(),
    });
    return { id, ok: true, aviso: b.substituiId
      ? 'Regra nova no estatuto. A anterior ficou marcada como substituída e continua legível — '
        + 'quem precisar saber o que valia antes consegue ler.'
      : 'Regra escrita no estatuto. Ela vale para quem chegar depois, e está na folha que pode '
        + 'ir para a parede.' };
  }
  if (seg[0] === 'alignments' && seg[1] === 'statute' && seg[3] === 'revoke' && metodo === 'POST') {
    if (!aCasa.ESCREVE_ESTATUTO.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Revogar regra do estatuto é da coordenação da casa.');
    }
    const r = aCasa.ESTATUTO.find((x) => x.id === seg[2]);
    /* Regra da instituição não é da coordenação da casa — e responde como
       inexistente, igual ao servidor (regra 8). */
    if (!r || (r.daInstituicao && aCasa.eu.role !== 'gestor_geral')) {
      return new aCasa.Recusa(404, 'Regra não encontrada, ou fora do seu alcance.');
    }
    if (String(b.motivo ?? '').trim().length < 15) {
      return new aCasa.Recusa(400, 'Escreva por que esta regra deixou de valer. Sem isso, quem ler o '
        + 'estatuto daqui a seis meses não sabe se a regra caiu ou se alguém apagou por engano.');
    }
    if (r.situacao !== 'vigente') return new aCasa.Recusa(409, 'Esta regra já tinha sido encerrada por outra pessoa.');
    r.situacao = 'revogada'; r.motivoDaSituacao = String(b.motivo).trim(); r.mudadaPor = aCasa.eu.fullName;
    return { ok: true, aviso: 'Regra revogada. Ela continua legível no estatuto, com o motivo.' };
  }

  /* -------- A pauta que quem trabalha na casa propõe (fase 94) -------- */
  if (rota.startsWith('/alignments/agenda') && metodo === 'GET') {
    return {
      podeResponder: aCasa.RESPONDE_PAUTA.includes(aCasa.eu.role),
      podePropor: aCasa.eu.role !== 'gestor_geral',
      abertas: aCasa.PAUTAS.filter((p) => p.situacao === 'proposta').length,
      itens: aCasa.PAUTAS.slice()
        .sort((a, z) => Number(z.situacao === 'proposta') - Number(a.situacao === 'proposta'))
        .map((p) => ({
          ...p,
          situacaoRotulo: p.situacao === 'proposta' ? 'esperando resposta' : aCasa.DESFECHO_PAUTA[p.situacao],
          minha: p.porId === aCasa.eu.id,
        })),
    };
  }
  if (rota === '/alignments/agenda' && metodo === 'POST') {
    if (String(b.texto ?? '').trim().length < 10) {
      return new aCasa.Recusa(400,
        'Escreva o assunto da pauta, uma frase que quem não estava no seu turno entenda.');
    }
    const id = aCasa.uid();
    aCasa.PAUTAS.unshift({
      id, texto: String(b.texto).trim(), contexto: String(b.contexto ?? '').trim() || null,
      situacao: 'proposta', resposta: null, respondidaPor: null, respondidaEm: null,
      por: aCasa.eu.fullName, porId: aCasa.eu.id, em: new Date().toISOString(),
    });
    return { id, ok: true,
      aviso: 'Proposta registrada. A equipe que conduz a reunião vai responder — e, se não '
        + 'entrar na pauta, você lê aqui o motivo.' };
  }
  if (seg[0] === 'alignments' && seg[1] === 'agenda' && seg[3] === 'answer' && metodo === 'POST') {
    if (!aCasa.RESPONDE_PAUTA.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Quem responde a pauta é quem conduz a reunião: equipe técnica, '
        + 'liderança de turno ou coordenação.');
    }
    const p = aCasa.PAUTAS.find((x) => x.id === seg[2]);
    if (!p) return new aCasa.Recusa(404, 'Proposta não encontrada, ou fora do seu alcance.');
    if (p.situacao !== 'proposta') {
      return new aCasa.Recusa(409, 'Outra pessoa já respondeu esta proposta enquanto você escrevia.');
    }
    const situacao = String(b.situacao ?? '');
    if (!aCasa.DESFECHO_PAUTA[situacao]) {
      return new aCasa.Recusa(400, 'Diga se a pauta entra, não entra, ou fica para depois.');
    }
    const resposta = String(b.resposta ?? '').trim();
    if (situacao !== 'aceita' && resposta.length < 15) {
      return new aCasa.Recusa(400, situacao === 'recusada'
        ? 'Escreva por que esta pauta não entra. Quem propôs vai ler a resposta.'
        : 'Escreva por que fica para depois, e o que quem propôs pode esperar.');
    }
    p.situacao = situacao as typeof p.situacao;
    p.resposta = resposta || null;
    p.respondidaPor = aCasa.eu.fullName; p.respondidaEm = new Date().toISOString();
    return { ok: true, situacao, aviso: situacao === 'aceita'
      ? 'Aceita. Ela entra na pauta da próxima reunião, e quem propôs vê isso.'
      : `${situacao === 'recusada' ? 'Recusada' : 'Adiada'}, com a sua resposta. `
        + 'Quem propôs vai ler o motivo.' };
  }

  if (seg[0] === 'alignments' && seg[1] === 'meetings' && metodo === 'POST') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403,
        'Registrar reunião é da equipe técnica e da coordenação. Ler é de todo mundo da casa.');
    }
    if (String(b.titulo ?? '').trim().length < 4) {
      return new aCasa.Recusa(400, 'Dê um assunto à reunião. É como ela vai ser achada depois.');
    }
    for (const c of (b.combinados ?? []) as any[]) {
      if (String(c.texto ?? '').trim().length < 10) {
        return new aCasa.Recusa(400,
          'Cada combinado precisa estar escrito por inteiro. Uma linha de três palavras não '
          + 'diz a quem não estava na reunião o que foi que ficou acertado.');
      }
    }
    const id = aCasa.uid();
    aCasa.REUNIOES.unshift({
      id, data: String(b.data), tipo: String(b.tipo ?? 'equipe'),
      titulo: String(b.titulo).trim(),
      participantes: (b.participantes as string) ?? null,
      pauta: (b.pauta as string) ?? null, notas: (b.notas as string) ?? null,
      por: aCasa.eu.fullName, registradaEm: new Date().toISOString(),
    });
    for (const c of (b.combinados ?? []) as any[]) {
      aCasa.COMBINADOS.unshift({
        id: aCasa.uid(), reuniaoId: id, texto: String(c.texto).trim(),
        responsavel: c.responsavel ?? null, prazo: c.prazo ?? null, situacao: 'vigente',
        motivoDaSituacao: null, mudadoPor: null, mudadoEm: null,
        por: aCasa.eu.fullName, criadoEm: new Date().toISOString(), historico: [],
      });
    }
    /*
     * O disparo a quem NÃO estava (fase 94): no protótipo, o aviso cai na
     * caixa de quem está vendo, para a pessoa poder ver que ele existe. No
     * servidor vai para o plantão e para o Líder Noturno — nunca para quem
     * conduziu a reunião.
     */
    const quantos = ((b.combinados ?? []) as any[]).length;
    if (quantos > 0) {
      const primeiro = String(((b.combinados ?? []) as any[])[0].texto).trim();
      aCasa.AVISOS.unshift({
        id: aCasa.uid(),
        titulo: quantos === 1 ? 'Um combinado novo na casa' : `${quantos} combinados novos na casa`,
        texto: quantos === 1 ? primeiro
          : `${primeiro} — e mais ${quantos - 1} ${quantos === 2 ? 'combinado' : 'combinados'}.`,
        prioridade: 'normal', entidade: 'team_meeting', entidadeId: id,
        lida: false, ciente: false, em: new Date().toISOString(),
      });
    }
    return { id, ok: true,
      aviso: quantos > 0
        ? 'Reunião registrada. Quem não estava — o plantão e o Líder Noturno — foi avisado dos '
          + 'combinados, e eles já aparecem para toda a casa.'
        : 'Reunião registrada. Sem combinados, ninguém foi avisado: não houve o que avisar.' };
  }

  if (seg[0] === 'alignments' && seg[1] === 'agreements' && seg.length === 2
      && metodo === 'POST') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Registrar combinado é da equipe técnica e da coordenação.');
    }
    if (String(b.texto ?? '').trim().length < 10) {
      return new aCasa.Recusa(400, 'Escreva o combinado por inteiro. Quem lê não estava na conversa.');
    }
    const id = aCasa.uid();
    aCasa.COMBINADOS.unshift({
      id, reuniaoId: (b.reuniaoId as string) ?? null, texto: String(b.texto).trim(),
      responsavel: (b.responsavel as string) ?? null, prazo: (b.prazo as string) ?? null,
      situacao: 'vigente', motivoDaSituacao: null, mudadoPor: null, mudadoEm: null,
      por: aCasa.eu.fullName, criadoEm: new Date().toISOString(), historico: [],
    });
    return { id, ok: true, aviso: 'Combinado registrado e visível para a casa.' };
  }

  if (seg[0] === 'alignments' && seg[1] === 'agreements' && seg[3] === 'status'
      && metodo === 'POST') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Mudar um combinado é da equipe técnica e da coordenação.');
    }
    const c = aCasa.COMBINADOS.find((x) => x.id === seg[2]);
    if (!c) return new aCasa.Recusa(404, 'Combinado não encontrado.');
    if (c.situacao !== 'vigente') {
      return new aCasa.Recusa(400,
        'Este combinado já não está vigente. Registre um novo em vez de mexer neste.');
    }
    const motivo = String(b.motivo ?? '').trim();
    if (motivo.length < 5) {
      return new aCasa.Recusa(400,
        'Escreva por que este combinado mudou. Um combinado que some sem explicação deixa a '
        + 'equipe cumprindo o que já foi desfeito.');
    }
    const situacao = String(b.situacao ?? '');
    if (!['cumprido', 'revogado', 'substituido'].includes(situacao)) {
      return new aCasa.Recusa(400, 'Situação inválida.');
    }
    // O texto não muda: muda a SITUAÇÃO, e a mudança fica registrada ao lado.
    c.historico = [{ de: aCasa.SITUACAO_COMBINADO[c.situacao], para: aCasa.SITUACAO_COMBINADO[situacao],
      motivo, quem: aCasa.eu.fullName, quando: new Date().toISOString() }, ...c.historico];
    c.situacao = situacao; c.motivoDaSituacao = motivo;
    c.mudadoPor = aCasa.eu.fullName; c.mudadoEm = new Date().toISOString();
    return { ok: true, situacao, rotulo: aCasa.SITUACAO_COMBINADO[situacao] };
  }

  if (rota === '/people/credentials/kinds' && metodo === 'GET') return aCasa.TIPOS_CREDENCIAL;
  return SEGUE;
}
