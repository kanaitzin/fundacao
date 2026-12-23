/*
 * O SERVIDOR DE MENTIRA DE UMA CASA: o plantão e a passagem, a rotina, o dossiê, as vivências e as fotos.
 *
 * Estas rotas moravam no `responder` do `mock-casa.ts` e vieram para cá na fase 384, só
 * mudando de lugar: cada bloco na mesma ordem, com as mesmas frases. O estado da casa é o
 * `aCasa` (`Casa`), que a fábrica monta; o que não for deste assunto devolve `SEGUE`, e o
 * `responder` pergunta ao arquivo seguinte, na ordem de sempre.
 */
import { CATEGORIAS_DOSSIE, DOSSIE_EXIGIDO, TAMANHO_MAXIMO, TIPOS_DE_ARQUIVO, TIPOS_DE_VIVENCIA, tituloProibido } from '../../../backend/src/modules/people/dossie-exigido';
import { DIAS_DA_SEMANA, TIPOS_ROTINA } from '../../../backend/src/modules/routine/rotina-vocabulario';
import { AMBIENTES_CASA, CLASSIFICACOES_EPISODIO, SECOES_ATA } from '../../../backend/src/modules/shifts/ata-secoes';
import type { Casa } from '../mock-casa';
import { SEGUE } from './segue';
import type { AtaArquivada, FotoMock, Plantao } from './tipos';

export function rotasPlantaoRotinaEDossie(aCasa: Casa, rota: string, seg: string[], q: URLSearchParams,
                   b: any, metodo: string): unknown {
  // ---- plantão e passagem
  if (rota === '/shifts/ata-sections') {
    return {
      secoes: SECOES_ATA, ambientes: AMBIENTES_CASA,
      classificacoesEpisodio: CLASSIFICACOES_EPISODIO,
      aviso: 'A ATA descreve o TURNO e os AMBIENTES. A organização da casa é do ambiente, '
        + 'nunca de quem arrumou ou deixou de arrumar (§3.3).',
    };
  }
  if (rota === '/shifts/abertas' && metodo === 'GET') {
    const fecha: Record<string, string[]> = {
      diurno: ['lider_diurno', 'equipe_tecnica', 'coordenador'],
      noturno: ['lider_noturno_geral', 'equipe_tecnica', 'coordenador'],
    };
    return aCasa.PLANTOES.filter((s) => s.data && aCasa.ataDo(s.id).status === 'aberta').map((s) => ({
      plantaoId: s.id, ataId: aCasa.ataDo(s.id).id, data: aCasa.dataDoPlantao(s), turno: s.turno,
      situacao: 'rascunho', podeFechar: fecha[s.turno]?.includes(aCasa.eu.role) ?? false,
    }));
  }
  if (rota === '/shifts' && metodo === 'GET') {
    return aCasa.PLANTOES.filter((s) => !s.data).map((s) => {
      const a = aCasa.ataDo(s.id);
      return {
        id: s.id, turno: s.turno, status: s.status, abertoEm: s.abertoEm, fechadoEm: s.fechadoEm,
        ataId: a.id, ataStatus: a.status,
        passagensAssinadas: s.passagens.length, recebimentos: s.recebimentos.length,
        assinaturasFaltantes: s.esperados.filter(
          (e) => !s.passagens.some((p) => p.userId === e.userId)).length,
      };
    });
  }
  if (rota === '/shifts' && metodo === 'POST') {
    const existente = aCasa.PLANTOES.find((s) => !s.data && s.turno === b.turno);
    if (existente) return { plantaoId: existente.id, novo: false, turno: b.turno };
    const novo: Plantao = {
      id: aCasa.uid(), turno: b.turno, status: 'aberto', abertoEm: new Date().toISOString(),
      fechadoEm: null, passagens: [], recebimentos: [],
      esperados: [{ quem: 'Nélio Fontes', cargo: 'lider_noturno_geral', userId: 'u8' }],
    };
    aCasa.PLANTOES = [...aCasa.PLANTOES, novo];
    return { plantaoId: novo.id, novo: true, turno: b.turno };
  }
  /**
   * O ARQUIVO DAS ATAS. Fica ANTES de `/shifts/:id`, e não por arrumação: o
   * roteador decide por segmento, `['shifts','ata-archive']` tem o mesmo
   * tamanho de `['shifts', id]`, e a consulta caía na busca do plantão — que
   * não achava nada e estourava com "reading 'id'". É a mesma regra do
   * servidor, onde a rota de palavra fixa vem antes do `:id`.
   *
   * Duas regras de alcance vivem aqui, e são as mesmas do servidor:
   * quem folheia (coordenação, equipe técnica e os dois líderes — o educador
   * não), e o que sai da ATA Geral Noturna (a linha desta casa; o caminho para
   * a folha das oito só para quem responde por ela).
   */
  // ---------- O PEDIDO DE LEITURA DA OBSERVAÇÃO RESTRITA (1540) ----------
  if (rota.startsWith('/shifts/ata-read-requests') && metodo === 'GET') {
    /* Uma rota para os dois lados, como no servidor: quem pediu vê os seus, quem
       decide vê a fila da casa. No servidor é a RLS que decide; aqui é este
       filtro, e ele tem de dizer a MESMA coisa (regra 14). */
    const decide = aCasa.DECIDE_LEITURA.includes(aCasa.eu.role);
    return {
      podeDecidir: decide,
      pedidos: aCasa.PEDIDOS_DE_LEITURA
        .filter((x) => decide || x.quemId === aCasa.eu.id)
        .map((x) => ({
          id: x.id, ataId: x.ataId, meu: x.quemId === aCasa.eu.id,
          quem: x.quem, cargo: x.cargo,
          data: aCasa.HOJE, turno: 'noturno',
          motivo: x.motivo, em: x.em,
          situacao: x.retiradoEm ? 'retirada'
            : x.liberado === null ? 'esperando' : x.liberado ? 'liberado' : 'negado',
          decididoPor: x.decidiuQuem, decididoEm: x.decidiuEm,
          motivoDaDecisao: x.motivoDaDecisao,
          retiradoPor: x.retiradoPor, retiradoEm: x.retiradoEm,
          motivoDaRetirada: x.motivoDaRetirada,
        })),
    };
  }
  if (seg[0] === 'shifts' && seg[1] === 'ata' && seg[3] === 'read-request'
      && metodo === 'POST') {
    const motivo = String(b.motivo ?? '').trim();
    if (aCasa.LE_RESTRITA.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(400, 'Você já lê as observações restritas desta casa.');
    }
    if (motivo.length < 10) {
      return new aCasa.Recusa(400, 'Escreva o que você precisa saber. Quem decide lê esta frase, e é '
        + 'por ela que decide.');
    }
    if (!aCasa.LINHAS_ATA.some((l) => l.ataId === seg[2] && l.restrita)) {
      return new aCasa.Recusa(400, 'Esta ATA não tem observação restrita nenhuma.');
    }
    if (aCasa.PEDIDOS_DE_LEITURA.some((x) => x.ataId === seg[2] && x.quemId === aCasa.eu.id
                                       && x.liberado === null)) {
      return new aCasa.Recusa(400, 'O seu pedido para esta ATA já está esperando resposta.');
    }
    if (aCasa.temLiberacao(seg[2], aCasa.eu.id)) {
      return new aCasa.Recusa(400, 'Você já foi liberado para ler as observações restritas desta ATA.');
    }
    const id = aCasa.uid();
    aCasa.PEDIDOS_DE_LEITURA.push({
      id, ataId: seg[2], quem: aCasa.eu.fullName, quemId: aCasa.eu.id, cargo: aCasa.eu.role,
      motivo, em: new Date().toISOString(),
      liberado: null, decidiuQuem: null, decidiuEm: null, motivoDaDecisao: null,
      retiradoEm: null, retiradoPor: null, motivoDaRetirada: null });
    return { id, aviso: 'Pedido registrado, com o seu motivo. A equipe técnica, a coordenação '
      + 'ou o Líder Diurno responde — e a resposta aparece aqui, liberada ou negada, com o '
      + 'motivo dela.' };
  }
  if (seg[0] === 'shifts' && seg[1] === 'ata-read-requests' && seg[3] === 'decide'
      && metodo === 'POST') {
    if (!aCasa.DECIDE_LEITURA.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Quem decide sobre a observação restrita é a equipe técnica, a '
        + 'coordenação ou o Líder Diurno da casa.');
    }
    const pedido = aCasa.PEDIDOS_DE_LEITURA.find((x) => x.id === seg[2]);
    if (!pedido) return new aCasa.Recusa(404, 'Não encontrado, ou fora do seu alcance.');
    if (pedido.liberado !== null) return new aCasa.Recusa(400, 'Este pedido já foi respondido.');
    if (pedido.quemId === aCasa.eu.id) return new aCasa.Recusa(400, 'Ninguém libera o próprio pedido.');
    const motivo = String(b.motivo ?? '').trim();
    if (motivo.length < 10) {
      return new aCasa.Recusa(400, 'Escreva por que você libera ou nega. Negar é o que a pessoa vai '
        + 'perguntar; liberar é o que alguém vai perguntar pela criança.');
    }
    pedido.liberado = !!b.liberar;
    pedido.decidiuQuem = aCasa.eu.fullName;
    pedido.decidiuEm = new Date().toISOString();
    pedido.motivoDaDecisao = motivo;
    return { ok: true, aviso: b.liberar
      ? 'Liberado, com o seu nome e o seu motivo. A pessoa passa a ler as observações '
        + 'restritas DESTA ATA, e de mais nenhuma. Você pode retirar a liberação depois.'
      : 'Negado, com o seu nome e o seu motivo. Quem pediu lê a sua resposta.' };
  }
  if (seg[0] === 'shifts' && seg[1] === 'ata-read-requests' && seg[3] === 'revoke'
      && metodo === 'POST') {
    if (!aCasa.DECIDE_LEITURA.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Quem decide sobre a observação restrita é a equipe técnica, a '
        + 'coordenação ou o Líder Diurno da casa.');
    }
    const pedido = aCasa.PEDIDOS_DE_LEITURA.find((x) => x.id === seg[2]);
    if (!pedido) return new aCasa.Recusa(404, 'Não encontrado, ou fora do seu alcance.');
    if (pedido.liberado !== true || pedido.retiradoEm) {
      return { ok: true, mudou: false, aviso: 'Esta liberação já não estava valendo.' };
    }
    const motivo = String(b.motivo ?? '').trim();
    if (motivo.length < 10) {
      return new aCasa.Recusa(400, 'Escreva por que a liberação sai. Quem foi liberado vai perguntar.');
    }
    pedido.retiradoEm = new Date().toISOString();
    pedido.retiradoPor = aCasa.eu.fullName;
    pedido.motivoDaRetirada = motivo;
    return { ok: true, mudou: true,
      aviso: 'Liberação retirada, com o motivo. O pedido e a liberação continuam registrados '
        + '— é a história que responde depois.' };
  }

  if (rota === '/shifts/ata-archive' && metodo === 'GET') {
    /* O EDUCADOR ENTROU NA 1510 — "cada educador pode ver uma ata unificada da
       passagem dos dias anteriores" (22/09). Regra 14: a lista aqui é a mesma da
       `app_consulta_arquivo_ata`. */
    const folheia = ['coordenador', 'equipe_tecnica', 'lider_diurno',
                     'lider_noturno_geral', 'gestor_geral', 'educador'].includes(aCasa.eu.role);
    if (!folheia) {
      return new aCasa.Recusa(403,
        'O arquivo das ATAS é de quem trabalha nesta casa. Se você está vendo isto, '
        + 'fale com a coordenação. Pode ser que o seu vínculo com a casa não esteja lançado.');
    }
    /* E A ATA GERAL NOTURNA CONTINUA FORA para quem não a lê (1510): abrir a
       Geral ao educador de carona responderia à §10.2, que é pergunta da
       Fundação. A lista é a da política `gna_select`. */
    const leGeral = ['lider_noturno_geral', 'equipe_tecnica', 'coordenador',
                     'gestor_geral', 'lider_diurno'].includes(aCasa.eu.role);
    const escala = String(q.get('escala') ?? 'dia');
    const base = String(q.get('data') || aCasa.HOJE);
    const { de, ate } = aCasa.janelaDeConsulta(escala, base);
    const veFolhaCompleta = aCasa.eu.role === 'gestor_geral' || aCasa.eu.role === 'lider_noturno_geral';

    /* Os plantões vivos saem dos plantões de verdade do protótipo, cada um no dia
       em que começou (fase 206): de dia, o noturno vivo é o de ONTEM; de noite, o
       diurno e o noturno vivos são do dia em que a noite começou. Assim o
       calendário e a tela da Passagem contam a mesma história. */
    const diaDoDiurno = aCasa.DE_NOITE ? aCasa.DIA_DO_NOTURNO : aCasa.HOJE;
    const diaDoNoturno = aCasa.DE_NOITE ? aCasa.DIA_DO_NOTURNO : aCasa.ONTEM_SP;
    const vivos = new Map<string, AtaArquivada>();
    const vivo = (data: string) => {
      if (!vivos.has(data)) {
        const doLivro = aCasa.ARQUIVO_ATAS.find((x) => x.data === data);
        vivos.set(data, doLivro ? { ...doLivro } : { data, diurno: null, noturno: null, geral: null });
      }
      return vivos.get(data)!;
    };
    vivo(diaDoDiurno).diurno = aCasa.capaDoPlantao('diurno');
    vivo(diaDoNoturno).noturno = aCasa.capaDoPlantao('noturno');
    vivo(aCasa.HOJE).geral = aCasa.linhaDaCasaNaGeral();
    /* E os plantões de dias anteriores que o protótipo tem vivos (a ATA do
       sábado que ninguém fechou): no calendário eles aparecem abertos. */
    for (const p of aCasa.PLANTOES.filter((x) => x.data)) {
      (vivo(aCasa.dataDoPlantao(p)) as any)[p.turno] = aCasa.capaDe(p);
    }
    const dias = [
      ...[...vivos.values()],
      ...aCasa.ARQUIVO_ATAS.filter((x) => !vivos.has(x.data)),
    ].sort((x, y) => (x.data < y.data ? 1 : -1))
     .filter((d) => d.data >= de && d.data <= ate)
     .filter((d) => d.diurno || d.noturno || d.geral)
     .map((d) => ({ ...d,
       geral: leGeral && d.geral && { ...d.geral,
         id: veFolhaCompleta ? aCasa.ATA_GERAL.id : null,
         /* Fase 138: **o id da folha das oito não sai daqui** para quem só
            corrige a linha desta casa — com ele, a linha das outras sete estaria a
            uma chamada de distância. A tela corrige pela DATA. */
         podeCorrigir: ['lider_diurno', 'equipe_tecnica', 'coordenador'].includes(aCasa.eu.role),
         correcoes: (d.geral as any).correcoes ?? [] } }));

    return { de, ate, escala, dias,
      notaAtaGeral: !leGeral
        ? 'A ATA Geral Noturna — o que a instituição registrou sobre as oito casas — não '
          + 'aparece aqui. Quem lê a linha desta casa na Geral é a coordenação, a equipe '
          + 'técnica e os líderes.'
        : veFolhaCompleta
        ? 'Da ATA Geral Noturna aparece aqui a linha desta casa. A folha completa das oito '
          + 'casas você abre pela ATA Geral do dia.'
        : 'Da ATA Geral Noturna aparece a linha desta casa — o que o Líder Noturno Geral '
          + 'registrou sobre ela. O que ele registrou sobre as outras casas é assunto delas.' };
  }

  // ---------- A ROTINA DA CASA (§8.1) ----------
  // Versionada de verdade também aqui: abrir versão nova ENCERRA a atual com a
  // data de hoje e COPIA os itens. Se a demonstração deixasse a rotina ser
  // reescrita, ela ensinaria o contrário do que o sistema faz.
  // ---------- O DOSSIÊ DO ACOLHIDO (§6.1) e as VIVÊNCIAS (§6.9) ----------
  // Palavra fixa antes dos ramos `:id`, pela mesma razão do servidor.
  if (rota === '/people/dossie/catalogo') {
    aCasa.semearDossie();
    return { categorias: CATEGORIAS_DOSSIE, itens: DOSSIE_EXIGIDO,
      tiposDeVivencia: TIPOS_DE_VIVENCIA, tamanhoMaximo: TAMANHO_MAXIMO,
      aceitos: TIPOS_DE_ARQUIVO.map((t) => t.rotulo),
      aviso: 'O arquivo é conferido pela assinatura dele, não pela extensão. E o título nunca '
        + 'leva CPF, diagnóstico nem teor de decisão judicial: nome de arquivo aparece em '
        + 'lista, em busca e em pasta compartilhada.' };
  }
  if (seg[0] === 'people' && seg[2] === 'dossie' && metodo === 'GET') {
    aCasa.semearDossie();
    const meus = aCasa.DOSSIE_DOCS.filter((d) => d.personId === seg[1])
      .map(({ textos, ...d }) => ({ ...d, texto: textos?.length ? textos[textos.length - 1] : null }));
    const podeJudicial = aCasa.VE_JUDICIAL.includes(aCasa.eu.role);
    const categorias = CATEGORIAS_DOSSIE
      .filter((c) => !c.restrita || podeJudicial)
      .map((cat) => {
        const itens = DOSSIE_EXIGIDO.filter((i) => i.categoria === cat.code).map((i) => {
          const dele = meus.filter((d) => d.chave === i.chave);
          return { ...i, documentos: dele,
            situacao: dele.some((d) => d.aceitoEm) ? 'aceito'
              : dele.length ? 'aguardando_conferencia' : 'falta' };
        });
        return { ...cat, itens,
          obrigatoriosQueFaltam: itens.filter((i) => i.obrigatorio && i.situacao === 'falta')
            .map((i) => i.label),
          aguardandoConferencia: itens.filter((i) => i.situacao === 'aguardando_conferencia').length };
      });
    return { categorias, avulsos: meus.filter((d) => !d.chave),
      vence: meus.filter((d) => d.validoAte).slice(0, 5),
      aviso: 'Anexar não é conferir. O arquivo entra, e o aceite é de quem OLHOU e disse que é '
        + 'aquele documento e que está legível — com o nome dessa pessoa e o horário.' };
  }
  if (seg[0] === 'people' && seg[2] === 'documents' && seg.length === 3 && metodo === 'POST') {
    const proibido = tituloProibido(String(b.titulo ?? ''));
    if (proibido) return new aCasa.Recusa(400, proibido);
    const noNome = tituloProibido(String(b.nomeArquivo ?? 'arquivo'));
    if (noNome) return new aCasa.Recusa(400, `O NOME DO ARQUIVO tem o mesmo problema: ${noNome}`);
    const tipo = aCasa.tipoDoDataUrl(String(b.conteudo ?? ''));
    if (!tipo) {
      return new aCasa.Recusa(400,
        'Este arquivo não é imagem nem PDF. O dossiê guarda documento digitalizado, e a '
        + 'conferência é pela assinatura do arquivo, não pela extensão do nome.');
    }
    const condicaoId = b.condicaoId ? String(b.condicaoId) : null;
    const restricaoId = b.restricaoId ? String(b.restricaoId) : null;
    if (condicaoId && restricaoId) {
      return new aCasa.Recusa(400, 'Anexe a um registro de cada vez: a alergia ou a restrição.');
    }
    if ((condicaoId || restricaoId) && (b.categoria !== 'saude' || b.chave)) {
      return new aCasa.Recusa(400, 'O laudo e a receita da alergia ou da restrição ficam na pasta da saúde.');
    }
    const id = aCasa.uid();
    aCasa.DOSSIE_DOCS.unshift({ id, personId: String(seg[1]), chave: b.chave ? String(b.chave) : null,
      condicaoId, restricaoId,
      categoria: String(b.categoria), titulo: String(b.titulo).trim(),
      emitidoEm: b.emitidoEm ? String(b.emitidoEm) : null,
      validoAte: b.validoAte ? String(b.validoAte) : null, origem: null,
      anexadoEm: new Date().toISOString(), anexadoPor: aCasa.eu.fullName,
      aceitoEm: null, aceitoPor: null, notaDoAceite: null, versao: 1,
      conteudo: String(b.conteudo),
      arquivo: { nome: String(b.nomeArquivo), tipo,
                 tamanho: Math.round(String(b.conteudo).length * 0.75), sha256: aCasa.uid() } });
    return { id, tipo,
      aviso: 'Arquivo guardado — e ainda NÃO conferido. Abra a prévia e confirme que é este '
        + 'documento e que está legível; o aceite fica com o seu nome e o horário.' };
  }
  if (seg[0] === 'people' && seg[2] === 'documents' && seg[4] === 'accept' && metodo === 'POST') {
    const d = aCasa.DOSSIE_DOCS.find((x) => x.id === seg[3]);
    if (!d) return new aCasa.Recusa(404, 'Documento não encontrado.');
    if (d.aceitoEm) {
      return new aCasa.Recusa(400,
        'Este documento não existe nesta criança, ou já foi conferido. Se o arquivo estiver '
        + 'errado, anexe a versão certa. O que foi aceito antes continua registrado.');
    }
    d.aceitoEm = new Date().toISOString(); d.aceitoPor = aCasa.eu.fullName;
    d.notaDoAceite = b.nota ? String(b.nota) : null;
    return { ok: true, aviso: 'Conferido, com o seu nome e o horário.' };
  }
  /* BAIXAR (fase 124). Mesma leitura, outro ato — e é o servidor que registra
     a saída, e não o navegador salvando os bytes que a prévia já tem. */
  if (seg[0] === 'people' && seg[2] === 'documents' && seg[4] === 'download'
      && metodo === 'POST') {
    const d = aCasa.DOSSIE_DOCS.find((x) => x.id === seg[3]);
    if (!d) return new aCasa.Recusa(404, 'Documento não encontrado.');
    const [cab, dados] = d.conteudo.split(',');
    return { nome: d.arquivo.nome, tipo: (cab.match(/data:([^;]+)/) ?? [])[1] ?? 'image/jpeg',
             conteudo: dados ?? '' };
  }
  /* O TEXTO CONFERIDO DO PAPEL (fase 234): quem pode anexar guarda; corrigir acrescenta versão. */
  if (seg[0] === 'people' && seg[2] === 'documents' && seg[4] === 'texto' && metodo === 'POST') {
    const d = aCasa.DOSSIE_DOCS.find((x) => x.id === seg[3] && x.personId === seg[1]);
    if (!d) return new aCasa.Recusa(404, 'Documento não encontrado.');
    if (!aCasa.GUARDA_TEXTO_DO_DOCUMENTO.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Quem guarda o texto do documento é quem pode anexar documento ao perfil.');
    }
    const texto = typeof b.texto === 'string' ? b.texto.trim() : '';
    if (!texto) return new aCasa.Recusa(400, 'Escreva ou confira o texto antes de guardar.');
    if (texto.length > 20000) return new aCasa.Recusa(400, 'O texto passa de 20 mil letras. Guarde só a parte que importa.');
    d.textos ??= [];
    const versao = d.textos.length + 1;
    d.textos.push({ texto, versao, origem: b.origem === 'digitado' ? 'digitado' : 'leitura_no_aparelho',
      por: aCasa.eu.fullName, em: new Date().toISOString() });
    return { ok: true, versao };
  }
  /* As páginas para ler: a foto volta como veio. O PDF é desenhado pelo servidor
     instalado; o servidor de mentira não tem quem desenhe. */
  if (seg[0] === 'people' && seg[2] === 'documents' && seg[4] === 'paginas' && metodo === 'GET') {
    const d = aCasa.DOSSIE_DOCS.find((x) => x.id === seg[3]);
    if (!d) return new aCasa.Recusa(404, 'Documento não encontrado.');
    if (d.conteudo.startsWith('data:image')) return { paginas: [d.conteudo], total: 1 };
    return new aCasa.Recusa(400, 'Neste protótipo a leitura do PDF fica para o sistema instalado. Com foto, ela lê aqui.');
  }
  if (seg[0] === 'people' && seg[2] === 'documents' && seg[4] === 'file' && metodo === 'GET') {
    const d = aCasa.DOSSIE_DOCS.find((x) => x.id === seg[3]);
    if (!d) return new aCasa.Recusa(404, 'Documento não encontrado.');
    const [cab, dados] = d.conteudo.split(',');
    return { nome: d.arquivo.nome, tipo: (cab.match(/data:([^;]+)/) ?? [])[1] ?? 'image/jpeg',
             conteudo: dados ?? '' };
  }
  if (seg[0] === 'people' && seg[2] === 'memories' && seg.length === 3 && metodo === 'GET') {
    aCasa.semearDossie();
    const itens = aCasa.VIVENCIAS.filter((v) => v.personId === seg[1]).map((v) => ({
      id: v.id, tipo: v.tipo, quando: v.quando, descricao: v.descricao,
      /* Derivados das fotos que EXISTEM, como no servidor (fase 124). */
      temFoto: v.fotos.length > 0,
      autorizacaoRegistrada: v.fotos.length > 0
        && v.fotos.every((f) => f.autorizacaoRegistrada),
      fotos: v.fotos.map((f) => ({
        id: f.id, nome: f.nome, tipo: f.tipo,
        autorizacaoRegistrada: f.autorizacaoRegistrada,
        temMiniatura: true,
        quemAparece: aCasa.MARCAS_FOTO.filter((m) => m.fotoId === f.id && !m.retirada).map((m) => ({
          marcaId: m.id, personId: m.personId, nome: aCasa.todosKids().find((k) => k.id === m.personId)?.nome ?? '',
          autorizacaoRegistrada: m.autorizada, marcadaPor: m.por })),
      })),
      arquivo: v.fotos.length ? { nome: v.fotos[0].nome, tipo: v.fotos[0].tipo } : null,
      registradoPor: v.registradoPor, registradoEm: v.registradoEm,
    }));
    /* Conta FOTOS sem autorização, e não vivências: a autorização é por foto. */
    const semAutorizacao = itens
      .reduce((n, v) => n + v.fotos.filter((f) => !f.autorizacaoRegistrada).length, 0);
    return { itens, tipos: TIPOS_DE_VIVENCIA, semAutorizacao,
      aviso: 'Este álbum é da criança. É o que ela leva quando sai, e costuma ser a única '
        + 'coisa do acolhimento que ela vai querer rever.',
      avisoDaAutorizacao: semAutorizacao > 0
        ? `${semAutorizacao} ${semAutorizacao === 1 ? 'foto está' : 'fotos estão'} sem a `
          + 'autorização de uso de imagem registrada. O sistema não impede — mas registra que '
          + 'não está, para ninguém ser pego de surpresa quando alguém perguntar.'
        : '' };
  }
  if (seg[0] === 'people' && seg[2] === 'memories' && seg.length === 3 && metodo === 'POST') {
    if (!TIPOS_DE_VIVENCIA.some((t) => t.code === b.tipo)) {
      return new aCasa.Recusa(400, 'Tipo de vivência inválido.');
    }
    if (String(b.descricao ?? '').trim().length < 5) {
      return new aCasa.Recusa(400,
        'Escreva o que aconteceu. A foto sozinha, daqui a dez anos, não diz de que dia foi.');
    }
    /* Uma lista só, venha ela do campo antigo ou do novo — como no servidor.
       Duas maneiras de receber a mesma coisa é como as duas divergem depois. */
    const pedidas: any[] = [
      ...(b.conteudo ? [{ conteudo: b.conteudo, nomeArquivo: b.nomeArquivo,
                          autorizacaoRegistrada: b.autorizacaoRegistrada }] : []),
      ...(Array.isArray(b.fotos) ? b.fotos : []),
    ];
    for (const f of pedidas) {
      if (!String(f.conteudo ?? '').startsWith('data:image')) {
        return new aCasa.Recusa(400, 'A vivência recebe FOTO. Documento vai para o dossiê.');
      }
    }
    if (pedidas.length > 12) {
      return new aCasa.Recusa(400,
        'Envie até 12 fotos por vez. Não é limite do álbum. É o tamanho de um envio que cabe '
        + 'numa conexão de casa; registre outra vivência, ou mande em duas levas.');
    }
    const id = aCasa.uid();
    const fotos: FotoMock[] = pedidas.map((f) => ({
      id: aCasa.uid(), nome: String(f.nomeArquivo ?? 'foto'), tipo: 'image/jpeg',
      conteudo: String(f.conteudo), autorizacaoRegistrada: f.autorizacaoRegistrada === true,
      miniatura: f.miniatura ? `data:image/jpeg;base64,${f.miniatura}` : undefined,
    }));
    aCasa.VIVENCIAS.unshift({ id, personId: String(seg[1]), tipo: String(b.tipo),
      quando: String(b.quando), descricao: String(b.descricao).trim(), fotos,
      registradoPor: aCasa.eu.fullName, registradoEm: new Date().toISOString() });
    return { id, fotos: fotos.length,
      aviso: fotos.length && !fotos.every((f) => f.autorizacaoRegistrada)
        ? 'Vivência registrada. A autorização de uso de imagem NÃO está registrada nesta foto — '
          + 'fica anotado assim, e o álbum mostra.'
        : 'Vivência registrada no álbum da criança.' };
  }
  /* A MINIATURA (fase 209): antes do ramo da foto inteira, que casaria pelo começo. */
  if (seg[0] === 'people' && seg[2] === 'memories' && seg[4] === 'photos' && seg[6] === 'miniatura' && metodo === 'GET') {
    aCasa.semearDossie();
    const v = aCasa.VIVENCIAS.find((x) => x.id === seg[3]);
    const f = v?.fotos.find((x) => x.id === seg[5]);
    if (!f) return new aCasa.Recusa(404, 'Esta vivência não tem foto.');
    return { nome: f.nome, tipo: 'image/jpeg', conteudo: (f.miniatura ?? f.conteudo).split(',')[1] ?? '' };
  }
  /* QUEM APARECE NA FOTO (fase 209). */
  if (seg[0] === 'people' && seg[1] === 'memory-photos' && seg[3] === 'pessoas' && metodo === 'POST') {
    aCasa.semearDossie();
    if (!['educador', 'lider_diurno', 'lider_noturno_geral', 'equipe_tecnica', 'coordenador'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Quem marca é a equipe da casa.');
    }
    const v = aCasa.VIVENCIAS.find((x) => x.fotos.some((f) => f.id === seg[2]));
    if (!v || !aCasa.todosKids().some((k) => k.id === b.personId)) return new aCasa.Recusa(404, 'Foto ou criança não encontrada nesta casa.');
    if (v.personId === b.personId) return new aCasa.Recusa(400, 'A foto já é do álbum desta criança.');
    if (aCasa.MARCAS_FOTO.some((m) => m.fotoId === seg[2] && m.personId === b.personId && !m.retirada)) {
      return new aCasa.Recusa(409, 'Esta criança já está marcada nesta foto.');
    }
    const id = aCasa.uid();
    aCasa.MARCAS_FOTO.push({ id, fotoId: seg[2], personId: String(b.personId), autorizada: b.autorizacaoRegistrada === true,
      por: aCasa.eu.fullName, em: new Date().toISOString() });
    return { marcaId: id, aviso: 'Marcada. A foto passa a aparecer no álbum dela também.' };
  }
  if (seg[0] === 'people' && seg[1] === 'memory-tags' && seg[3] === 'remover' && metodo === 'POST') {
    const m = aCasa.MARCAS_FOTO.find((x) => x.id === seg[2]);
    if (!m) return new aCasa.Recusa(404, 'Marca não encontrada.');
    if (m.retirada) return new aCasa.Recusa(409, 'Esta marca já foi retirada.');
    if (String(b.motivo ?? '').trim().length < 5) return new aCasa.Recusa(400, 'Escreva por que a marca sai (ex.: não é ela na foto).');
    m.retirada = { por: aCasa.eu.fullName, em: new Date().toISOString(), motivo: String(b.motivo).trim() };
    return { aviso: 'A marca saiu, e fica registrado quem tirou e por quê.' };
  }
  if (seg[0] === 'people' && seg[2] === 'aparece-em' && metodo === 'GET') {
    aCasa.semearDossie();
    return aCasa.MARCAS_FOTO.filter((m) => m.personId === seg[1] && !m.retirada).flatMap((m) => {
      const v = aCasa.VIVENCIAS.find((x) => x.fotos.some((f) => f.id === m.fotoId));
      return v ? [{ marcaId: m.id, fotoId: m.fotoId, vivenciaId: v.id, donoId: v.personId,
        descricao: v.descricao, quando: v.quando, autorizacaoRegistrada: m.autorizada,
        marcadaPor: m.por, marcadaEm: m.em }] : [];
    });
  }
  /* UMA foto específica (fase 124). Antes do ramo `/file`, que casaria por
     posição se a ordem se invertesse — é a falha 3 do `contrato-rotas`. */
  if (seg[0] === 'people' && seg[2] === 'memories' && seg[4] === 'photos' && metodo === 'GET') {
    const v = aCasa.VIVENCIAS.find((x) => x.id === seg[3]);
    const f = v?.fotos.find((x) => x.id === seg[5]);
    if (!f) return new aCasa.Recusa(404, 'Esta vivência não tem foto.');
    return { nome: f.nome, tipo: f.tipo, conteudo: f.conteudo.split(',')[1] ?? '' };
  }
  if (seg[0] === 'people' && seg[2] === 'memories' && seg[4] === 'file' && metodo === 'GET') {
    const v = aCasa.VIVENCIAS.find((x) => x.id === seg[3]);
    const f = v?.fotos[0];
    if (!f) return new aCasa.Recusa(404, 'Esta vivência não tem foto.');
    return { nome: f.nome, tipo: f.tipo, conteudo: f.conteudo.split(',')[1] ?? '' };
  }

  if (seg[0] === 'routine' && seg.length === 1 && metodo === 'GET') {
    const v = aCasa.VERSOES_ROTINA.find((x) => x.vigenteAte === null) ?? null;
    return {
      chegaram: aCasa.ROTINA_DE_ANTES.filter((x) => aCasa.todosKids().some((k) => k.id === x.personId))
        .sort((a, z) => a.inicio.localeCompare(z.inicio))
        .map((x) => ({
          id: x.id, acolhido: { id: x.personId, nome: aCasa.kid(x.personId)?.nome ?? 'Acolhido' },
          tipo: x.tipo, titulo: x.titulo, inicio: x.inicio, fim: x.fim, diasSemana: x.diasSemana,
          instrucoes: x.instrucoes, transporte: null, deOnde: x.deOnde, chegouEm: x.chegouEm,
          decisao: x.decisao, decididoPor: x.decididoPor, decididoEm: x.decididoEm,
        })),
      versao: v ? { id: v.id, numero: v.numero, vigenteDesde: v.vigenteDesde, nota: v.nota } : null,
      itens: v ? aCasa.ITENS_ROTINA.filter((i) => i.versaoId === v.id)
        .sort((a, z) => a.inicio.localeCompare(z.inicio))
        .map((i) => ({
          id: i.id, tipo: i.tipo, titulo: i.titulo, inicio: i.inicio, fim: i.fim,
          diasSemana: i.diasSemana, coletiva: i.coletiva,
          acolhido: i.acolhidoId
            ? { id: i.acolhidoId,
                nome: aCasa.KIDS.find((k) => k.id === i.acolhidoId)?.nome ?? '(fora do seu alcance)',
                visivel: aCasa.KIDS.some((k) => k.id === i.acolhidoId) }
            : null,
          instrucoes: i.instrucoes, transporte: null,
          prioridade: 3, exigeCiencia: !i.coletiva,
        })) : [],
      tipos: TIPOS_ROTINA, dias: DIAS_DA_SEMANA,
      podeAlterar: aCasa.ALTERA_ROTINA.includes(aCasa.eu.role),
      aviso: v
        ? 'Alterar a rotina cria uma VERSÃO NOVA. A anterior continua inteira: é ela que '
          + 'explica por que o dia de dois meses atrás foi daquele jeito.'
        : 'Esta casa ainda não tem rotina registrada. Enquanto não tiver, o dia nasce '
          + 'do que está na agenda e do que a equipe lançar — e não de um molde escrito.',
    };
  }
  if (seg[0] === 'routine' && seg[1] === 'history' && metodo === 'GET') {
    /* Os itens de cada versão vão junto, como no servidor (fase 331). */
    return [...aCasa.VERSOES_ROTINA].sort((a, z) => z.numero - a.numero).map((v) => ({
      numero: v.numero, vigenteDesde: v.vigenteDesde, vigenteAte: v.vigenteAte,
      nota: v.nota, atual: v.vigenteAte === null,
      itens: aCasa.ITENS_ROTINA.filter((i) => i.versaoId === v.id)
        .sort((a, z) => a.inicio.localeCompare(z.inicio))
        .map((i) => ({
          id: i.id, tipo: i.tipo, titulo: i.titulo, inicio: i.inicio, fim: i.fim,
          diasSemana: i.diasSemana, coletiva: i.coletiva,
          acolhido: i.acolhidoId
            ? { id: i.acolhidoId, nome: aCasa.KIDS.find((k) => k.id === i.acolhidoId)?.nome ?? '(fora do seu alcance)',
                visivel: aCasa.KIDS.some((k) => k.id === i.acolhidoId) }
            : null,
          instrucoes: i.instrucoes, transporte: null, prioridade: 3, exigeCiencia: !i.coletiva,
        })),
    }));
  }
  if (seg[0] === 'routine' && seg[1] === 'da-casa-de-antes' && seg[3] === 'dispensar' && metodo === 'POST') {
    if (!aCasa.ALTERA_ROTINA.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Somente equipe técnica e coordenação alteram a rotina.');
    }
    const x = aCasa.ROTINA_DE_ANTES.find((i) => i.id === seg[2]);
    if (!x) return new aCasa.Recusa(404, 'Este item da casa de antes não foi encontrado.');
    if (x.decisao) return new aCasa.Recusa(409, 'Alguém já decidiu este item. Abra a rotina de novo para ver.');
    x.decisao = 'dispensado'; x.decididoPor = aCasa.eu.fullName; x.decididoEm = new Date().toISOString();
    return { ok: true, aviso: 'Anotado. O item continua escrito em "O que já foi decidido".' };
  }
  if (seg[0] === 'routine' && seg[1] === 'versions' && seg.length === 2 && metodo === 'POST') {
    if (!aCasa.ALTERA_ROTINA.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Somente equipe técnica e coordenação alteram a rotina.');
    }
    if (!String(b.motivo ?? '').trim()) {
      return new aCasa.Recusa(400, 'Descreva o motivo da nova versão da rotina.');
    }
    const atual = aCasa.VERSOES_ROTINA.find((x) => x.vigenteAte === null) ?? null;
    if (atual) atual.vigenteAte = aCasa.HOJE;
    const nova = { id: aCasa.uid(), numero: (atual?.numero ?? 0) + 1, vigenteDesde: aCasa.HOJE,
                   vigenteAte: null as string | null, nota: String(b.motivo).trim() };
    aCasa.VERSOES_ROTINA.push(nova);
    // Copiar os itens é o que faz a versão nova ser um PONTO DE PARTIDA e não
    // uma folha em branco: ninguém reescreve a rotina inteira para mudar a
    // hora da janta.
    if (atual) {
      for (const i of aCasa.ITENS_ROTINA.filter((x) => x.versaoId === atual.id)) {
        aCasa.ITENS_ROTINA.push({ ...i, id: aCasa.uid(), versaoId: nova.id });
      }
    }
    return { versaoId: nova.id, numero: nova.numero };
  }
  if (seg[0] === 'routine' && seg[1] === 'versions' && seg[3] === 'items' && metodo === 'POST') {
    if (!aCasa.ALTERA_ROTINA.includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Somente equipe técnica e coordenação alteram a rotina.');
    }
    const v = aCasa.VERSOES_ROTINA.find((x) => x.id === seg[2]);
    if (!v) return new aCasa.Recusa(404, 'Versão de rotina não encontrada.');
    if (v.vigenteAte !== null) {
      return new aCasa.Recusa(409,
        'Esta versão da rotina já foi encerrada e não recebe itens novos. O que ela contém é o '
        + 'que a casa seguiu naquele período. Abra uma versão nova para alterar a rotina.');
    }
    if (!TIPOS_ROTINA.some((t) => t.code === b.kind)) {
      return new aCasa.Recusa(400, 'Tipo de item de rotina inválido.');
    }
    if (!/^\d{2}:\d{2}$/.test(String(b.startTime ?? ''))) {
      return new aCasa.Recusa(400, 'Informe o horário de início no formato 07:00.');
    }
    if (String(b.title ?? '').trim().length < 3) {
      return new aCasa.Recusa(400, 'Dê um nome ao item: é o que a educadora lê na linha do dia.');
    }
    if (!b.collective && !b.personId) {
      return new aCasa.Recusa(400, 'Item individual precisa indicar o acolhido.');
    }
    const deAntes = b.daTransferencia
      ? aCasa.ROTINA_DE_ANTES.find((i) => i.id === b.daTransferencia) : null;
    if (b.daTransferencia && !deAntes) {
      return new aCasa.Recusa(404, 'Este item da casa de antes não foi encontrado.');
    }
    if (deAntes?.decisao === 'entrou') {
      return new aCasa.Recusa(409, 'Alguém já decidiu este item. Abra a rotina de novo para ver.');
    }
    if (deAntes && (b.collective !== false || b.personId !== deAntes.personId)) {
      return new aCasa.Recusa(400, 'Este item era só de outra criança. Escolha a criança de quem ele era.');
    }
    const id = aCasa.uid();
    if (deAntes) {
      deAntes.decisao = 'entrou'; deAntes.decididoPor = aCasa.eu.fullName; deAntes.decididoEm = new Date().toISOString();
    }
    aCasa.ITENS_ROTINA.push({
      id, versaoId: v.id, tipo: String(b.kind), titulo: String(b.title).trim(),
      inicio: String(b.startTime), fim: b.endTime ? String(b.endTime) : null,
      diasSemana: Array.isArray(b.weekdays) ? b.weekdays : [0, 1, 2, 3, 4, 5, 6],
      coletiva: b.collective !== false,
      acolhidoId: b.collective === false ? String(b.personId) : null,
      instrucoes: b.instructions ? String(b.instructions) : null,
    });
    return { id };
  }
  return SEGUE;
}
