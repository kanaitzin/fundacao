/*
 * O SERVIDOR DE MENTIRA DE UMA CASA: a ATA do turno, a escala e os episódios.
 *
 * Estas rotas moravam no `responder` do `mock-casa.ts` e vieram para cá na fase 384, só
 * mudando de lugar: cada bloco na mesma ordem, com as mesmas frases. O estado da casa é o
 * `aCasa` (`Casa`), que a fábrica monta; o que não for deste assunto devolve `SEGUE`, e o
 * `responder` pergunta ao arquivo seguinte, na ordem de sempre.
 */
import { bytesDoBase64, recusaDosAnexos } from '../../../backend/src/kernel/arquivos/anexos-da-mensagem.regra';
import { quantos } from '../../../backend/src/kernel/common/quantos';
import { isoNaInstituicao } from '../../../backend/src/kernel/common/tempo';
import { cargoNoDocumento, nomeDoArquivo as nomeDaFolha } from '../../../backend/src/kernel/documentos/folha';
import { folhaDaEscala } from '../../../backend/src/modules/identity/escala-folha';
import { acompanhaCrianca } from '../../../backend/src/modules/identity/quem-acompanha.regra';
import { CLASSIFICACOES_EPISODIO } from '../../../backend/src/modules/shifts/ata-secoes';
import { timbreEmBytes } from '../timbre';
import type { Casa } from '../mock-casa';
import { SEGUE } from './segue';
import type { RascunhoMock } from './tipos';

export function rotasAtaEEscala(aCasa: Casa, rota: string, seg: string[], q: URLSearchParams,
                   b: any, metodo: string): unknown {
  // ------------------------------------------------------------------ ATA
  /*
   * A ATA DO TURNO ANTERIOR (0970). Palavra fixa ANTES de `/shifts/:id`: os
   * dois roteadores decidem por segmento, e trocar a ordem faria a consulta
   * virar busca de um plantão chamado "anterior".
   */
  if (rota.startsWith('/shifts/anterior') && metodo === 'GET') {
    const anterior = aCasa.PLANTOES.find((p) => p.id === 's0');
    if (!anterior) {
      return { existe: false,
        aviso: 'Ainda não há plantão anterior registrado nesta casa. O primeiro turno a fechar '
          + 'é o que a próxima equipe vai ler.' };
    }
    return { existe: true, ...(aCasa.responder(`/shifts/${anterior.id}`, ['shifts', anterior.id],
                                          q, {}, 'GET') as object) };
  }
  if (seg[0] === 'shifts' && seg[1] === 'ata-notes' && seg[2] === 'attachments' && seg[4] === 'file' && metodo === 'GET') {
    /* Quem lê a linha abre o anexo; o da linha restrita, só quem lê a restrita. */
    const linha = aCasa.LINHAS_ATA.find((l) => (l.anexos ?? []).some((x) => x.id === seg[3]));
    const x = linha?.anexos?.find((y) => y.id === seg[3]);
    if (!linha || !x || (linha.restrita && !aCasa.LE_RESTRITA.includes(aCasa.eu.role) && !aCasa.temLiberacao(linha.ataId, aCasa.eu.id))) {
      return new aCasa.Recusa(404, 'Anexo não encontrado, ou fora do seu alcance.');
    }
    return { nome: x.nome, tipo: x.tipo, conteudo: x.conteudo };
  }
  if (seg[0] === 'shifts' && seg[1] === 'ata' && seg[3] === 'write-requests' && metodo === 'GET') {
    const decide = aCasa.decideEscritaNaAta(seg[2], aCasa.eu.role);
    return {
      podeEscrever: aCasa.podeEscreverNaAta(seg[2], aCasa.eu.role, aCasa.eu.id), decide,
      pedidos: aCasa.PEDIDOS_DE_ESCRITA.filter((x) => x.ataId === seg[2] && (decide || x.quemId === aCasa.eu.id))
        .slice().reverse().map((x) => ({
          id: x.id, quem: x.quem, motivo: x.motivo, pedidoEm: x.em,
          situacao: x.autorizado === null ? 'esperando' : x.autorizado ? 'autorizado' : 'recusado',
          decidiu: x.decidiu, decididoEm: x.decididoEm, motivoDaDecisao: x.motivoDaDecisao,
        })),
    };
  }
  if (seg[0] === 'shifts' && seg[1] === 'ata' && seg[3] === 'write-request' && metodo === 'POST') {
    if (aCasa.eu.role === 'gestor_geral') return new aCasa.Recusa(403, 'O Gestor Geral lê a ATA e não registra nela.');
    if (aCasa.podeEscreverNaAta(seg[2], aCasa.eu.role, aCasa.eu.id)) return new aCasa.Recusa(400, 'Você já escreve nesta ATA.');
    const motivo = String(b.motivo ?? '').trim();
    if (motivo.length < 5) return new aCasa.Recusa(400, 'Escreva o motivo do pedido.');
    if (aCasa.PEDIDOS_DE_ESCRITA.some((x) => x.ataId === seg[2] && x.quemId === aCasa.eu.id && x.autorizado === null)) {
      return new aCasa.Recusa(400, 'O seu pedido para esta ATA já está esperando resposta.');
    }
    const id = aCasa.uid();
    aCasa.PEDIDOS_DE_ESCRITA.push({ id, ataId: seg[2], quemId: aCasa.eu.id, quem: aCasa.eu.fullName, motivo,
      em: new Date().toISOString(), autorizado: null, decidiu: null, decididoEm: null, motivoDaDecisao: null });
    return { id, aviso: 'Pedido registrado, com o seu motivo. O líder do turno ou a coordenação responde, e a resposta aparece aqui.' };
  }
  if (seg[0] === 'shifts' && seg[1] === 'ata-write-requests' && seg[3] === 'decide' && metodo === 'POST') {
    const pedido = aCasa.PEDIDOS_DE_ESCRITA.find((x) => x.id === seg[2]);
    if (!pedido) return new aCasa.Recusa(404, 'Não encontrado, ou fora do seu alcance.');
    if (!aCasa.decideEscritaNaAta(pedido.ataId, aCasa.eu.role)) return new aCasa.Recusa(403, 'Quem autoriza é o líder deste turno ou a coordenação.');
    if (pedido.autorizado !== null) return new aCasa.Recusa(400, 'Este pedido já foi respondido.');
    if (typeof b.autoriza !== 'boolean') return new aCasa.Recusa(400, 'Diga se o pedido está autorizado ou recusado.');
    pedido.autorizado = b.autoriza; pedido.decidiu = aCasa.eu.fullName;
    pedido.decididoEm = new Date().toISOString(); pedido.motivoDaDecisao = String(b.motivo ?? '').trim() || null;
    return { ok: true, aviso: b.autoriza
      ? 'Autorizado, com o seu nome. A pessoa passa a escrever nesta ATA, e em mais nenhuma.'
      : 'Recusado, com o seu nome. Quem pediu lê a resposta.' };
  }
  if (seg[0] === 'shifts' && seg[1] === 'ata' && seg[3] === 'notes' && metodo === 'POST') {
    /* A linha que sobe pela fila (fase 358) traz a hora do aparelho e o
       identificador; o reenvio encontra a linha. */
    const daFila = b.__daFila === true;
    const opId = String(b.__clientOpId ?? b.clientOpId ?? '');
    if (opId && aCasa.LINHAS_ATA.some((l: any) => l.clientOpId === opId && l.autorId === aCasa.eu.id)) {
      return { duplicada: true, aviso: 'Esta linha já estava registrada.' };
    }
    if (aCasa.ATAS.find((x) => x.id === seg[2])?.status === 'fechada') {
      return new aCasa.Recusa(409, 'Esta ATA já foi fechada e não recebe linha nova. Escreva na ATA do turno que está aberto, dizendo a hora do fato. Se o que falta é nesta ATA, a coordenação reabre e deixa adendo.');
    }
    if (!aCasa.podeEscreverNaAta(seg[2], aCasa.eu.role, aCasa.eu.id)) {
      return new aCasa.Recusa(403, 'Você não está na escala deste turno. Peça para escrever nesta ATA: o líder do turno ou a coordenação autoriza.');
    }
    const texto = String(b.texto ?? '').trim();
    if (texto.length < 3) return new aCasa.Recusa(400, 'Escreva a linha antes de registrar.');
    const restrita = b.restrita === true;
    if (restrita && !aCasa.LE_RESTRITA.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'A linha restrita é da coordenação, da equipe técnica e dos '
        + 'líderes. Quem escreve uma linha precisa poder relê-la depois.');
    }
    /* Até dez fotos ou documentos (fase 233), com o nome neutro, como no servidor:
       o nome que o arquivo tinha no aparelho não entra. */
    const lista: any[] = Array.isArray(b.anexos) ? b.anexos : [];
    const recusa = recusaDosAnexos(lista.map((a) => bytesDoBase64(String(a?.conteudo ?? ''))));
    if (recusa) return new aCasa.Recusa(400, recusa);
    const idLinha = aCasa.uid();
    const anexos = lista.map((a, k) => {
      const pdf = String(a.conteudo).startsWith('JVBER');
      const png = String(a.conteudo).startsWith('iVBOR');
      return { id: `${idLinha}-anexo-${k + 1}`, nome: pdf ? `documento-${k + 1}.pdf` : `foto-${k + 1}.${png ? 'png' : 'jpg'}`,
               tipo: pdf ? 'application/pdf' : png ? 'image/png' : 'image/jpeg',
               tamanho: bytesDoBase64(String(a.conteudo)), conteudo: String(a.conteudo) };
    });
    aCasa.LINHAS_ATA.push({ id: idLinha, ataId: seg[2], autorId: aCasa.eu.id, quem: aCasa.eu.fullName,
      cargo: aCasa.eu.role, texto, restrita,
      quando: daFila && b.__quando ? String(b.__quando) : new Date().toISOString(),
      escritaEm: new Date().toISOString(), anexos,
      ...(opId ? { clientOpId: opId } : {}), ...(daFila ? { semSinal: true } : {}) } as any);
    return { id: idLinha, anexos: anexos.length,
      aviso: restrita
        ? 'Linha registrada, restrita à coordenação, à equipe técnica e aos líderes. Quem não a '
          + 'alcança vê que ela existe, e não o que ela diz.'
        : 'Linha registrada com o seu nome. Ela não é reescrita: para corrigir, escreva outra.' };
  }

  // ---------------------------------------------------------------- ESCALA
  /*
   * A ESCALA (§5.12). Palavra fixa ANTES do `:id`, como no servidor: os dois
   * roteadores decidem por segmento, e `/escala/folha` cairia em
   * `/escala/:id/...` se a ordem se invertesse — foi o defeito da fase 60 no
   * mock, e o do arquivo das ATAS antes dele.
   */
  if (rota.startsWith('/escala/folha') && metodo === 'GET') {
    const de = String(q.get('de') ?? aCasa.HOJE);
    const ate = String(q.get('ate') ?? aCasa.HOJE);
    return folhaDaEscala({
      casa: `${aCasa.CASA.code} · ${aCasa.CASA.name}`,
      de, ate,
      linhas: aCasa.linhasDaEscalaParaFolha(de, ate),
      autor: { nome: aCasa.eu.fullName, cargo: cargoNoDocumento(aCasa.eu.role) },
    });
  }
  if (rota === '/escala/export' && metodo === 'POST') {
    const finalidade = String(b.finalidade ?? '').trim();
    if (finalidade.length < 10) {
      return new aCasa.Recusa(400, 'Descreva a finalidade da exportação (mínimo 10 caracteres).');
    }
    const de = String(b.de ?? aCasa.HOJE);
    const ate = String(b.ate ?? aCasa.HOJE);
    const folha = folhaDaEscala({
      casa: `${aCasa.CASA.code} · ${aCasa.CASA.name}`, de, ate,
      linhas: aCasa.linhasDaEscalaParaFolha(de, ate),
      autor: { nome: aCasa.eu.fullName, cargo: cargoNoDocumento(aCasa.eu.role) },
    });
    return {
      nomeArquivo: nomeDaFolha(folha.titulo),
      conteudoBase64: aCasa.gerarDocx(folha, timbreEmBytes()),
      aviso: 'Escala exportada em Word. A saída fica registrada com o seu nome, a finalidade e '
        + 'o horário.',
    };
  }
  /*
   * O RASCUNHO DO MÊS (fase 165), com as regras do servidor: cópia do mesmo
   * dia da semana quatro semanas antes (oito, se cair no próprio mês), um
   * rascunho aberto por mês, só quem monta a escala vê, e nada se apaga.
   */
  if (rota.startsWith('/escala/rascunho')) {
    if (!['lider_diurno', 'equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Quem monta a escala da casa é a coordenação, a equipe técnica ou o Líder Diurno dela.');
    }
    const mesDe = (m: string) => { const r = /^(\d{4})-(\d{2})/.exec(m); return r ? `${r[1]}-${r[2]}-01` : null; };
    const aberto = (mes: string) => aCasa.RASCUNHOS_DA_ESCALA.find((r) => r.mes === mes && r.status === 'aberto');
    if (rota === '/escala/rascunho' && metodo === 'GET') {
      const mes = mesDe(String(q.get('mes') ?? ''));
      if (!mes) return new aCasa.Recusa(400, 'Informe o mês no formato 2026-10.');
      const r = aberto(mes);
      if (!r) return { mes, rascunho: null };
      const itens = r.itens.filter((i) => !i.retirado).sort((x, y) => (x.data + x.turno).localeCompare(y.data + y.turno));
      return { mes, rascunho: { id: r.id, criadoPor: r.criadoPor, criadoEm: r.criadoEm, itens, conflitos: 0 } };
    }
    if (rota === '/escala/rascunho' && metodo === 'POST') {
      const mes = mesDe(String(b.mes ?? ''));
      if (!mes) return new aCasa.Recusa(400, 'Informe o mês no formato 2026-10.');
      if (mes < `${aCasa.HOJE.slice(0, 7)}-01`) {
        return new aCasa.Recusa(400, 'O rascunho é para o mês atual ou os próximos; mês que já passou não se remonta.');
      }
      if (aberto(mes)) return new aCasa.Recusa(400, 'Já existe um rascunho aberto para este mês. Publique ou descarte o anterior.');
      const somar = (iso: string, n: number) => {
        const d = new Date(isoNaInstituicao(iso)); d.setDate(d.getDate() + n);
        return d.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
      };
      const r: RascunhoMock = { id: aCasa.uid(), mes, criadoPor: aCasa.eu.fullName, criadoEm: new Date().toISOString(),
        status: 'aberto', itens: [] };
      for (let d = mes; d.slice(0, 7) === mes.slice(0, 7); d = somar(d, 1)) {
        const origem = somar(d, -28) < mes ? somar(d, -28) : somar(d, -56);
        /* Quem não entra na escala não é copiado (identity/1729). */
        for (const x of aCasa.ESCALA.filter((e) => e.data === origem && !e.revogadaEm && acompanhaCrianca(e.cargo))) {
          r.itens.push({ id: aCasa.uid(), userId: x.userId, quem: x.quem, cargo: x.cargo, data: d, turno: x.turno,
            inicio: x.inicio, fim: x.fim, nota: x.nota, incluidoAMao: false, conflito: null,
            conflitoCasa: null, retirado: false });
        }
      }
      aCasa.RASCUNHOS_DA_ESCALA.push(r);
      return { rascunhoId: r.id, copiados: r.itens.length, foraPorInativo: [],
        aviso: `Rascunho criado com ${quantos(r.itens.length, 'plantão copiado', 'plantões copiados')} do mesmo dia da semana `
          + 'quatro semanas antes. Ele ainda não vale: revise e publique quando estiver certo.' };
    }
    if (seg[2] === 'itens' && seg[4] === 'retirar' && metodo === 'POST') {
      const it = aCasa.RASCUNHOS_DA_ESCALA.flatMap((r) => r.status === 'aberto' ? r.itens : []).find((i) => i.id === seg[3] && !i.retirado);
      if (!it) return new aCasa.Recusa(404, 'Rascunho não encontrado.');
      it.retirado = true;
      return { ok: true };
    }
    const r = aCasa.RASCUNHOS_DA_ESCALA.find((x) => x.id === seg[2]);
    if (!r) return new aCasa.Recusa(404, 'Rascunho não encontrado.');
    if (r.status !== 'aberto') return new aCasa.Recusa(400, 'Este rascunho já foi publicado ou descartado.');
    if (seg[3] === 'itens' && metodo === 'POST') {
      const quem = aCasa.EQUIPE_CASA.find((m) => m.id === String(b.userId ?? ''));
      if (!quem) return new aCasa.Recusa(400, 'Esta pessoa não está ativa no sistema.');
      if (!acompanhaCrianca(quem.cargo)) return new aCasa.Recusa(400, 'A cozinha e a portaria não entram na escala de plantão. Elas veem a própria tela ao entrar, e a equipe da casa imprime o que precisarem.');
      if (String(b.data ?? '').slice(0, 7) !== r.mes.slice(0, 7)) {
        return new aCasa.Recusa(400, 'O dia precisa ser do mês deste rascunho.');
      }
      if (r.itens.some((i) => !i.retirado && i.userId === quem.id && i.data === b.data && i.turno === b.turno)) {
        return new aCasa.Recusa(400, 'Esta pessoa já está neste turno no rascunho.');
      }
      const id = aCasa.uid();
      r.itens.push({ id, userId: quem.id, quem: quem.nome, cargo: quem.cargo, data: String(b.data),
        turno: b.turno === 'noturno' ? 'noturno' : 'diurno', inicio: b.inicio || null, fim: b.fim || null,
        nota: b.nota || null, incluidoAMao: true, conflito: null, conflitoCasa: null, retirado: false });
      return { id, ok: true };
    }
    if (seg[3] === 'publicar' && metodo === 'POST') {
      let publicados = 0; let jaEscalados = 0;
      for (const i of r.itens.filter((x) => !x.retirado)) {
        if (aCasa.ESCALA.some((x) => x.data === i.data && x.turno === i.turno && x.userId === i.userId && !x.revogadaEm)) {
          jaEscalados++; continue;
        }
        aCasa.ESCALA.push({ id: aCasa.uid(), userId: i.userId, quem: i.quem, cargo: i.cargo, data: i.data,
          turno: i.turno as 'diurno' | 'noturno', inicio: i.inicio, fim: i.fim, nota: i.nota,
          revogadaEm: null, motivoRevogacao: null, revogadaPor: null });
        publicados++;
      }
      r.status = 'publicado';
      return { publicados, jaEscalados, foraPorInativo: 0,
        aviso: `${quantos(publicados, 'plantão publicado', 'plantões publicados')} na escala da casa.`
          + (jaEscalados ? ` ${quantos(jaEscalados, 'já estava na escala e ficou como estava', 'já estavam na escala e ficaram como estavam')}.` : '') };
    }
    if (seg[3] === 'descartar' && metodo === 'POST') {
      if (String(b.motivo ?? '').trim().length < 5) return new aCasa.Recusa(400, 'Escreva por que o rascunho foi descartado.');
      r.status = 'descartado'; r.motivo = String(b.motivo).trim();
      return { ok: true, aviso: 'Rascunho descartado. Ele continua registrado, com o motivo.' };
    }
  }
  if (rota.startsWith('/escala') && metodo === 'GET') {
    const de = String(q.get('de') ?? aCasa.HOJE);
    const ate = String(q.get('ate') ?? aCasa.HOJE);
    return aCasa.escalaDoPeriodo(de, ate);
  }
  if (rota === '/escala' && metodo === 'POST') {
    if (!['lider_diurno', 'equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Quem monta a escala é a coordenação, a equipe técnica ou o Líder Diurno desta casa.');
    }
    if (b.repetirACada && !b.ate) {
      return new aCasa.Recusa(400, 'Para repetir, diga até quando, uma repetição sem fim escreveria '
        + 'plantão para sempre.');
    }
    const quem = aCasa.EQUIPE_CASA.find((m) => m.id === String(b.userId ?? ''));
    if (!quem) return new aCasa.Recusa(400, 'Esta pessoa não está ativa no sistema.');
    if (!acompanhaCrianca(quem.cargo)) return new aCasa.Recusa(400, 'A cozinha e a portaria não entram na escala de plantão. Elas veem a própria tela ao entrar, e a equipe da casa imprime o que precisarem.');
    const passo = Number(b.repetirACada ?? 0);
    let data = String(b.data);
    let criadas = 0; let jaExistiam = 0;
    for (;;) {
      const existe = aCasa.ESCALA.some((x) => x.data === data && x.turno === b.turno
        && x.userId === quem.id && !x.revogadaEm);
      if (existe) { jaExistiam++; } else {
        aCasa.ESCALA.push({ id: aCasa.uid(), userId: quem.id, quem: quem.nome, cargo: quem.cargo,
          data, turno: b.turno === 'noturno' ? 'noturno' : 'diurno',
          inicio: b.inicio ? String(b.inicio) : null, fim: b.fim ? String(b.fim) : null,
          nota: b.nota ? String(b.nota) : null,
          revogadaEm: null, motivoRevogacao: null, revogadaPor: null });
        criadas++;
      }
      if (!passo || !b.ate) break;
      const d = new Date(isoNaInstituicao(data));
      d.setDate(d.getDate() + passo);
      data = d.toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
      if (data > String(b.ate)) break;
    }
    return { criadas, jaExistiam,
      aviso: jaExistiam > 0
        ? `${quantos(criadas, 'plantão escalado', 'plantões escalados')}. `
          + `${quantos(jaExistiam, 'já estava na escala e ficou como estava', 'já estavam na escala e ficaram como estavam')}.`
        : `${quantos(criadas, 'plantão escalado', 'plantões escalados')}.` };
  }
  /*
   * SUBSTITUIR NUM GESTO (fase 123) — antes de `revogar` na ordem de leitura.
   *
   * Recusa pelos MESMOS motivos e com as MESMAS frases do servidor, e faz os
   * dois atos na mesma passada: a pessoa nova entra ANTES de a antiga sair,
   * porque é assim que a função do banco faz — se a nova já estivesse no
   * turno, o erro chega com o turno ainda intacto.
   */
  if (seg[0] === 'escala' && seg[2] === 'substituir' && metodo === 'POST') {
    if (!['lider_diurno', 'equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Quem monta a escala é a coordenação, a equipe técnica ou o Líder Diurno desta casa.');
    }
    const alvo = aCasa.ESCALA.find((x) => x.id === seg[1]);
    if (!alvo) return new aCasa.Recusa(404, 'Plantão não encontrado na escala.');
    if (alvo.revogadaEm) {
      return new aCasa.Recusa(400, 'Este plantão já tinha sido retirado da escala. Escale a pessoa '
        + 'nova direto.');
    }
    const novo = aCasa.EQUIPE_CASA.find((m) => m.id === String(b.novoUserId ?? ''));
    if (!novo) return new aCasa.Recusa(400, 'Esta pessoa não está ativa no sistema.');
    if (!acompanhaCrianca(novo.cargo)) return new aCasa.Recusa(400, 'A cozinha e a portaria não entram na escala de plantão. Elas veem a própria tela ao entrar, e a equipe da casa imprime o que precisarem.');
    if (novo.id === alvo.userId) {
      return new aCasa.Recusa(400, 'A pessoa que entra é a mesma que sai. Para só mudar o horário, '
        + 'retire e escale de novo.');
    }
    /* O MOTIVO É OBRIGATÓRIO SEMPRE desde a fase 144 (decisão da Fundação de
       22/09), e a frase muda com o tempo do plantão porque o motivo é outro: no
       passado ela responde "quem estava na casa naquela noite"; no futuro,
       responde à pessoa que vai perguntar. Regra 14: as duas frases são as do
       servidor, palavra por palavra. */
    const motivoSub = String(b.motivo ?? '').trim();
    if (motivoSub.length < 10) {
      return new aCasa.Recusa(400, alvo.data < aCasa.HOJE
        ? 'Este plantão já passou. Escreva por que a escala dele muda. É ela que responde '
          + 'quem estava na casa naquela noite.'
        : 'Escreva por que esta troca acontece. Quem sai vai perguntar, e é esta frase que responde.');
    }
    if (aCasa.ESCALA.some((x) => x.data === alvo.data && x.turno === alvo.turno
                           && x.userId === novo.id && !x.revogadaEm)) {
      return new aCasa.Recusa(409, 'Esta pessoa já está escalada neste turno.');
    }
    const novoId = aCasa.uid();
    aCasa.ESCALA.push({
      id: novoId, userId: novo.id, quem: novo.nome, cargo: novo.cargo,
      data: alvo.data, turno: alvo.turno,
      inicio: alvo.inicio, fim: alvo.fim, nota: alvo.nota,
      revogadaEm: null, motivoRevogacao: null, revogadaPor: null,
      substituiu: alvo.quem,
    });
    alvo.revogadaEm = new Date().toISOString();
    /* Desde a 144 a frase é sempre a que a pessoa escreveu: o "Substituído(a) por…"
       dizia o que o parentesco já diz, e nunca por quê. */
    alvo.motivoRevogacao = motivoSub;
    alvo.revogadaPor = aCasa.eu.fullName;
    return {
      id: novoId, saiu: alvo.quem, entrou: novo.nome,
      aviso: `${novo.nome} entrou no lugar de ${alvo.quem}, no mesmo dia e turno. A linha de `
        + `${alvo.quem} continua registrada, revogada e com o seu nome — é ela que responde, `
        + 'meses depois, quem estava escalado naquela noite.',
    };
  }
  if (seg[0] === 'escala' && seg[2] === 'revogar' && metodo === 'POST') {
    if (!['lider_diurno', 'equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Quem monta a escala é a coordenação, a equipe técnica ou o Líder Diurno desta casa.');
    }
    const alvo = aCasa.ESCALA.find((x) => x.id === seg[1]);
    if (!alvo) return new aCasa.Recusa(404, 'Plantão não encontrado na escala.');
    if (alvo.revogadaEm) {
      return { ok: true, mudou: false, aviso: 'Este plantão já havia sido retirado da escala.' };
    }
    const motivo = String(b.motivo ?? '').trim();
    if (motivo.length < 10) {
      return new aCasa.Recusa(400, alvo.data < aCasa.HOJE
        ? 'Este plantão já passou. Escreva por que a escala dele muda. É ela que responde '
          + 'quem estava na casa naquela noite.'
        : 'Escreva por que esta pessoa sai do plantão. Ela vai perguntar, e é esta frase que '
          + 'responde. A escala já guarda quem retirou e quando.');
    }
    alvo.revogadaEm = new Date().toISOString();
    alvo.motivoRevogacao = motivo;
    alvo.revogadaPor = aCasa.eu.fullName;
    return { ok: true, mudou: true,
      aviso: 'Plantão retirado da escala. A linha continua registrada, com o seu nome e o '
        + 'horário — é ela que responde, meses depois, quem estava escalado naquela noite.' };
  }

  /*
   * `GET /shifts/:id` — UM plantão.
   *
   * **A guarda do método e da existência não é zelo: é conserto.** Esta condição
   * era `seg.length === 2` e mais nada, e por isso ela capturava
   * `POST /shifts/general-ata`: "general-ata" é palavra literal caindo na posição
   * de `:id`. O `find(...)!` devolvia `undefined`, o `s.id` estourava, e a tela do
   * Líder Noturno Geral mostrava *"Cannot read properties of undefined"* em vez da
   * folha das oito casas — **a tela dele simplesmente não abria no protótipo.**
   *
   * Ninguém viu porque a cobrança do ensaio olhava o TÍTULO, que aparece também na
   * linha desta casa; a fase 138 passou a cobrar os códigos das oito casas e o
   * defeito apareceu. É a mesma família do achado da fase 128 — casamento de rota
   * que aceita palavra onde espera parâmetro.
   */
  if (seg[0] === 'shifts' && seg.length === 2 && metodo === 'GET'
      && aCasa.PLANTOES.some((x) => x.id === seg[1])) {
    aCasa.semearEpisodio();
    const s = aCasa.PLANTOES.find((x) => x.id === seg[1])!;
    return {
      id: s.id, casaId: aCasa.CASA.id, data: aCasa.dataDoPlantao(s), turno: s.turno, status: s.status,
      abertoEm: s.abertoEm, fechadoEm: s.fechadoEm,
      // A ATA vem DENTRO do plantão, como no servidor.
      ata: (() => {
        const a = aCasa.ataDo(s.id);
        /* O banco chama de rascunho a ATA aberta, e a tela só oferece "Escrever uma
           linha" nesse estado. Devolver "aberta" aqui escondia a caixa: no protótipo
           ninguém conseguia escrever na ATA do turno (fase 204). */
        return { id: a.id, status: a.status === 'aberta' ? 'rascunho' : a.status, versao: a.versao, conteudo: a.conteudo,
                 pendencias: a.pendencias,
                 assinaturasFaltantes: s.esperados.filter(
                   (e) => !s.passagens.some((p) => p.userId === e.userId)).length,
                 fechadaEm: a.fechadaEm };
      })(),
      passagens: s.passagens.map((p) => ({ ...p, propria: p.userId === aCasa.eu.id })),
      assinaturasPendentes: s.esperados
        .filter((e) => !s.passagens.some((p) => p.userId === e.userId))
        .map((e) => ({ quem: e.quem, cargo: e.cargo })),
      /*
       * A ESCALA DESTE TURNO FOI LANÇADA? (1370)
       *
       * Aqui `esperados` É a escala — no servidor é `shift_assignment`, e quem
       * responde é `app_fonte_da_escala`. As duas bandeiras existem porque a
       * tela precisa distinguir "ninguém deve assinar" de "ninguém foi
       * escalado", e no servidor a lista vem vazia nos dois casos.
       */
      escalaLancada: s.esperados.length > 0,
      nenhumaPassagemAssinada: s.passagens.length === 0,
      minhaPassagemEsperada: s.esperados.some((e) => e.userId === aCasa.eu.id)
        && !s.passagens.some((p) => p.userId === aCasa.eu.id),
      recebimentos: s.recebimentos.map((r) => ({ ...r, propria: r.userId === aCasa.eu.id })),
      /*
       * OS REMÉDIOS DO TURNO (0940), como o servidor devolve. A demonstração
       * precisa mostrar a dose SEM RESPOSTA, que é o caso que motivou o
       * bloco: se aqui viesse tudo confirmado, a passagem pareceria uma tela
       * a mais, e não a hora em que a casa percebe o esquecimento.
       */
      remedios: aCasa.remediosDoTurno(s.turno),
      /* O retorno da experiência familiar, na passagem e na ATA (1070). */
      convivencias: aCasa.convivenciasDoTurno(s.turno),
      /* As linhas da ATA, com autor — e a restrita filtrada pelo CARGO, como o
         servidor filtra pela política (regra 14). */
      linhas: aCasa.linhasDaAta(aCasa.ataDo(s.id).id, aCasa.eu.role, aCasa.eu.id),
      episodios: aCasa.EPISODIOS.filter((e) => e.ataId === aCasa.ataDo(s.id).id).map((e) => ({
        id: e.id, acolhidoId: e.acolhidoId,
        acolhido: aCasa.KIDS.find((k) => k.id === e.acolhidoId)?.nome ?? '—',
        classificacao: e.classificacao, relato: e.relato, quando: e.quando,
        ocorrenciaId: null, registradoPor: e.registradoPor,
        ciencias: e.ciencias.length,
        cienciaPropria: e.ciencias.some((k) => k.userId === aCasa.eu.id),
        quemDeuCiencia: e.ciencias.map((k) => ({
          id: k.id, quem: k.quem, comentario: k.comentario, quando: k.quando })),
      })),
    };
  }

  /*
   * AS ATAS DO ARQUIVO ABREM (fase 174). As capas do arquivo tinham um
   * identificador que nenhum plantão tinha, e "Abrir esta ATA" dava 404 no
   * protótipo. Agora cada capa abre uma ATA fechada, com as linhas da equipe,
   * e é o que a leitura em sequência mostra.
   */
  if (seg[0] === 'shifts' && seg.length === 2 && metodo === 'GET') {
    for (const d of aCasa.ARQUIVO_ATAS) {
      for (const turno of ['diurno', 'noturno'] as const) {
        const c: any = (d as any)[turno];
        if (!c || c.plantaoId !== seg[1]) continue;
        const noite = turno === 'noturno';
        /* O livro gerado (fase 206): cada dia com a sua história. */
        const hist = aCasa.HISTORIA_DO_ARQUIVO.get(c.plantaoId);
        if (hist) {
          return {
            id: c.plantaoId, casaId: aCasa.CASA.id, data: d.data, turno, status: 'fechado',
            abertoEm: hist.abre, fechadoEm: c.fechadaEm,
            ata: { id: c.ataId, status: c.status, versao: c.aditamentos ? 2 : 1, pendencias: c.pendencias,
                   assinaturasFaltantes: c.assinaturasFaltantes, fechadaEm: c.fechadaEm,
                   conteudo: hist.conteudo },
            passagens: hist.passagens.map((p, i) => ({
              id: `${c.plantaoId}-p${i}`, quem: p.quem, cargo: p.cargo, userId: p.userId,
              contribuicoes: i === 0 ? hist.conteudo.acolhidos
                : hist.notas[i - 1]?.texto ?? 'Acompanhei o turno com a equipe; o que houve está na ATA.',
              pendencias: i === 0 ? c.pendencias : null,
              orientacoes: i === 0 ? hist.conteudo.orientacoes : null,
              medicacao: i === 0 ? hist.conteudo.medicamentos : null,
              assinadaEm: p.hora, horarioReal: p.hora, complementoTardio: false,
              offline: false, complementos: [], propria: false })),
            assinaturasPendentes: [], escalaLancada: true, nenhumaPassagemAssinada: false,
            minhaPassagemEsperada: false, recebimentos: [],
            remedios: { doses: [], total: 0, semResposta: 0, jaEscrito: false, exigeFrase: false },
            convivencias: [],
            linhas: { notas: hist.notas.map((n, i) => ({
                        id: `${c.plantaoId}-n${i}`, texto: n.texto, quem: n.quem, cargo: 'educador',
                        autorId: n.userId, corAutor: null,
                        quando: n.hora, restrita: false, cor: null })),
                      restritas: 0, podeEscreverRestrita: false },
            episodios: hist.episodios.map((e, i) => ({
              id: `${c.plantaoId}-e${i}`, acolhidoId: e.acolhidoId, acolhido: e.acolhido,
              classificacao: e.classificacao, relato: e.relato, quando: e.hora,
              ocorrenciaId: null, registradoPor: e.quem, ciencias: 1, cienciaPropria: false,
              quemDeuCiencia: [{ id: `${c.plantaoId}-c${i}`, quem: 'Tatiane Moraes',
                                 comentario: null, quando: c.fechadaEm }] })),
          };
        }
        return {
          id: c.plantaoId, casaId: aCasa.CASA.id, data: d.data, turno, status: 'fechado',
          abertoEm: new Date(isoNaInstituicao(d.data, noite ? '20:01' : '08:00')).toISOString(),
          fechadoEm: c.fechadaEm,
          ata: { id: c.ataId, status: c.status, versao: 1, pendencias: c.pendencias,
                 assinaturasFaltantes: c.assinaturasFaltantes, fechadaEm: c.fechadaEm,
                 conteudo: noite
                   ? { acolhidos: 'Todos dormiram até as 22h; ronda à meia-noite e às 3h. A Alice '
                         + 'tossiu de madrugada; água e travesseiro alto, e dormiu de novo.' }
                   : { acolhidos: 'Café, escola e tema de casa no horário; pátio à tarde, sem '
                         + 'intercorrências de saúde no turno.' } },
          passagens: [{ id: `${c.plantaoId}-p`, quem: noite ? 'Nélio Fontes' : 'Tainá Souza',
                        cargo: noite ? 'lider_noturno_geral' : 'educador', userId: noite ? 'u8' : 'u7',
                        contribuicoes: 'Turno registrado na ATA.', pendencias: null, orientacoes: null,
                        medicacao: null, assinadaEm: c.fechadaEm ?? new Date(isoNaInstituicao(d.data, '19:00')).toISOString(),
                        horarioReal: null, complementoTardio: false, offline: false, complementos: [],
                        propria: false }],
          assinaturasPendentes: [], escalaLancada: true, nenhumaPassagemAssinada: false,
          minhaPassagemEsperada: false, recebimentos: [],
          remedios: { doses: [], total: 0, semResposta: 0, jaEscrito: false, exigeFrase: false },
          convivencias: [],
          linhas: { notas: [{ id: `${c.plantaoId}-n`, texto: noite
                      ? 'O Bruno pediu para ligar para a avó amanhã cedo; combinado com a técnica.'
                      : 'A Maria voltou da escola com bilhete da professora; está na mochila dela.',
                      quem: noite ? 'Nélio Fontes' : 'Tainá Souza',
                      cargo: noite ? 'lider_noturno_geral' : 'educador',
                      /* Sem o autor, a tela da ATA quebrava ao pintar a borda (fase 206). */
                      autorId: noite ? 'u8' : 'u7', corAutor: null,
                      quando: new Date(isoNaInstituicao(d.data, noite ? '23:10' : '15:30')).toISOString(),
                      restrita: false, cor: null }],
                    restritas: 0, podeEscreverRestrita: false },
          episodios: [],
        };
      }
    }
  }

  // ---------- Episódio: registrar, e dar ciência ----------
  // Antes dos ramos `:id` do bloco de ATA, pela mesma razão do servidor: um
  // roteador que casa `ata/:id` primeiro engole `ata/:id/episodes`.
  if (seg[0] === 'shifts' && seg[1] === 'ata' && seg[3] === 'episodes' && metodo === 'POST') {
    const ata = aCasa.ATAS.find((x) => x.id === seg[2]);
    if (!ata) return new aCasa.Recusa(404, 'ATA não encontrada.');
    // A mesma frase do servidor, palavra por palavra: a demonstração não pode
    // ensinar uma recusa que a casa não vai ver.
    if (ata.status !== 'aberta' && ata.status !== 'reaberta') {
      return new aCasa.Recusa(400,
        'Esta ATA está fechada e não recebe registro novo. O episódio pertence ao plantão que '
        + 'está aberto. Registre nele, com o horário real do fato. Se o que precisa mudar é o '
        + 'texto desta ATA, o caminho é a reabertura, e ela deixa adendo.');
    }
    if (!CLASSIFICACOES_EPISODIO.some((c) => c.code === b.classificacao)) {
      return new aCasa.Recusa(400, 'Classificação inválida para o episódio.');
    }
    if (String(b.relato ?? '').trim().length < 10) {
      return new aCasa.Recusa(400,
        'Descreva o fato objetivamente: o que aconteceu, quando e o que foi feito.');
    }
    if (!aCasa.KIDS.some((k) => k.id === b.acolhidoId)) {
      return new aCasa.Recusa(400,
        'Este acolhido não está ativo nesta casa. O episódio pertence à casa onde ele está.');
    }
    aCasa.EPISODIOS.push({
      id: aCasa.uid(), ataId: ata.id, acolhidoId: String(b.acolhidoId),
      classificacao: String(b.classificacao), relato: String(b.relato).trim(),
      quando: b.happenedAt ? String(b.happenedAt) : new Date().toISOString(),
      registradoPor: aCasa.eu.fullName, ciencias: [],
    });
    return { aviso: 'Registrado uma única vez: aparece no perfil do acolhido, na linha do tempo '
      + 'e nesta ATA. O relato original não pode ser alterado — o líder registra ciência e, se '
      + 'quiser, comentário próprio.' };
  }
  if (seg[0] === 'shifts' && seg[1] === 'episodes' && seg[3] === 'ack' && metodo === 'POST') {
    const ep = aCasa.EPISODIOS.find((e) => e.id === seg[2]);
    if (!ep) return new aCasa.Recusa(404, 'Episódio não encontrado.');
    if (ep.ciencias.some((k) => k.userId === aCasa.eu.id)) {
      return new aCasa.Recusa(400, 'Você já registrou ciência sobre este episódio.');
    }
    ep.ciencias.push({ id: aCasa.uid(), quem: aCasa.eu.fullName, userId: aCasa.eu.id,
      comentario: b.comentario ? String(b.comentario) : null,
      quando: new Date().toISOString() });
    return { ok: true, aviso: 'Ciência registrada. O relato original permanece como foi escrito.' };
  }
  if (seg[0] === 'shifts' && seg[2] === 'handover' && seg.length === 3) {
    const s = aCasa.PLANTOES.find((x) => x.id === seg[1])!;
    if (s.passagens.some((p) => p.userId === aCasa.eu.id)) {
      return new aCasa.Recusa(400, 'Você já assinou a passagem deste plantão. Para acrescentar algo, '
        + 'registre um complemento. Ele entra ao lado, sem reescrever o que você assinou.');
    }
    /* A MESMA RECUSA DO SERVIDOR (0940, regra 14): dose sem resposta no turno
       exige a frase. O servidor de mentira que aceitasse aqui ensinaria a
       equipe a assinar sem escrever, e a demonstração mentiria sobre a única
       cobrança nova desta tela. */
    const rem = aCasa.remediosDoTurno(s.turno);
    if (rem.exigeFrase && String(b.medicacao ?? '').trim().length < 10) {
      const quais = rem.doses.filter((d) => d.semResposta)
        .map((d) => `${d.medicamento} (${d.acolhido})`).join(', ');
      return new aCasa.Recusa(400,
        `${rem.semResposta === 1 ? 'Uma dose deste turno ficou' : `${rem.semResposta} doses deste turno ficaram`}`
        + ` sem resposta: ${quais}. Escreva o que aconteceu antes de assinar. Quem deu o `
        + 'remédio ainda está na casa agora, e amanhã ninguém vai saber dizer.');
    }
    const tardia = !!b.happenedAt;
    s.passagens = [...s.passagens, {
      id: aCasa.uid(), quem: aCasa.eu.fullName, cargo: aCasa.eu.role, userId: aCasa.eu.id,
      contribuicoes: b.contribuicoes || null, pendencias: b.pendencias || null,
      orientacoes: b.orientacoes || null, medicacao: b.medicacao || null,
      assinadaEm: new Date().toISOString(),
      horarioReal: b.happenedAt ?? new Date().toISOString(),
      complementoTardio: tardia, offline: false, complementos: [],
    }];
    return { id: 'h', tardia, aviso: tardia
      ? 'Registrada como complemento tardio, com o horário real informado.'
      : 'Passagem assinada. Somente você pode assiná-la, e ela não pode ser reescrita.' };
  }
  if (seg[0] === 'shifts' && seg[3] === 'note') {
    const s = aCasa.PLANTOES.find((x) => x.id === seg[1])!;
    const minha = s.passagens.find((p) => p.userId === aCasa.eu.id);
    if (!minha) {
      return new aCasa.Recusa(400, 'Você ainda não assinou a passagem deste plantão. Assine primeiro.');
    }
    minha.complementos = [...minha.complementos, {
      id: aCasa.uid(), quem: aCasa.eu.fullName, texto: b.texto,
      quando: new Date().toISOString(), escritoEm: new Date().toISOString(), offline: false,
    }];
    return { id: 'n', aviso: 'Complemento registrado ao lado da sua passagem. '
      + 'O que já estava escrito continua como estava.' };
  }
  if (seg[0] === 'shifts' && seg[2] === 'receipt') {
    const s = aCasa.PLANTOES.find((x) => x.id === seg[1])!;
    if (s.recebimentos.some((r) => r.userId === aCasa.eu.id)) {
      return new aCasa.Recusa(400, 'Você já confirmou o recebimento deste plantão.');
    }
    s.recebimentos = [...s.recebimentos, {
      id: aCasa.uid(), quem: aCasa.eu.fullName, userId: aCasa.eu.id, recebidoEm: new Date().toISOString(),
      leuOrientacoes: !!b.leuOrientacoes, assumiuPendencias: !!b.assumiuPendencias,
      nota: b.nota ?? null,
    }];
    return { ok: true, aviso: 'Recebimento registrado em seu nome. Confirmar o recebimento não '
      + 'significa concordância com narrativas de colegas — se você tem outra versão do fato, '
      + 'registre o seu relato.' };
  }
  return SEGUE;
}
