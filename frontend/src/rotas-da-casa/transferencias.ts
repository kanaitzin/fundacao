/*
 * O SERVIDOR DE MENTIRA DE UMA CASA: as transferências.
 *
 * Estas rotas moravam no `responder` do `mock-casa.ts` e vieram para cá na fase 384, só
 * mudando de lugar: cada bloco na mesma ordem, com as mesmas frases. O estado da casa é o
 * `aCasa` (`Casa`), que a fábrica monta; o que não for deste assunto devolve `SEGUE`, e o
 * `responder` pergunta ao arquivo seguinte, na ordem de sempre.
 */
import type { Casa } from '../mock-casa';
import { SEGUE } from './segue';

export function rotasTransferencias(aCasa: Casa, rota: string, seg: string[], q: URLSearchParams,
                   b: any, metodo: string): unknown {
  // ---- transferências: as rotas do servidor (§15.6)
  //
  // As rotas existiam; a tela é que falava errado com elas. `GET /transfers`
  // só aceita POST no servidor: as caixas são /transfers/inbox e
  // /transfers/outbox, com FORMATOS DIFERENTES — quem recebe vê menos do que
  // quem pediu, e é essa diferença que protege o perfil antes do aceite.
  // Recusar é `decline` (era `refuse`), a conversa é `messages` (era
  // `message`) e sai por rota própria, não junto da lista.

  if (rota === '/transfers/inbox' && metodo === 'GET') {
    if (!['coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Seu cargo não tem acesso a este conteúdo.');
    }
    return {
      aviso: 'Você vê quem é, de onde vem e por quê. O perfil completo, com saúde, documentos, '
        + 'benefícios e histórico, abre depois do aceite.',
      solicitacoes: aCasa.TRANSFERENCIAS
        .filter((t) => t.caixa === 'recebida' && t.situacao === 'solicitada')
        .map((t) => ({
          id: t.id, nomeCompleto: t.nomeCivil, nomeSocial: t.nome, idade: t.idade,
          origem: { codigo: t.outraCasa.split(' · ')[0], nome: t.outraCasa.split(' · ')[1] ?? t.outraCasa },
          motivo: t.motivo, solicitadaPor: t.pedidaPor, solicitadaEm: t.pedidaEm,
          mensagens: t.mensagens.length,
        })),
    };
  }

  if (rota === '/transfers/outbox' && metodo === 'GET') {
    if (!['coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Seu cargo não tem acesso a este conteúdo.');
    }
    const ROTULO: Record<string, string> = {
      solicitada: 'Aguardando decisão do destino', aceita: 'Aceita — acolhido transferido',
      devolvida: 'Recusada com justificativa', cancelada: 'Cancelada pela origem',
    };
    return {
      solicitacoes: aCasa.TRANSFERENCIAS.filter((t) => t.caixa === 'enviada').map((t) => ({
        id: t.id, nomeCompleto: t.nomeCivil, nomeSocial: t.nome, idade: t.idade,
        destino: { codigo: t.outraCasa.split(' · ')[0], nome: t.outraCasa.split(' · ')[1] ?? t.outraCasa },
        motivo: t.motivo, status: t.situacao, situacao: ROTULO[t.situacao] ?? t.situacao,
        solicitadaPor: t.pedidaPor, solicitadaEm: t.pedidaEm,
        decididaPor: t.decididaPor, decididaEm: t.decididaEm,
        justificativa: t.justificativa, mensagens: t.mensagens.length,
      })),
    };
  }

  if (rota === '/transfers' && metodo === 'POST') {
    if (String(b.reason ?? '').trim().length < 10) {
      return new aCasa.Recusa(400, 'O motivo é obrigatório: é ele que a outra coordenação vai ler '
        + 'para decidir.');
    }
    const k = aCasa.kid(String(b.personId ?? ''));
    if (!k) return new aCasa.Recusa(400, 'Escolha o acolhido.');
    const casa = aCasa.CASAS.find((c) => c.id === String(b.toHouseId ?? ''));
    if (!casa) return new aCasa.Recusa(400, 'Escolha a unidade de destino.');
    aCasa.TRANSFERENCIAS = [{
      id: aCasa.uid(), caixa: 'enviada', nomeCivil: k.civil, nome: k.nome, idade: k.idade,
      outraCasa: `${casa.code} · ${casa.name}`, motivo: String(b.reason),
      pedidaPor: aCasa.eu.fullName, pedidaEm: new Date().toISOString(), situacao: 'solicitada',
      justificativa: null, decididaPor: null, decididaEm: null, mensagens: [],
    }, ...aCasa.TRANSFERENCIAS];
    return { ok: true, aviso: 'Pedido enviado à coordenação de destino. A criança só muda de '
      + 'casa no aceite — até lá, a responsabilidade continua sendo desta unidade.' };
  }

  if (seg[0] === 'transfers' && seg[2] === 'messages' && metodo === 'GET') {
    const t = aCasa.TRANSFERENCIAS.find((x) => x.id === seg[1]);
    if (!t) return new aCasa.Recusa(404, 'Solicitação não encontrada.');
    return t.mensagens.map((m) => ({
      id: m.id, autor: m.autor, casa: m.casa, texto: m.texto, quando: m.em,
      minha: m.autor === aCasa.eu.fullName,
    }));
  }

  if (seg[0] === 'transfers' && seg[2] === 'messages' && metodo === 'POST') {
    const t = aCasa.TRANSFERENCIAS.find((x) => x.id === seg[1]);
    if (!t) return new aCasa.Recusa(404, 'Solicitação não encontrada.');
    if (String(b.texto ?? '').trim().length < 2) return new aCasa.Recusa(400, 'Escreva a mensagem.');
    t.mensagens = [...t.mensagens, { id: aCasa.uid(), casa: aCasa.CASA.code, autor: aCasa.eu.fullName,
      texto: String(b.texto), em: new Date().toISOString() }];
    return { ok: true, aviso: 'Mensagem registrada dentro do sistema, ligada a esta '
      + 'solicitação. Ela não pode ser apagada, e nenhuma coordenação entra na casa da outra.' };
  }

  if (seg[0] === 'transfers' && seg[2] === 'accept' && metodo === 'POST') {
    const t = aCasa.TRANSFERENCIAS.find((x) => x.id === seg[1]);
    if (!t) return new aCasa.Recusa(404, 'Solicitação não encontrada.');
    if (t.caixa !== 'recebida') {
      return new aCasa.Recusa(400, 'Quem decide é a coordenação de destino. Este pedido é seu; '
        + 'a decisão é da outra casa.');
    }
    if (t.situacao !== 'solicitada') return new aCasa.Recusa(400, 'Esta solicitação já foi decidida.');
    t.situacao = 'aceita'; t.decididaPor = aCasa.eu.fullName; t.decididaEm = new Date().toISOString();
    return { ok: true, aviso: `${t.nome} passa a ser desta casa e o perfil abre por completo. `
      + 'Histórico, documentos, medicamentos, alergias e pendências vêm junto; as ATAs fechadas '
      + 'da origem continuam imutáveis; e os dados bancários deixam a coordenação de origem.' };
  }

  if (seg[0] === 'transfers' && seg[2] === 'decline' && metodo === 'POST') {
    const t = aCasa.TRANSFERENCIAS.find((x) => x.id === seg[1]);
    if (!t) return new aCasa.Recusa(404, 'Solicitação não encontrada.');
    if (String(b.motivo ?? '').trim().length < 15) {
      return new aCasa.Recusa(400, 'A justificativa é obrigatória e fica registrada nas duas casas. '
        + 'É por ela que a coordenação de origem decide o próximo passo da criança.');
    }
    t.situacao = 'devolvida'; t.justificativa = String(b.motivo);
    t.decididaPor = aCasa.eu.fullName; t.decididaEm = new Date().toISOString();
    return { ok: true, aviso: 'Recusa registrada com justificativa nas duas casas. '
      + 'Nada mudou de lugar.' };
  }

  if (seg[0] === 'transfers' && seg[2] === 'cancel' && metodo === 'POST') {
    const t = aCasa.TRANSFERENCIAS.find((x) => x.id === seg[1]);
    if (!t) return new aCasa.Recusa(404, 'Solicitação não encontrada.');
    if (t.caixa !== 'enviada') {
      return new aCasa.Recusa(400, 'Só a casa que pediu cancela o pedido.');
    }
    if (t.situacao !== 'solicitada') return new aCasa.Recusa(400, 'Esta solicitação já foi decidida.');
    if (String(b.motivo ?? '').trim().length < 10) {
      return new aCasa.Recusa(400, 'Diga por que o pedido está sendo cancelado. A outra coordenação lê.');
    }
    t.situacao = 'cancelada'; t.justificativa = String(b.motivo);
    t.decididaPor = aCasa.eu.fullName; t.decididaEm = new Date().toISOString();
    return { ok: true, aviso: 'Pedido cancelado, com o motivo registrado nas duas casas.' };
  }
  return SEGUE;
}
