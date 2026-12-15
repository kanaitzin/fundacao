/*
 * O SERVIDOR DE MENTIRA DE UMA CASA: o cadastro e a correção do cadastro.
 *
 * Estas rotas moravam no `responder` do `mock-casa.ts` e vieram para cá na fase 384, só
 * mudando de lugar: cada bloco na mesma ordem, com as mesmas frases. O estado da casa é o
 * `aCasa` (`Casa`), que a fábrica monta; o que não for deste assunto devolve `SEGUE`, e o
 * `responder` pergunta ao arquivo seguinte, na ordem de sempre.
 */
import { quantos } from '../../../backend/src/kernel/common/quantos';
import { isoNaInstituicao } from '../../../backend/src/kernel/common/tempo';
import { ITENS_QUE_NAO_SE_APLICAM, numerosDoCns, recusaDosDadosDoCadastro } from '../../../backend/src/modules/people/dados-do-cadastro.regra';
import { recusaDasDatasDoCadastro } from '../../../backend/src/modules/people/datas-do-cadastro.regra';
import { ESCREVE_ENCONTRO, LE_ENCONTRO, rotuloDoLocal, TIPOS_DE_ENCONTRO } from '../../../backend/src/modules/people/encontros-e-visitas.regra';
import { ErroApi } from '../api';
import type { Casa } from '../mock-casa';
import { SEGUE } from './segue';
import type { Kid } from './tipos';

export function rotasCadastro(aCasa: Casa, rota: string, seg: string[], q: URLSearchParams,
                   b: any, metodo: string): unknown {
  if (rota.startsWith('/people/kitchen-requests/folha/lanches')) return aCasa.folhaDaCozinha('lanches', aCasa.eu);
  if (rota.startsWith('/people/kitchen-requests/folha/cestas')) return aCasa.folhaDaCozinha('cestas', aCasa.eu);
  if (rota.startsWith('/people/kitchen-requests/folha/restricoes')) return aCasa.folhaDaCozinha('restricoes', aCasa.eu);

  if (rota === '/people/kitchen-requests/export/lanches') return aCasa.docxDaCozinha('lanches', aCasa.eu);
  if (rota === '/people/kitchen-requests/export/cestas') return aCasa.docxDaCozinha('cestas', aCasa.eu);
  if (rota === '/people/kitchen-requests/export/restricoes') return aCasa.docxDaCozinha('restricoes', aCasa.eu);
  if (rota.startsWith('/people/kitchen-requests/summary')) {
    return aCasa.resumoDaCozinha();
  }
  if (rota.startsWith('/people/kitchen-requests') && metodo === 'GET' && seg[3] !== 'history') {
    return aCasa.PEDIDOS_COZINHA.map(({ historico: _h, ...p }) => ({ ...p, lote: p.lote ?? null, edicoes: p.edicoes ?? 0 }));
  }
  if (rota === '/people/kitchen-requests' && metodo === 'POST') {
    if (!['educador', 'lider_diurno', 'lider_noturno_geral', 'equipe_tecnica',
          'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      throw new ErroApi(403, 'Sem acesso aos pedidos da cozinha.');
    }
    if (String(b.finalidade ?? '').trim().length < 5) {
      throw new ErroApi(400, 'Escreva para que serve. "1 lanche" sem finalidade obriga '
        + 'a cozinha a adivinhar.');
    }
    /* "Selecionar todos" (fase 162): um pedido por criança, tudo ou nada. */
    if (Array.isArray(b.pessoas)) {
      const pessoas = [...new Set((b.pessoas as string[]).map(String))];
      if (!pessoas.length) throw new ErroApi(400, 'Marque pelo menos uma criança.');
      if (pessoas.some((id) => !aCasa.todosKids().some((k) => k.id === id))) {
        throw new ErroApi(404, 'Uma das crianças marcadas não está nesta casa. Nada foi registrado. Confira a lista.');
      }
      const lote = `lote-${aCasa.uid()}`;
      const ids = pessoas.map((pid, i) => {
        const id = `kr${aCasa.PEDIDOS_COZINHA.length + 1}-${i}`;
        aCasa.PEDIDOS_COZINHA.unshift({
          id, tipo: b.tipo, personId: pid, paraQuem: aCasa.todosKids().find((k) => k.id === pid)?.nome ?? '—',
          em: b.em, quantidade: Number(b.quantidade), finalidade: String(b.finalidade).trim(),
          observacao: b.observacao || null, entregarA: b.entregarA || null,
          status: 'aberto', motivoCancelamento: null, pedidoPor: aCasa.eu.fullName,
          pedidoEm: new Date().toISOString(), lote, edicoes: 0, historico: [] });
        return id;
      });
      return { ids, lote, aviso: `${ids.length} pedidos registrados, um por criança. Cada um pode ser cancelado sozinho.` };
    }
    aCasa.PEDIDOS_COZINHA.unshift({
      id: `kr${aCasa.PEDIDOS_COZINHA.length + 1}`, tipo: b.tipo, personId: b.personId ?? null,
      paraQuem: b.personId
        ? (aCasa.todosKids().find((k) => k.id === b.personId)?.nome ?? '—') : 'Casa toda',
      em: b.em, quantidade: Number(b.quantidade), finalidade: String(b.finalidade).trim(),
      observacao: b.observacao || null, entregarA: b.entregarA || null,
      status: 'aberto', motivoCancelamento: null,
      pedidoPor: aCasa.eu.fullName, pedidoEm: new Date().toISOString(),
    });
    return { id: `kr${aCasa.PEDIDOS_COZINHA.length}` };
  }
  /* Editar, até o dia, com o antes guardado (fase 162) — as mesmas recusas do servidor. */
  if (seg[0] === 'people' && seg[1] === 'kitchen-requests' && seg[3] === 'edit' && metodo === 'POST') {
    const p = aCasa.PEDIDOS_COZINHA.find((x) => x.id === seg[2]);
    if (!p) throw new ErroApi(404, 'Pedido não encontrado.');
    if (p.pedidoPor !== aCasa.eu.fullName
        && !['coordenador', 'equipe_tecnica', 'lider_diurno', 'lider_noturno_geral', 'gestor_geral'].includes(aCasa.eu.role)) {
      throw new ErroApi(403, 'Editar é de quem fez o pedido, da coordenação, da técnica ou do líder.');
    }
    if (p.status !== 'aberto') throw new ErroApi(409, 'Este pedido foi cancelado; não se edita.');
    if (p.em < aCasa.HOJE) {
      throw new ErroApi(409, 'A data deste pedido já passou. A cozinha já serviu. Se foi errado, cancele com o motivo.');
    }
    if (b.em && String(b.em) < aCasa.HOJE) throw new ErroApi(400, 'A nova data não pode estar no passado.');
    if (String(b.motivo ?? '').trim().length < 5) {
      throw new ErroApi(400, 'Escreva o motivo da mudança (pelo menos 5 caracteres).');
    }
    const antes = { data: p.em, quantidade: p.quantidade, finalidade: p.finalidade };
    if (b.em) p.em = String(b.em);
    if (b.quantidade != null) p.quantidade = Number(b.quantidade);
    if (b.finalidade) p.finalidade = String(b.finalidade).trim();
    const depois = { data: p.em, quantidade: p.quantidade, finalidade: p.finalidade };
    if (JSON.stringify(antes) === JSON.stringify(depois)) throw new ErroApi(400, 'Nada mudou no pedido.');
    p.historico = [...(p.historico ?? []), { id: aCasa.uid(), antes, depois, motivo: String(b.motivo).trim(),
                                             em: new Date().toISOString(), por: aCasa.eu.fullName }];
    p.edicoes = p.historico.length;
    return { ok: true, aviso: 'Pedido editado. A versão anterior fica no histórico, com o seu motivo.' };
  }
  if (seg[0] === 'people' && seg[1] === 'kitchen-requests' && seg[3] === 'history' && metodo === 'GET') {
    const p = aCasa.PEDIDOS_COZINHA.find((x) => x.id === seg[2]);
    if (!p) throw new ErroApi(404, 'Pedido não encontrado.');
    return p.historico ?? [];
  }
  if (seg[0] === 'people' && seg[1] === 'kitchen-requests' && seg[3] === 'cancel') {
    const p = aCasa.PEDIDOS_COZINHA.find((x) => x.id === seg[2]);
    if (!p) throw new ErroApi(404, 'Pedido não encontrado.');
    if (String(b.motivo ?? '').trim().length < 5) {
      throw new ErroApi(400, 'Escreva o motivo. A cozinha pode já ter comprado, e ela '
        + 'vai ler isto.');
    }
    if (p.status === 'cancelado') throw new ErroApi(409, 'Este pedido já estava cancelado.');
    /* Cancelar NÃO apaga: o pedido continua na lista e na folha. */
    p.status = 'cancelado';
    p.motivoCancelamento = String(b.motivo).trim();
    return { cancelado: true };
  }
  /* ---------- A saída da criança pelo portão (fase 207) ---------- */
  if (rota === '/people/portaria/acolhidos' && metodo === 'GET') {
    if (!['portaria', 'educador', 'lider_diurno', 'lider_noturno_geral', 'equipe_tecnica',
          'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      throw new ErroApi(404, 'Criança não encontrada nesta casa.');
    }
    const ROTULO: Record<string, string> = { liberada: 'pode sair sem acompanhante',
      acompanhada: 'só sai com acompanhante', suspensa: 'não pode sair sem acompanhante' };
    return aCasa.todosKids().map((k) => {
      const v = (aCasa.SAIDAS_SOZINHO[k.id] ?? [])[0];
      const fora = aCasa.SAIDAS_PORTAO.find((x) => x.personId === k.id && !x.voltouEm);
      /* O motivo NÃO sai daqui: o portão vê o que vale e quem decidiu. */
      return {
        personId: k.id, nome: k.nome, situacao: v?.status ?? null,
        rotulo: v ? ROTULO[v.status] : 'ainda sem decisão',
        podeSairSozinho: v?.status === 'liberada', onde: v?.onde ?? null, desde: v?.desde ?? null,
        quemDecidiu: v?.quem ?? null, foraDaCasa: false,
        saida: fora ? { id: fora.id, saiuEm: fora.saiuEm, sozinho: fora.sozinho, comQuem: fora.comQuem,
                        destino: fora.destino, voltaPrevista: fora.voltaPrevista,
                        passouDaHora: !!fora.voltaPrevista && Date.parse(fora.voltaPrevista) < Date.now() } : null,
      };
    }).sort((a, b) => a.nome.localeCompare(b.nome));
  }
  if (rota === '/people/portaria/saidas' && metodo === 'POST') {
    const pid = String(b.personId ?? '');
    if (!aCasa.todosKids().some((k) => k.id === pid)) throw new ErroApi(404, 'Criança não encontrada nesta casa.');
    if (aCasa.SAIDAS_PORTAO.some((x) => x.personId === pid && !x.voltouEm)) {
      throw new ErroApi(409, 'Esta criança já está com uma saída aberta. Registre a volta antes.');
    }
    const v = (aCasa.SAIDAS_SOZINHO[pid] ?? [])[0];
    if (b.sozinho === true && v?.status !== 'liberada') {
      throw new ErroApi(400, v
        ? 'Esta criança não pode sair sem acompanhante agora. Ela só sai com acompanhante; '
          + 'se for preciso, chame o líder do plantão.'
        : 'A equipe ainda não registrou autorização para esta criança sair sem acompanhante. '
          + 'Ela só sai com acompanhante; se for preciso, chame o líder do plantão.');
    }
    if (b.sozinho !== true && String(b.comQuem ?? '').trim().length < 3) {
      throw new ErroApi(400, 'Escreva com quem vai: o nome de quem responde pela criança fora da casa.');
    }
    let volta: string | null = null;
    if (b.volta) {
      const t = Date.parse(isoNaInstituicao(aCasa.HOJE, b.volta));
      volta = new Date(t < Date.now() ? t + 86400_000 : t).toISOString();
    }
    const id = aCasa.uid();
    aCasa.SAIDAS_PORTAO.unshift({ id, personId: pid, sozinho: b.sozinho === true,
      comQuem: b.sozinho === true ? null : String(b.comQuem).trim(), destino: b.destino || null,
      voltaPrevista: volta, saiuEm: new Date().toISOString(), quemSaida: aCasa.eu.fullName,
      voltouEm: null, quemVolta: null, notaSaida: b.nota || null, notaVolta: null });
    return { id, aviso: `Saída registrada às ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })}.` };
  }
  if (seg[0] === 'people' && seg[1] === 'portaria' && seg[2] === 'saidas' && seg[4] === 'volta' && metodo === 'POST') {
    const x = aCasa.SAIDAS_PORTAO.find((y) => y.id === seg[3]);
    if (!x) throw new ErroApi(404, 'Saída não encontrada.');
    if (x.voltouEm) throw new ErroApi(409, 'A volta desta saída já foi registrada.');
    const quando = b.voltouEm ? Date.parse(b.voltouEm) : Date.now();
    if (Number.isNaN(quando) || quando < Date.parse(x.saiuEm) || quando > Date.now() + 5 * 60_000) {
      throw new ErroApi(400, 'A hora da volta tem de ser depois da saída, e não pode ser mais tarde que agora.');
    }
    if (quando < Date.now() - 15 * 60_000 && String(b.nota ?? '').trim().length < 10) {
      throw new ErroApi(400, 'A volta está sendo registrada bem depois de acontecer. Escreva em uma frase o que houve (mínimo 10 letras).');
    }
    x.voltouEm = new Date(quando).toISOString(); x.quemVolta = aCasa.eu.fullName; x.notaVolta = b.nota || null;
    return { aviso: `Volta registrada${b.voltouEm ? ` às ${new Date(quando).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' })}` : ''}.` };
  }
  if (seg[0] === 'people' && seg[2] === 'saidas' && seg.length === 3 && metodo === 'GET') {
    if (aCasa.eu.role === 'portaria' || aCasa.eu.role === 'cozinha') throw new ErroApi(404, 'Não encontrado.');
    return aCasa.SAIDAS_PORTAO.filter((x) => x.personId === seg[1])
      .map(({ personId: _p, ...resto }) => resto);
  }

  if (rota.startsWith('/people/outing-permissions')) {
    const hoje = new Date().toISOString().slice(0, 10);
    return Object.entries(aCasa.SAIDAS_SOZINHO).flatMap(([pid, hist]) => {
      const v = hist[0];
      /* Quem está simplesmente liberado não volta: a lista inteira todo dia
         vira paisagem, e o que se ignora deixa de ser aviso. */
      if (!v || v.status === 'liberada') return [];
      return [{
        personId: pid, quem: aCasa.todosKids().find((k) => k.id === pid)?.nome ?? '—',
        status: v.status, motivo: v.motivo, ate: v.ate,
        aRevisar: !!v.ate && v.ate <= hoje,
        /* Desde quando vale e quem decidiu (fase 276), como o servidor. */
        desde: v.desde, decididoPor: v.quem, onde: v.onde,
      }];
    });
  }
  if (seg[0] === 'people' && seg[2] === 'outing-permission') {
    const hoje = new Date().toISOString().slice(0, 10);
    if (metodo === 'GET') {
      const hist = aCasa.SAIDAS_SOZINHO[seg[1]] ?? [];
      const v = hist[0];
      return {
        /* `null` = sem definição. Ausência NÃO é liberação. */
        vigente: v ? { ...v, aRevisar: !!v.ate && v.ate <= hoje } : null,
        historico: hist.map((h, i) => ({
          ...h, ateQuando: i === 0 ? null : hist[i - 1].desde,
        })),
      };
    }
    /* Desde 12/10, a equipe da casa decide (fase 207). */
    if (!['educador', 'lider_diurno', 'lider_noturno_geral', 'equipe_tecnica', 'coordenador'].includes(aCasa.eu.role)) {
      throw new ErroApi(403, 'Quem decide sobre sair sem acompanhante é a equipe da casa: educador, líder, '
        + 'equipe técnica ou coordenação.');
    }
    if (String(b.motivo ?? '').trim().length < 10) {
      throw new ErroApi(400, 'Escreva o motivo. Quem for conversar com o adolescente '
        + 'na porta precisa dele.');
    }
    if (b.status === 'suspensa' && !b.ate) {
      throw new ErroApi(400, 'Escreva até quando vale a medida. Na data, a equipe revê.');
    }
    aCasa.SAIDAS_SOZINHO[seg[1]] = [
      { status: b.status, motivo: String(b.motivo).trim(), onde: b.onde || null,
        ate: b.ate || null, desde: new Date().toISOString(), quem: aCasa.eu.fullName },
      ...(aCasa.SAIDAS_SOZINHO[seg[1]] ?? []),
    ];
    return { definida: true };
  }
  /*
   * O RELATO DA CONVIVÊNCIA (fase 122) — sem prazo, e quantas vezes precisar.
   *
   * Recusa pelos MESMOS motivos e com as MESMAS frases do servidor. E NÃO há
   * conferência de cargo: *"pode ser registrado quantas vezes for necessário,
   * por qualquer educador"* — quem alcança a casa escreve. Um mock que
   * recusasse ao educador ensaiaria uma tela que não existe (§6.14).
   */
  if (seg[0] === 'people' && seg[1] === 'family-stays' && seg[3] === 'notes'
      && metodo === 'GET') {
    return aCasa.RELATOS_DA_CONVIVENCIA.filter((n) => n.saidaId === seg[2])
      .map((n) => ({ id: n.id, relato: n.relato, houveAlteracao: n.houveAlteracao,
                     por: n.por, quando: n.quando }));
  }
  if (seg[0] === 'people' && seg[1] === 'family-stays' && seg[3] === 'notes'
      && metodo === 'POST') {
    const f = aCasa.CONVIVENCIAS.find((x) => x.id === seg[2]);
    if (!f) throw new ErroApi(404, 'Saída para convivência familiar não encontrada.');
    const relato = String(b.relato ?? '').trim();
    if (relato.length < 10) {
      throw new ErroApi(400,
        'Escreva o que foi observado ou o que ela contou (pelo menos 10 caracteres). '
        + 'Não há prazo nenhum aqui: se ainda não há o que registrar, deixe para depois.');
    }
    const alteracao = b.houveAlteracao === true;
    aCasa.RELATOS_DA_CONVIVENCIA.push({
      id: `rel-${aCasa.RELATOS_DA_CONVIVENCIA.length + 1}`, saidaId: f.id, personId: f.personId,
      relato, houveAlteracao: alteracao, por: aCasa.eu.fullName, quando: new Date().toISOString(),
    });
    return {
      id: `rel-${aCasa.RELATOS_DA_CONVIVENCIA.length}`,
      aviso: alteracao
        ? 'Registrado. A equipe técnica e a coordenação foram avisadas de que há alteração '
          + 'a olhar — o aviso não leva o texto, só diz onde ele está.'
        : 'Registrado no perfil dela. Este espaço continua aberto: se ela contar mais '
          + 'alguma coisa daqui a um mês, é só escrever de novo.',
    };
  }
  /*
   * ATENÇÃO À ORDEM: este `startsWith` é um CURINGA, e ele casa também com
   * `/people/family-stays/<id>/notes`. As rotas do relato vêm ACIMA por isso.
   *
   * Com elas embaixo, a folha do relato abria com uma linha fantasma — "—
   * Invalid Date" —, porque recebia a lista de quem está fora no lugar dos
   * relatos. É exatamente a falha 3 do `contrato-rotas.spec` ("a rota casa por
   * CURINGA"), acontecendo dentro do servidor de mentira: não dá 404, dá
   * resposta errada. O servidor de verdade não erra isso, e o mock respondendo
   * DIFERENTE dele é o §6.14.
   */
  if (rota.startsWith('/people/family-stays') && metodo === 'GET') {
    /* O servidor de mentira responde o que o servidor responde: as duas
       janelas de aviso saem do relógio, não de um campo gravado. */
    const agora = Date.now();
    /* Só quem está fora AGORA: as encerradas continuam guardadas, para a
       passagem e a ATA do turno em que a criança voltou. */
    /* Na ordem do servidor: quem volta primeiro vem primeiro
       (`ORDER BY expected_return_at`, 1010). */
    return aCasa.CONVIVENCIAS.filter((f) => f.status !== 'encerrada')
      .slice().sort((a, z) => a.retornoPrevisto.localeCompare(z.retornoPrevisto))
      .map((f) => {
      const prev = new Date(f.retornoPrevisto).getTime();
      return {
        id: f.id, personId: f.personId, quem: f.quem, comQuem: f.comQuem,
        vinculo: f.vinculo, saiuEm: f.saiuEm, retornoPrevisto: f.retornoPrevisto,
        avisar: agora >= prev - 3600_000 && agora < prev,
        atrasado: agora >= prev,
        finalidade: f.finalidade,
      };
    });
  }
  if (rota === '/people/family-stays' && metodo === 'POST') {
    if (!['equipe_tecnica', 'coordenador', 'lider_diurno', 'gestor_geral'].includes(aCasa.eu.role)) {
      throw new ErroApi(403, 'Só a equipe técnica, a coordenação ou o líder do turno '
        + 'registram uma saída para convivência familiar.');
    }
    const kid = aCasa.todosKids().find((k) => k.id === b.personId);
    const contato = aCasa.contatosDe(b.personId).find((c: any) => c.id === b.contatoId);
    if (!contato) throw new ErroApi(404, 'Contato não encontrado.');
    /* A recusa que importa, e ela é BARRA — não aviso. */
    if (contato.restrito) {
      throw new ErroApi(403, 'Este contato está marcado com aproximação restrita. A criança '
        + 'não pode sair com ele. Fale com a equipe técnica antes de qualquer combinação.');
    }
    if (aCasa.CONVIVENCIAS.some((f) => f.personId === b.personId && f.status !== 'encerrada')) {
      throw new ErroApi(409, 'Já existe uma saída em aberto para esta criança.');
    }
    aCasa.CONVIVENCIAS.push({
      id: `fs-${aCasa.CONVIVENCIAS.length + 1}`, personId: b.personId,
      quem: kid?.nome ?? '—', comQuem: contato.nome, vinculo: contato.vinculo,
      saiuEm: b.inicio, retornoPrevisto: b.retornoPrevisto,
      finalidade: b.finalidade || null, status: 'em_andamento',
    });
    return { id: `fs-${aCasa.CONVIVENCIAS.length}` };
  }
  if (seg[0] === 'people' && seg[1] === 'family-stays' && seg[3] === 'return') {
    const f = aCasa.CONVIVENCIAS.find((x) => x.id === seg[2]);
    if (!f) throw new ErroApi(404, 'Saída não encontrada.');
    if (f.status === 'encerrada') {
      throw new ErroApi(409, 'O retorno desta saída já foi registrado.');
    }
    const quando = String(b.quando ?? new Date().toISOString());
    if (new Date(quando) < new Date(f.saiuEm)) {
      throw new ErroApi(400, 'A hora da chegada é anterior à da saída. Confira o horário: '
        + 'o retorno lançado antes da saída apareceria na passagem de um turno em que ela '
        + 'ainda não tinha ido.');
    }
    /* ENCERRA, não apaga: é o retorno que a passagem e a ATA deste turno
       mostram (1070). Apagar a linha fazia o eco não ter o que ecoar. */
    f.status = 'encerrada';
    f.voltouEm = quando;
    f.recebidaPor = aCasa.eu.fullName;
    f.comoChegou = String(b.nota ?? '').trim() || null;
    f.trouxe = String(b.trouxe ?? '').trim() || null;
    return { encerrada: true };
  }
  if (rota === '/people' && metodo === 'GET') {
    /* O servidor exige a casa (fase 331): o protótipo aceitava sem ela, e duas folhas que
       pediam a lista sem a casa funcionavam só aqui. */
    if (!q.get('houseId')) return new aCasa.Recusa(400, 'Abra uma casa para ver a lista das crianças.');
    return aCasa.todosKids().map((k) => ({
      id: k.id, nome: k.nome, nomeCivil: k.civil, idade: k.idade, nascimento: k.nascimento,
      temFoto: !!k.foto,
      cpf: k.semCpf ? null : `***.***.${k.cpfNumero?.slice(6, 9) ?? '123'}-**`, cpfPendente: !!k.semCpf,
      alertasEssenciais: aCasa.alertasDe(k).length, restricoesAlimentares: aCasa.restricoesDe(k).length,
      /* Onde ela está — o FATO e o lugar, para todo mundo da casa. Nunca o
       * motivo, que continua atrás do alcance da internação. */
      noHospital: aCasa.INTERNACOES.find(
        (i) => i.acolhidoId === k.id && i.status === 'em_andamento')?.hospital,
    }));
  }
  if (rota === '/people/admission/options') {
    return {
      motivos: [['negligencia', 'Negligência'], ['abandono', 'Abandono'],
        ['violencia_fisica', 'Violência física'], ['violencia_psicologica', 'Violência psicológica'],
        ['violencia_sexual', 'Violência sexual'], ['trabalho_infantil', 'Trabalho infantil'],
        ['situacao_de_rua', 'Situação de rua'],
        ['dependencia_quimica_do_responsavel', 'Dependência química do responsável'],
        ['orfandade', 'Orfandade'], ['ausencia_de_responsavel', 'Ausência de responsável'],
        ['entrega_voluntaria', 'Entrega voluntária'], ['outro', 'Outro'],
      ].map(([cod, label]) => ({ cod, label })),
      orgaos: [['vara_da_infancia', 'Vara da Infância e Juventude'],
        ['conselho_tutelar', 'Conselho Tutelar'], ['ministerio_publico', 'Ministério Público'],
        ['delegacia', 'Delegacia'], ['outro', 'Outro'],
      ].map(([cod, label]) => ({ cod, label })),
      medidas: [['acolhimento_institucional', 'Acolhimento institucional'],
        ['acolhimento_familiar', 'Acolhimento familiar'],
        ['medida_protetiva_outra', 'Outra medida protetiva'],
      ].map(([cod, label]) => ({ cod, label })),
    };
  }
  if (rota === '/people/check-cpf') {
    /* A MESMA CONFERÊNCIA DO SERVIDOR (fase 318). Até aqui todo CPF que terminava
       em 0 fingia ser de uma criança do acervo, e o cadastro travava no número que
       todo mundo digita para testar (123.456.789-00). Agora o número tem de fechar
       a conta, e o perfil existente é procurado pelo CPF que está cadastrado. */
    const digitos = String(b.cpf ?? '').replace(/\D/g, '');
    if (!aCasa.cpfConfere(digitos)) return new aCasa.Recusa(400, 'CPF inválido. Confira os números digitados.');
    const saiu = aCasa.ACERVO.find((a) => a.kid.cpfNumero === digitos);
    if (saiu) {
      return { situacao: 'no_acervo', personId: saiu.kid.id,
               acao: 'Iniciar retorno — novo episódio no mesmo perfil' };
    }
    const aqui = aCasa.todosKids().find((k) => k.cpfNumero === digitos);
    if (aqui) {
      return { situacao: 'ativo_mesma_casa', personId: aqui.id,
               acao: 'Abrir o perfil existente nesta casa' };
    }
    return { situacao: 'livre', personId: null, acao: 'Cadastrar novo acolhido' };
  }
  /* A chegada de noite, pelo plantão (decisão de 28/09): as mesmas recusas do servidor. */
  if (rota === '/people/chegada' && metodo === 'POST') {
    if (!['educador', 'lider_diurno', 'lider_noturno_geral', 'equipe_tecnica', 'coordenador',
          'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Registram a chegada o educador, os líderes, a equipe técnica e a coordenação da casa.');
    }
    if (String(b.nome ?? '').trim().length < 3) {
      return new aCasa.Recusa(400, 'Escreva o nome como a criança se apresentou. Se ela não disse, escreva como a chamam.');
    }
    const idade = Number(b.idadeAproximada);
    if (b.idadeAproximada === null || b.idadeAproximada === '' || !Number.isInteger(idade)) {
      return new aCasa.Recusa(400, 'Informe a idade aproximada, em anos. Pode ser um palpite: a técnica corrige de manhã.');
    }
    if (idade < 0 || idade > 21) return new aCasa.Recusa(400, 'A idade aproximada vai de 0 a 21 anos.');
    if (String(b.trazidaPor ?? '').trim().length < 3) {
      return new aCasa.Recusa(400, 'Escreva quem trouxe a criança: o Conselho Tutelar, a Brigada, a família.');
    }
    const ano = Number(aCasa.HOJE.slice(0, 4)) - idade;
    const novo: Kid = {
      id: aCasa.uid(), nome: String(b.nome).trim(), civil: String(b.nome).trim(), nascimento: `${ano}-01-01`,
      idade, cuidado: '', serie: '—', turno: '—',
      semCpf: true, provisorio: `PROV-${aCasa.uid().toUpperCase()}`,
      judicial: { motivo: '—', detalhe: '', medida: 'Acolhimento institucional', orgao: '—',
                  vara: '', processo: '', guia: '', guiaEm: '' },
    };
    aCasa.NOVOS.push(novo);
    const acima = aCasa.todosKids().length > 20;
    return {
      personId: novo.id, episodeId: aCasa.uid(), acimaDoLimite: acima,
      aviso: 'Chegada registrada. A criança já está na casa, na chamada e na ATA. A equipe técnica '
        + 'foi avisada para completar o cadastro.'
        + (acima ? ' A casa está no limite de vagas: a coordenação vai conferir.' : ''),
    };
  }
  if (rota === '/people/admission') {
    const acima = aCasa.todosKids().length + 1 > 20;
    if (acima && String(b.acolhimento?.capacityReason ?? '').trim().length < 15) {
      return new aCasa.Recusa(409, 'A casa está no limite de vagas. Para acolher assim mesmo, '
        + 'descreva a justificativa. Ela fica registrada com o seu nome.');
    }
    /* As datas que a pressa troca (fase 319): a mesma regra do servidor e da tela. */
    const recusaDeData = recusaDasDatasDoCadastro({ nascimento: b.pessoa?.birthDate,
      acolhimento: b.acolhimento?.admittedOn, guia: b.judicial?.guideDate }, aCasa.HOJE);
    if (recusaDeData) return new aCasa.Recusa(400, recusaDeData);
    /* RG, cartão SUS, filiação e raça/cor (fase 326): a mesma regra do servidor. */
    const recusaDosDados = recusaDosDadosDoCadastro(b.pessoa ?? {});
    if (recusaDosDados) return new aCasa.Recusa(400, recusaDosDados);
    const semCpf = !String(b.pessoa?.cpf ?? '').trim();
    const cpfNumero = String(b.pessoa?.cpf ?? '').replace(/\D/g, '');
    if (!semCpf && !aCasa.cpfConfere(cpfNumero)) return new aCasa.Recusa(400, 'CPF inválido. Confira os números digitados.');
    if (!semCpf && [...aCasa.todosKids(), ...aCasa.ACERVO.map((a) => a.kid)].some((k) => k.cpfNumero === cpfNumero)) {
      return new aCasa.Recusa(409, 'Já existe cadastro com este CPF. Abra o perfil existente em vez de duplicar.');
    }
    const nasc = String(b.pessoa?.birthDate ?? aCasa.HOJE);
    const novo: Kid = {
      id: aCasa.uid(), nome: b.pessoa?.socialName || b.pessoa?.fullName,
      civil: b.pessoa?.fullName, nascimento: nasc,
      idade: Math.max(0, new Date().getFullYear() - Number(nasc.slice(0, 4))),
      cuidado: b.pessoa?.essentialCare, serie: '—', turno: '—',
      semCpf, provisorio: semCpf ? `PROV-${aCasa.uid().toUpperCase()}` : undefined,
      cpfNumero: semCpf ? undefined : cpfNumero,
      /* A identificação complementar que o cadastro pede (fase 253): sem isto a
         criança cadastrada no protótipo perdia o gênero, a naturalidade e o NIS. */
      genero: b.pessoa?.gender || undefined, raca: b.pessoa?.race || undefined,
      naturalidade: b.pessoa?.birthplace || undefined, nis: b.pessoa?.nis || undefined,
      registroCivil: b.pessoa?.civilRegistry || undefined,
      rg: String(b.pessoa?.rg ?? '').trim() || undefined,
      cns: numerosDoCns(b.pessoa?.cns) || undefined,
      filiacao: String(b.pessoa?.filiation ?? '').trim() || undefined,
      judicial: {
        motivo: (aCasa.responder('/people/admission/options', [], q, {}, 'GET') as any)
          .motivos.find((m: any) => m.cod === b.judicial?.reasonCategory)?.label ?? '—',
        detalhe: b.judicial?.reasonDetail ?? '',
        medida: 'Acolhimento institucional',
        orgao: (aCasa.responder('/people/admission/options', [], q, {}, 'GET') as any)
          .orgaos.find((o: any) => o.cod === b.judicial?.determiningBody)?.label ?? '—',
        vara: b.judicial?.courtName ?? '', processo: b.judicial?.processNumber ?? '',
        guia: b.judicial?.guideNumber ?? '', guiaEm: b.judicial?.guideDate ?? '',
      },
    };
    /* A HISTÓRIA FICTÍCIA É SÓ DE QUEM JÁ ESTAVA (fase 253). As visitas de seis
       meses são semeadas na primeira vez que alguém abre a Portaria ou as visitas,
       para todas as crianças daquele momento: a criança cadastrada antes disso
       ganhava seis meses de visitas que não viveu, e uma família inventada (os
       contatos nascem do `familiaDe` para quem não tem nenhum). Semeia antes,
       e a criança nova começa sem contato. */
    aCasa.semearVisitas();
    aCasa.NOVOS.push(novo);
    aCasa.CONTATOS[novo.id] = [];
    /* A FICHA DA CHEGADA, como o servidor grava em `admission_record` (fase 253).
       Sem isto a criança cadastrada no protótipo nascia sem "Como ela chegou" e
       sem a referência familiar que a técnica acabou de escrever. */
    const ac = b.acolhimento ?? {};
    aCasa.ACOLHIMENTOS[novo.id] = {
      ingressoEm: String(ac.admittedOn ?? aCasa.HOJE).slice(0, 10),
      conduzidoPor: ac.broughtBy ?? '', municipioOrigem: ac.originCity ?? '',
      acolhimentoAnterior: ac.previousShelter ?? null, irmaos: ac.siblingsNote ?? null,
      referenciaFamiliar: ac.familyReference ?? null, chegada: ac.arrivalNote ?? '',
      acimaDoLimite: acima, justificativaLimite: acima ? String(ac.capacityReason ?? '') : null,
      ...(semCpf ? { motivoProvisorio: String(ac.provisionalReason ?? '') } : {}),
      cadastradoPor: aCasa.eu.fullName, cadastradoEm: new Date().toISOString(),
    };
    return {
      personId: novo.id, episodeId: aCasa.uid(), episodio: 1, cpfPendente: semCpf,
      acimaDoLimite: acima, capacidade: 20, ocupadas: aCasa.todosKids().length,
      aviso: acima
        ? `Cadastro feito com a casa acima do limite (${aCasa.todosKids().length} de 20). A justificativa ficou registrada.`
        : 'Acolhido cadastrado. Continue pelo perfil: saúde, escola e documentos.',
    };
  }
  /* CORRIGIR O CADASTRO (§6.2). Antes do ramo `:id`, e com o mesmo caminho do
     servidor: motivo obrigatório, campo que não mudou não vira correção. */
  /* Os encontros e as visitas (fase 352), como o servidor. */
  if (seg[0] === 'people' && seg[2] === 'encontros-e-visitas' && seg.length === 3) {
    if (!aCasa.kid(seg[1])) return new aCasa.Recusa(404, 'Acolhido não encontrado, ou fora do seu alcance.');
    const rotulos = TIPOS_DE_ENCONTRO as Record<string, string>;
    if (metodo === 'GET') {
      if (!LE_ENCONTRO.includes(aCasa.eu.role)) return new aCasa.Recusa(403, 'Os encontros e as visitas são lidos por quem cuida da criança.');
      const itens = [...(aCasa.ENCONTROS_E_VISITAS[seg[1]] ?? [])].sort((a, c) => (c.dia + c.em).localeCompare(a.dia + a.em));
      return { podeRegistrar: ESCREVE_ENCONTRO.includes(aCasa.eu.role),
        itens: itens.map((e) => ({ ...e, tipoRotulo: rotulos[e.tipo], localRotulo: rotuloDoLocal(e.tipo, e.local) })) };
    }
    if (metodo === 'POST') {
      if (!ESCREVE_ENCONTRO.includes(aCasa.eu.role)) {
        return new aCasa.Recusa(403, 'Registra o encontro ou a visita quem acompanhou: a equipe técnica, a coordenação, a gestão, os líderes e os educadores.');
      }
      const t = (k: string) => String(b[k] ?? '').trim();
      const tipo = t('tipo'), local = t('local'), orgao = t('orgao'), quem = t('quem'), relato = t('relato'), dia = t('dia');
      if (!(tipo in rotulos)) return new aCasa.Recusa(400, 'Escolha se foi encontro familiar, visita familiar ou visita institucional.');
      if (!['na_casa', 'fora'].includes(local)) return new aCasa.Recusa(400, 'Diga onde foi: na casa ou fora dela.');
      if (tipo === 'visita_institucional' && orgao.length < 2) {
        return new aCasa.Recusa(400, 'Diga qual órgão: por exemplo, Conselho Tutelar, CREAS, Fórum ou Ministério Público.');
      }
      if (quem.length < 2) return new aCasa.Recusa(400, 'Diga quem esteve: o nome e o vínculo, ou quem representou o órgão.');
      if (relato.length < 10) return new aCasa.Recusa(400, 'Conte como foi, com pelo menos 10 letras.');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return new aCasa.Recusa(400, 'Diga o dia em que aconteceu.');
      if (dia > aCasa.HOJE) return new aCasa.Recusa(400, 'O encontro ou a visita é registrado depois de acontecer: o dia não pode ser futuro.');
      const id = aCasa.uid();
      (aCasa.ENCONTROS_E_VISITAS[seg[1]] ??= []).push({ id, tipo, local, orgao: tipo === 'visita_institucional' ? orgao : null,
        quem, dia, relato, por: aCasa.eu.fullName, em: new Date().toISOString() });
      return { ok: true, id, aviso: `${rotulos[tipo]} ${tipo === 'encontro_familiar' ? 'registrado' : 'registrada'}, com o seu nome e o dia. Ele aparece na aba Família do perfil.` };
    }
  }
  /* O que não se aplica no cadastro (fase 330), como o servidor. */
  if (seg[0] === 'people' && seg[2] === 'cadastro' && seg[3] === 'nao-se-aplica' && metodo === 'POST') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Dizer que um item não se aplica é de quem cadastra: a equipe técnica, a coordenação e a gestão.');
    }
    if (!aCasa.kid(seg[1])) return new aCasa.Recusa(404, 'Acolhido não encontrado, ou fora do seu alcance.');
    if (!ITENS_QUE_NAO_SE_APLICAM.includes(String(b.item ?? ''))) return new aCasa.Recusa(400, 'Escolha o item do cadastro.');
    const motivo = String(b.motivo ?? '').trim();
    if (motivo.length < 10) return new aCasa.Recusa(400, 'Escreva por que não se aplica, com pelo menos 10 letras.');
    (aCasa.NAO_SE_APLICA[seg[1]] ??= []).push({ item: String(b.item), motivo, por: aCasa.eu.fullName,
      em: new Date().toISOString(), volta: b.volta === true });
    return { ok: true, aviso: b.volta === true
      ? 'Registrado, com o seu nome e o porquê. O cartão do cadastro volta a pedir este item.'
      : 'Registrado, com o seu nome e o porquê. O cartão do cadastro não pede mais este item.' };
  }
  if (seg[0] === 'people' && seg[2] === 'corrigir-identificacao' && metodo === 'POST') {
    const k = aCasa.kid(seg[1]);
    if (!k) return new aCasa.Recusa(404, 'Acolhido não encontrado, ou fora do seu alcance.');
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Corrigir a identificação é da equipe técnica e da coordenação.');
    }
    if (String(b.motivo ?? '').trim().length < 10) {
      return new aCasa.Recusa(400,
        'Escreva por que o cadastro está sendo corrigido. Quem ler o caso daqui a um ano '
        + 'precisa saber por que o nome mudou. "erro" não explica nada.');
    }
    if (b.nascimento) {
      const recusaDeData = recusaDasDatasDoCadastro({ nascimento: String(b.nascimento) }, aCasa.HOJE);
      if (recusaDeData) return new aCasa.Recusa(400, recusaDeData);
    }
    if (b.nome !== undefined && String(b.nome).trim().length < 2) {
      return new aCasa.Recusa(400,
        'Nome civil e data de nascimento não podem ficar em branco. Se o que está lá é '
        + 'provisório, corrija para o que a certidão diz.');
    }
    const trocas: [string, string, string | null, string | null][] = [];
    /* Os três da lista da casa passam pela MESMA porta do nome — com motivo,
     * e deixando o que constava antes. */
    for (const [campo, rotulo, chave] of [
      ['rg', 'RG', 'rg'], ['cns', 'Cartão SUS', 'cns'], ['filiacao', 'Filiação', 'filiacao'],
    ] as const) {
      const enviado = (b as any)[campo];
      const atual = (k as any)[chave] ?? null;
      if (enviado !== undefined && (enviado || null) !== atual) {
        trocas.push([chave, rotulo, atual, enviado ? String(enviado) : null]);
        (k as any)[chave] = enviado ? String(enviado) : undefined;
      }
    }
    /* O CPF que chegou depois (fase 318): a mesma conferência do servidor, e a
       lista de correções diz que mudou sem mostrar o número. */
    if (b.cpf !== undefined && b.cpf !== null && String(b.cpf).trim() !== '') {
      const d = String(b.cpf).replace(/\D/g, '');
      if (!aCasa.cpfConfere(d)) return new aCasa.Recusa(400, 'CPF inválido. Confira os números digitados.');
      if (d !== k.cpfNumero) {
        if ([...aCasa.todosKids(), ...aCasa.ACERVO.map((a) => a.kid)].some((x) => x.id !== k.id && x.cpfNumero === d)) {
          return new aCasa.Recusa(409, 'Este CPF já está no cadastro de outra criança. Confira o número; se for a mesma '
            + 'criança, fale com a coordenação antes de seguir.');
        }
        trocas.push(['cpf', 'CPF', k.semCpf ? '(estava em branco)' : '(havia um CPF)',
                     '(passou a ter CPF)']);
        k.cpfNumero = d; k.semCpf = false; k.provisorio = undefined;
      }
    }
    if (b.nome !== undefined && String(b.nome).trim() !== k.civil) {
      trocas.push(['full_name', 'Nome civil', k.civil, String(b.nome).trim()]);
      k.civil = String(b.nome).trim();
    }
    if (b.nomeSocial !== undefined && (b.nomeSocial ?? '') !== k.nome) {
      trocas.push(['social_name', 'Nome social', k.nome, b.nomeSocial ? String(b.nomeSocial) : null]);
      k.nome = b.nomeSocial ? String(b.nomeSocial) : k.civil;
    }
    if (b.nascimento !== undefined && String(b.nascimento) !== k.nascimento) {
      trocas.push(['birth_date', 'Data de nascimento', k.nascimento, String(b.nascimento)]);
      k.nascimento = String(b.nascimento);
      k.idade = new Date().getFullYear() - Number(String(b.nascimento).slice(0, 4));
    }
    if (!trocas.length) {
      return { corrigidos: 0,
        aviso: 'Nada mudou: o que você enviou é igual ao que já estava. Nenhuma correção foi '
          + 'registrada — uma lista de correções cheia de linhas iguais é uma lista que '
          + 'ninguém lê.' };
    }
    for (const [, campo, antes, depois] of trocas) {
      aCasa.CORRECOES.unshift({ id: aCasa.uid(), personId: k.id, campo, antes, depois,
        motivo: String(b.motivo).trim(), por: aCasa.eu.fullName, quando: new Date().toISOString() });
    }
    return { corrigidos: trocas.length,
      aviso: `${quantos(trocas.length, 'campo corrigido', 'campos corrigidos')}. O que estava antes continua registrado, `
        + 'com o seu nome, o horário e o motivo — e aparece no perfil para quem cuida da criança.' };
  }
  return SEGUE;
}
