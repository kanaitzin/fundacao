/*
 * O SERVIDOR DE MENTIRA DE UMA CASA: o livro da ATA, com as rotas do servidor.
 *
 * Estas rotas moravam no `responder` do `mock-casa.ts` e vieram para cá na fase 384, só
 * mudando de lugar: cada bloco na mesma ordem, com as mesmas frases. O estado da casa é o
 * `aCasa` (`Casa`), que a fábrica monta; o que não for deste assunto devolve `SEGUE`, e o
 * `responder` pergunta ao arquivo seguinte, na ordem de sempre.
 */
import type { Casa } from '../mock-casa';
import { SEGUE } from './segue';

export function rotasLivroDaAta(aCasa: Casa, rota: string, seg: string[], q: URLSearchParams,
                   b: any, metodo: string): unknown {
  // ---- ATA: as rotas do servidor (§12)
  //
  // A tela chamava /minutes, /minutes/house/close e /minutes/general/close.
  // Não existe módulo `minutes`: a ATA da casa vive dentro do plantão
  // (/shifts/:id, fechada em /shifts/ata/:ataId/close) e a Geral tem rotas
  // próprias em /shifts/general-ata/*.

  /* PATCH /shifts/ata/:id — escrever o corpo do livro enquanto ela está aberta. */
  if (seg[0] === 'shifts' && seg[1] === 'ata' && seg.length === 3 && metodo === 'PATCH') {
    const a = aCasa.ATAS.find((x) => x.id === seg[2]);
    if (!a) return new aCasa.Recusa(404, 'ATA não encontrada.');
    if (a.status === 'fechada') {
      return new aCasa.Recusa(400, 'ATA fechada não é reescrita. Peça reabertura à equipe técnica. '
        + 'A correção entra como adendo, com antes e depois.');
    }
    a.conteudo = { ...(b.conteudo ?? {}) };
    return { ok: true };
  }

  /* Reabrir: grava o estado ANTERIOR no adendo, antes de qualquer alteração. */
  if (seg[0] === 'shifts' && seg[1] === 'ata' && seg[3] === 'reopen' && metodo === 'POST') {
    const a = aCasa.ATAS.find((x) => x.id === seg[2]);
    if (!a) return new aCasa.Recusa(404, 'ATA não encontrada.');
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'A reabertura de ATA cabe à equipe técnica e à coordenação.');
    }
    if (a.status !== 'fechada') return new aCasa.Recusa(400, 'Esta ATA não está fechada.');
    const motivo = String(b.motivo ?? '').trim();
    if (motivo.length < 15) {
      return new aCasa.Recusa(400,
        'Descreva o motivo da reabertura (mínimo 15 caracteres). Ele fica gravado no adendo.');
    }
    a.adendos.push({ id: aCasa.uid(), tipo: 'reabertura', motivo, autor: aCasa.eu.fullName,
                     quando: new Date().toISOString(),
                     antes: { status: a.status, versao: a.versao, conteudo: { ...a.conteudo } },
                     depois: null });
    a.status = 'reaberta';
    a.versao += 1;
    return { versao: a.versao,
      aviso: 'Reaberta. O estado anterior foi gravado no adendo antes de qualquer alteração.' };
  }

  /* Corrigir: grava o antes e o depois. */
  if (seg[0] === 'shifts' && seg[1] === 'ata' && seg[3] === 'amend' && metodo === 'POST') {
    const a = aCasa.ATAS.find((x) => x.id === seg[2]);
    if (!a) return new aCasa.Recusa(404, 'ATA não encontrada.');
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'A correção de ATA cabe à equipe técnica e à coordenação.');
    }
    if (a.status !== 'reaberta') {
      return new aCasa.Recusa(400,
        'Corrija apenas depois de reabrir: a reabertura é o que grava o estado anterior.');
    }
    const motivo = String(b.motivo ?? '').trim();
    if (motivo.length < 15) return new aCasa.Recusa(400, 'Descreva o motivo da correção (mínimo 15 caracteres).');
    const antes = { ...a.conteudo };
    a.conteudo = { ...(b.conteudo ?? a.conteudo) };
    a.adendos.push({ id: aCasa.uid(), tipo: 'correcao', motivo, autor: aCasa.eu.fullName,
                     quando: new Date().toISOString(),
                     antes: { conteudo: antes }, depois: { conteudo: { ...a.conteudo } } });
    a.status = 'fechada';
    a.versao += 1;
    return { versao: a.versao, status: 'fechada',
      aviso: 'Correção gravada com antes e depois. A versão anterior continua consultável.' };
  }

  if (seg[0] === 'shifts' && seg[1] === 'ata' && seg[3] === 'addenda' && metodo === 'GET') {
    const a = aCasa.ATAS.find((x) => x.id === seg[2]);
    return a ? a.adendos : [];
  }

  if (seg[0] === 'shifts' && seg[1] === 'ata' && seg[3] === 'close' && metodo === 'POST') {
    const a = aCasa.ATAS.find((x) => x.id === seg[2]);
    if (!a) return new aCasa.Recusa(404, 'ATA não encontrada.');
    if (a.status === 'fechada') {
      return new aCasa.Recusa(400, 'Esta ATA já foi fechada. O que vier depois entra como adendo, '
        + 'ao lado. Registro fechado não é reescrito.');
    }
    if (!['lider_diurno', 'lider_noturno_geral', 'equipe_tecnica', 'coordenador', 'gestor_geral']
        .includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'O fechamento da ATA cabe ao líder do turno, à equipe técnica '
        + 'ou à coordenação.');
    }
    const plantao = aCasa.PLANTOES.find((x) => x.id === a.plantaoId)!;
    const faltam = plantao.esperados.filter(
      (e) => !plantao.passagens.some((p) => p.userId === e.userId));
    const pendencias = String(b.pendencias ?? '').trim();
    if (faltam.length && !pendencias) {
      return new aCasa.Recusa(400, `Falta a passagem de ${faltam.map((f) => f.quem).join(', ')}. `
        + 'Peça para a pessoa assinar, ou feche com pendência, escrevendo o que faltou.');
    }
    a.status = 'fechada';
    a.pendencias = pendencias || null;
    a.fechadaEm = new Date().toISOString();
    a.fechadaPor = aCasa.eu.fullName;
    // Fechou, entra na fila do arquivo — a mesma coisa que o servidor faz por
    // evento. O aviso abaixo prometia isso desde sempre; agora é verdade.
    aCasa.enfileirarCopia('ata', 'ata', a.id);
    aCasa.ARQUIVO = [{ id: aCasa.uid(), categoria: 'ATA', caminho: `ACOLHIMENTO/${aCasa.CASA.code}/2026/08/ata`,
      arquivo: `ata_${aCasa.HOJE}_${aCasa.uid()}_V${a.versao}.pdf`, estado: 'aguardando', restrito: false,
      tentativas: 0, erro: null, fechadoEm: new Date().toISOString() }, ...aCasa.ARQUIVO];
    return { status: 'fechada', assinaturasFaltantes: faltam.length,
      aviso: pendencias
        ? 'ATA fechada COM PENDÊNCIA, com a sua assinatura e o motivo escrito. Nenhuma '
          + 'assinatura foi criada em nome de terceiros. Equipe técnica e coordenação avisadas.'
        : 'ATA fechada e consolidada. A cópia documental entrou na fila do arquivo.' };
  }

  /** Abrir a ATA Geral é do Líder Noturno Geral — e é assim que ela é achada. */
  if (rota === '/shifts/general-ata' && metodo === 'POST') {
    if (aCasa.eu.role !== 'lider_noturno_geral') {
      return new aCasa.Recusa(403, 'A ATA Geral Noturna é do Líder Noturno Geral.');
    }
    return { id: aCasa.ATA_GERAL.id, data: aCasa.ATA_GERAL.data, casas: aCasa.ATA_GERAL.casas.length,
      aviso: 'As oito casas já constam na ATA. Casa sem chamado também é registro — não pode '
        + 'ficar em branco.' };
  }

  if (seg[0] === 'shifts' && seg[1] === 'general-ata' && seg.length === 3 && metodo === 'GET') {
    if (seg[2] !== aCasa.ATA_GERAL.id) return new aCasa.Recusa(404, 'ATA Geral não encontrada.');
    return aCasa.ATA_GERAL;
  }

  /**
   * `PATCH /shifts/general-ata/:id/house/:houseId` — a linha da casa (fase 138).
   *
   * Depois de ASSINADA, corrigem o Líder Diurno, a equipe técnica e a coordenação
   * (decisão de 21/09), **com motivo obrigatório**, e o que constava antes fica na
   * folha. Antes da assinatura é o autor montando a própria ATA, e aí não há
   * histórico: guardar cada tecla dele encheria a folha de "antes constava" sobre
   * algo que ninguém leu ainda.
   */
  if (seg[0] === 'shifts'
      && ((seg[1] === 'general-ata' && seg[2] === aCasa.ATA_GERAL.id && seg[3] === 'house')
          // Pela DATA (1440): o caminho que não exige o id da folha das oito.
          || (seg[1] === 'general-night-line' && seg[3] === 'house'))
      && metodo === 'PATCH') {
    /*
     * DUAS LINHAS POSSÍVEIS, e a diferença é onde a pessoa está olhando.
     *
     * Da folha das oito casas (Líder Noturno Geral, Gestor Geral) vem a linha de
     * hoje, em `ATA_GERAL`. Do **Arquivo** — que é onde a coordenação e a equipe
     * técnica olham a linha da casa delas — vem a de um dia anterior, em
     * `ARQUIVO_ATAS`. No servidor é a mesma tabela e o id da ATA distingue; aqui
     * o servidor de mentira tem uma folha viva e um arquivo semeado, então quem
     * distingue é a PRESENÇA do motivo da correção: corrigir só existe depois de
     * assinada, e o arquivo é todo de folhas assinadas.
     */
    const corrigindoNoArquivo = seg[1] === 'general-night-line'
      || (String(b.motivoDaCorrecao ?? '').trim() !== '' && aCasa.ATA_GERAL.status !== 'fechada');
    const doArquivo: any = corrigindoNoArquivo
      ? aCasa.ARQUIVO_ATAS.find((d) => d.geral && d.geral.status === 'fechada')
      : null;
    const linha: any = corrigindoNoArquivo
      ? doArquivo?.geral
      : aCasa.ATA_GERAL.casas.find((c) => c.casaId === seg[4]);
    if (!linha) return new aCasa.Recusa(404, 'Casa não encontrada nesta ATA Geral.');
    const assinada = corrigindoNoArquivo || aCasa.ATA_GERAL.status === 'fechada';

    if (!assinada) {
      if (aCasa.eu.role !== 'lider_noturno_geral') {
        return new aCasa.Recusa(403, 'Enquanto é rascunho, a ATA Geral é preenchida por quem a abriu.');
      }
    } else {
      if (!['lider_diurno', 'equipe_tecnica', 'coordenador'].includes(aCasa.eu.role)) {
        return new aCasa.Recusa(403, 'A ATA Geral já foi assinada. Depois disso, quem corrige a linha '
          + 'de uma casa é o Líder Diurno, a equipe técnica ou a coordenação, e a correção fica '
          + 'registrada com o nome de quem a fez.');
      }
      if (String(b.motivoDaCorrecao ?? '').trim().length < 10) {
        return new aCasa.Recusa(400, 'Esta ATA Geral já foi assinada: descreva por que a linha está '
          + 'sendo corrigida (mínimo 10 caracteres). O que constava antes continua legível, e o '
          + 'motivo fica ao lado. É o que explica as duas versões a quem ler depois.');
      }
    }

    const antes = { motivo: linha.motivo, acao: linha.acao, pendencias: linha.pendencias,
                    chegada: linha.chegada, saida: linha.saida,
                    houveContato: linha.houveContato as boolean | null };
    const novo = {
      motivo: b.motivo !== undefined ? (b.motivo as string | null) : linha.motivo,
      acao: b.acao !== undefined ? (b.acao as string | null) : linha.acao,
      pendencias: b.pendencias !== undefined ? (b.pendencias as string | null) : linha.pendencias,
    };
    /* Reenvio idêntico não é correção — não polui o histórico com linhas iguais. */
    const mudou = novo.motivo !== linha.motivo || novo.acao !== linha.acao
      || novo.pendencias !== linha.pendencias;
    linha.motivo = novo.motivo; linha.acao = novo.acao; linha.pendencias = novo.pendencias;
    if (b.confirmarAtaNoturna === true) linha.ataNoturnaConfirmada = true;

    if (assinada && mudou) {
      linha.correcoes = [{ por: aCasa.eu.fullName, em: new Date().toISOString(),
        motivo: String(b.motivoDaCorrecao ?? '').trim(), antes }, ...(linha.correcoes ?? [])];
    }
    return { ok: true,
      aviso: assinada
        ? 'Corrigido. O que constava antes continua legível na ATA, com o seu nome e o motivo '
          + 'ao lado — nada se apaga.'
        : undefined };
  }

  if (seg[0] === 'shifts' && seg[1] === 'general-ata' && seg[3] === 'sign' && metodo === 'POST') {
    if (aCasa.ATA_GERAL.status === 'fechada') {
      return new aCasa.Recusa(400, 'A ATA Geral desta noite já foi fechada.');
    }
    const aguardando = aCasa.ATA_GERAL.casas.filter((c) => !c.ataNoturnaConfirmada);
    const pendencias = String(b.pendencias ?? '').trim();
    if (aguardando.length && !pendencias) {
      return new aCasa.Recusa(400, `${aguardando.map((c) => c.codigo).join(', ')} ainda não confirmou `
        + 'a ATA noturna da casa. Feche com pendência, dizendo o que faltou.');
    }
    aCasa.ATA_GERAL = { ...aCasa.ATA_GERAL, status: 'fechada', pendencias: pendencias || null,
      assinadaEm: new Date().toISOString() };
    aCasa.enfileirarCopia('ata', 'general_night_ata', aCasa.ATA_GERAL.id);
    return { status: 'fechada', aviso: 'ATA Geral Noturna assinada e fechada por você. Cada '
      + 'educador assinou apenas a própria passagem — nenhuma assinatura foi presumida.' };
  }
  return SEGUE;
}
