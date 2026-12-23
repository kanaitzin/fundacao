/*
 * O SERVIDOR DE MENTIRA DE UMA CASA: os relatos independentes, os avisos, a Acolhe+AI e o aviso no celular.
 *
 * Estas rotas moravam no `responder` do `mock-casa.ts` e vieram para cá na fase 384, só
 * mudando de lugar: cada bloco na mesma ordem, com as mesmas frases. O estado da casa é o
 * `aCasa` (`Casa`), que a fábrica monta; o que não for deste assunto devolve `SEGUE`, e o
 * `responder` pergunta ao arquivo seguinte, na ordem de sempre.
 */
import { ErroApi } from '../api';
import { quantos } from '../../../backend/src/kernel/common/quantos';
import type { Casa } from '../mock-casa';
import { SEGUE } from './segue';
import type { RelatoMock } from './tipos';
import {
  type ItemQueEspera, O_QUE_ESPERA_CADA_CARGO,
} from '../../../backend/src/modules/reports/esperando-por-voce.regra';

export function rotasRelatosAvisosEAcolhe(aCasa: Casa, rota: string, seg: string[], q: URLSearchParams,
                   b: any, metodo: string): unknown {
  // ---- relatos independentes (§12.2)
  /*
   * As sete opções vêm do SERVIDOR, e é por isso que a tela não inventa a
   * lista: "presenciei integralmente" e "soube depois" não são a mesma frase,
   * e num caso de proteção a diferença entre elas é o dado.
   */
  if (rota === '/statements/options') return aCasa.OPCOES_TESTEMUNHO;
  /*
   * AS COBRANÇAS DE RELATO (1000).
   *
   * O servidor de mentira responde o que o servidor responde: a cobrança é do
   * educador que estava no turno, e some quando ele escreve — inclusive quando
   * o que ele escreve é "Não presenciei".
   */
  if (rota === '/statements/requests') {
    return aCasa.COBRANCAS
      .filter((k) => k.userId === aCasa.eu.id && !k.respondida)
      .map((k) => ({
        id: k.id, casaId: aCasa.CASA.id, contexto: 'ocorrencia',
        entidade: 'incident', entidadeId: k.incidentId,
        pergunta: k.pergunta, abertaEm: k.abertaEm,
      }));
  }
  if (seg[0] === 'statements' && seg[1] === 'requests' && seg[2] === 'incident') {
    if (!['equipe_tecnica', 'coordenador', 'lider_diurno', 'lider_noturno_geral',
          'gestor_geral'].includes(aCasa.eu.role)) {
      throw new ErroApi(403, 'Só quem organiza o turno vê quem ainda não relatou.');
    }
    return aCasa.COBRANCAS.filter((k) => k.incidentId === seg[3]).map((k) => ({
      userId: k.userId, quem: k.quem, respondeu: k.respondida,
      quando: k.respondida ? k.abertaEm : null, origem: k.origem,
    }));
  }

  if (rota === '/statements' && metodo === 'POST') {
    const op = aCasa.OPCOES_TESTEMUNHO.find((o) => o.code === String(b.witness ?? ''));
    if (!op) {
      return new aCasa.Recusa(400, 'Informe como você participou do fato: '
        + aCasa.OPCOES_TESTEMUNHO.map((o) => o.label).join('; ') + '.');
    }
    // "Sem informação adicional" é resposta legítima e dispensa texto. As
    // demais afirmam algo sobre um fato e precisam dizer o quê.
    if (op.code !== 'sem_informacao_adicional' && String(b.body ?? '').trim().length < 10) {
      return new aCasa.Recusa(400, 'Escreva o que você viu: o fato, o horário e o que foi feito.');
    }
    aCasa.RELATOS.push({
      id: aCasa.uid(), entity: String(b.entity ?? ''), entityId: String(b.entityId ?? ''),
      autor: aCasa.eu.fullName, autorId: aCasa.eu.id, testemunho: op.label, codigoTestemunho: op.code,
      relato: String(b.body ?? ''), restrito: b.restrito === true,
      quando: String(b.happenedAt ?? new Date().toISOString()),
      /* Sem isto, o relato escrito na demonstração não chegaria ao perfil da
         criança, e o bloco da fase 128 diria que não há nada escrito sobre ela
         um segundo depois de alguém escrever. */
      personId: b.personId ? String(b.personId) : null,
    });
    return { ok: true,
      aviso: 'Relato registrado com o seu nome. Ninguém edita o relato de ninguém — se '
        + 'precisar corrigir, escreva outro ao lado.' };
  }

  if (rota === '/statements' && metodo === 'GET') {
    return aCasa.relatosDe(String(q.get('entity') ?? ''), String(q.get('entityId') ?? ''));
  }

  /*
   * `GET /statements/person/:personId` — o que se escreveu SOBRE ela (fase 128).
   *
   * A decisão de 20/09 desenha isto: quem ALCANÇA lê o texto; quem não alcança
   * recebe a CONTAGEM, e nada mais. Aqui o recorte é em TypeScript porque não há
   * banco; no servidor de verdade é a policy `st_select` que o faz, por
   * `app_pode_ler_relato`. O perímetro é o mesmo de propósito — mock que
   * responde diferente do servidor é a regra 14 ao contrário, e já custou seis
   * defeitos de uma vez.
   */
  if (seg[0] === 'statements' && seg[1] === 'person' && metodo === 'GET') {
    const pessoa = aCasa.todosKids().find((k) => k.id === seg[2]);
    if (!pessoa) return new aCasa.Recusa(404, 'Criança não encontrada.');
    const dela = aCasa.RELATOS.filter((r) => r.personId === seg[2]);
    const alcanca = (r: RelatoMock) =>
      r.autorId === aCasa.eu.id
      || ['equipe_tecnica', 'coordenador', 'lider_diurno', 'lider_noturno_geral'].includes(aCasa.eu.role)
      || !r.restrito;
    const meus = dela.filter(alcanca);
    const restritos = dela.length - meus.length;
    return {
      acolhidoId: pessoa.id,
      nome: pessoa.nome,
      relatos: meus
        .slice()
        .sort((a, b2) => b2.quando.localeCompare(a.quando))
        .map((r) => ({
          id: r.id, contexto: r.entity === 'incident' ? 'ocorrencia' : r.entity,
          entidade: r.entity, entidadeId: r.entityId,
          autor: r.autor, meu: r.autorId === aCasa.eu.id,
          testemunho: r.testemunho, codigoTestemunho: r.codigoTestemunho,
          relato: r.relato, restrito: r.restrito, quando: r.quando,
        })),
      /* NÚMERO, e só. Nem data, nem autor, nem trecho. */
      restritos,
      /*
       * AS PORTAS OPACAS (fase 136) — *"gestor abrir o que quiser"*.
       *
       * Só para o Gestor Geral, como a `app_relatos_restritos_para_abrir`: para
       * os outros cargos a lista volta vazia, porque ou eles já leem o relato
       * acima, ou não alcançam a criança. Ordem pelo ID, e não pela data — no
       * servidor é `ORDER BY s.id` pela mesma razão: ordenar por data entregaria
       * a cronologia dos relatos sem abrir nenhum, e cronologia já é narrativa.
       */
      paraAbrir: aCasa.eu.role === 'gestor_geral'
        ? dela.filter((r) => r.restrito && r.autorId !== aCasa.eu.id)
            .slice().sort((a, b2) => a.id.localeCompare(b2.id))
            .map((r, i) => ({ ordem: i + 1, id: r.id }))
        : [],
      nota: restritos
        ? (restritos === 1
            ? 'Existe 1 relato em área restrita sobre esta criança. '
            : `Existem ${restritos} relatos em área restrita sobre esta criança. `)
          + 'Abrir exige finalidade escrita, e o acesso fica registrado com o seu nome.'
        : 'Todos os relatos que existem sobre esta criança estão nesta lista.',
    };
  }

  /**
   * `POST /statements/:id/exceptional-read` — a leitura excepcional (§26.2 #29).
   *
   * A rota existia no servidor desde a 0300 e **nunca teve quem a chamasse**; o
   * servidor de mentira nem a atendia. As recusas são as de lá, e por inteiro: só
   * o Gestor Geral, finalidade de quinze caracteres, e **o registro acontece
   * antes de o conteúdo ser devolvido** — sem isso a demonstração ensinaria que
   * abrir é grátis.
   */
  if (seg[0] === 'statements' && seg[2] === 'exceptional-read' && metodo === 'POST') {
    const r = aCasa.RELATOS.find((x) => x.id === seg[1]);
    if (!r) return new aCasa.Recusa(404, 'Relato não encontrado.');
    const finalidade = String(b.finalidade ?? '').trim();
    if (finalidade.length < 15) {
      return new aCasa.Recusa(400, 'Descreva a finalidade da leitura (mínimo 15 caracteres). Ela fica '
        + 'registrada junto com o acesso.');
    }
    if (aCasa.eu.role !== 'gestor_geral') {
      return new aCasa.Recusa(403, 'Narrativa pessoal não é dado de gestão. A leitura lado a lado cabe '
        + 'à equipe técnica e à coordenação.');
    }
    /* O REGISTRO ANTES DO CONTEÚDO, como no banco (a 0300 insere o
       `audit_event` e só então faz o `RETURN QUERY`). A ação é a do vocabulário
       do kernel, palavra por palavra — `statement.read_exceptional` —, senão a
       tela da auditoria mostraria um código que o servidor nunca escreve. */
    /* `personId` é opcional no relato (há relato de fato, sem criança nomeada);
       a auditoria da demonstração é por criança, então sem criança não há onde
       pendurar a linha — e a leitura continua acontecendo. */
    if (r.personId) (aCasa.AUDITORIA[r.personId] ??= []).unshift({
      id: aCasa.uid(), acao: 'Leitura excepcional de relato, com finalidade escrita',
      codigo: 'statement.read_exceptional', quando: new Date().toISOString(),
      por: aCasa.eu.fullName, finalidade, detalhe: { restrito: r.restrito },
    });

    return { id: r.id, relato: r.relato, testemunho: r.testemunho, quando: r.quando,
      finalidadeRegistrada: finalidade,
      aviso: 'Leitura excepcional registrada em auditoria, com a finalidade informada.' };
  }

  // ---- avisos (§19): a caixa do escalonamento
  /*
   * O protótipo mostra a caixa com o que o sistema escalaria num dia comum da
   * casa: a ATA fechada com pendência, a dose sem confirmação, a ocorrência
   * crítica aguardando análise e a falha do Drive na terceira tentativa. É
   * assim que o educador descobre que "avisa a técnica na hora" tem endereço.
   */
  /* O aviso no celular (fase 189): no protótipo nenhum aviso sai, e a folha diz isso. */
  if (rota === '/avisos-no-celular/chave') return { ligado: false, chave: null, prototipo: true };
  /* A ACOLHE+AI (fase 192): no protótipo não há modelo, e ela responde pelo guia,
     como na instalação sem a chave. As sugestões funcionam de verdade, em memória. */
  /* O ROTEIRO DO ENSAIO (fase 193): o `ensaio:uso` põe em `window` as respostas
     que um modelo daria, para percorrer no navegador o laço inteiro (ler a
     tela, pedir licença, preencher, fazer a conta, montar a tabela). Quem abre
     o protótipo não tem roteiro, e continua no modo guia. */
  const roteiro = (globalThis as { __ACOLHE_ROTEIRO__?: unknown[] }).__ACOLHE_ROTEIRO__;
  if (rota === '/assistente/estado') return { ligada: Array.isArray(roteiro), nome: 'Acolhe+AI', prototipo: true };
  if (rota === '/assistente/conversa' || rota === '/assistente/conversa/aos-poucos') {
    /* O ensaio finge a máquina da Acolhe+AI fora do ar (fase 240). */
    if ((globalThis as { __ACOLHE_FORA__?: boolean }).__ACOLHE_FORA__) {
      throw new aCasa.Recusa(503, 'O computador da Acolhe+AI não está respondendo. Avise a TI.');
    }
    if (Array.isArray(roteiro) && roteiro.length) {
      const g = globalThis as { __ACOLHE_PEDIDOS__?: unknown[] };
      (g.__ACOLHE_PEDIDOS__ ??= []).push(b.mensagens);
      return { conteudo: roteiro.shift(), parada: 'end_turn', guardar: true };
    }
    throw new aCasa.Recusa(503, 'A Acolhe+AI ainda não foi ligada nesta instalação: ela responde só pelo guia.');
  }
  if (rota === '/assistente/preparado' || rota === '/assistente/licenca' || rota === '/assistente/tabela') return { ok: true };
  /* AS PALAVRAS QUE A EQUIPE ENSINA (fase 244), em memória: no protótipo ficam na
     casa em que foram ensinadas; no sistema de verdade, a aprovada vale para as oito. */
  if (rota.startsWith('/assistente/palavras')) {
    const decide = aCasa.eu.role === 'coordenador' || aCasa.eu.role === 'gestor_geral';
    const situacao = (w: Casa['PALAVRAS_ENSINADAS'][number]) => w.decisoes.at(-1)?.decisao ?? 'esperando';
    const linha = (w: Casa['PALAVRAS_ENSINADAS'][number]) => ({ id: w.id, diz: w.diz, querDizer: w.querDizer,
      criadaEm: w.criadaEm, autor: w.autor, cargo: w.cargo, situacao: situacao(w),
      motivo: w.decisoes.at(-1)?.motivo ?? null, decididaPor: w.decisoes.at(-1)?.por ?? null });
    const m = /^\/assistente\/palavras\/([^/]+)\/decisao$/.exec(rota);
    if (m && metodo === 'POST') {
      const w = aCasa.PALAVRAS_ENSINADAS.find((x) => x.id === m[1]);
      if (!w || !decide) throw new aCasa.Recusa(404, 'Esta palavra não está entre as que você decide.');
      const d = b.decisao === 'aprovar' ? 'aprovada' : b.decisao === 'recusar' ? 'recusada' : b.decisao === 'retirar' ? 'retirada' : null;
      if (!d) throw new aCasa.Recusa(400, 'Diga se aprova, recusa ou retira a palavra.');
      const motivo = String(b.motivo ?? '').trim();
      if (d !== 'aprovada' && motivo.length < 3) throw new aCasa.Recusa(400, 'Escreva o motivo, para quem ensinou saber.');
      if (d !== 'retirada' && w.decisoes.length) throw new aCasa.Recusa(409, 'Esta palavra já foi decidida.');
      if (d === 'retirada' && situacao(w) !== 'aprovada') throw new aCasa.Recusa(409, 'Só se retira palavra aprovada.');
      w.decisoes.push({ decisao: d, motivo: motivo || null, por: aCasa.eu.fullName });
      return { id: w.id, situacao: d };
    }
    if (rota === '/assistente/palavras' && metodo === 'POST') {
      const diz = String(b.diz ?? '').trim().replace(/\s+/g, ' ');
      const querDizer = String(b.querDizer ?? '').trim().replace(/\s+/g, ' ');
      if (diz.length < 2 || diz.length > 60) throw new aCasa.Recusa(400, 'Escreva a palavra ou o jeito de dizer, com até 60 letras.');
      if (querDizer.length < 2 || querDizer.length > 160) throw new aCasa.Recusa(400, 'Escreva o que ela quer dizer, com até 160 letras.');
      const nova = { id: `pal${aCasa.PALAVRAS_ENSINADAS.length + 1}`, diz, querDizer, criadaEm: new Date().toISOString(),
        autor: aCasa.eu.fullName, cargo: aCasa.eu.role, autorId: aCasa.eu.id, decisoes: [] as { decisao: string; motivo: string | null; por: string }[] };
      aCasa.PALAVRAS_ENSINADAS.unshift(nova);
      return { id: nova.id, criadaEm: nova.criadaEm, situacao: 'esperando' };
    }
    if (rota === '/assistente/palavras') {
      return {
        aprovadas: aCasa.PALAVRAS_ENSINADAS.filter((w) => situacao(w) === 'aprovada').map((w) => ({ diz: w.diz, querDizer: w.querDizer })),
        decide,
        minhas: aCasa.PALAVRAS_ENSINADAS.filter((w) => w.autorId === aCasa.eu.id).map(linha),
        paraDecidir: decide ? aCasa.PALAVRAS_ENSINADAS.map(linha) : [],
      };
    }
  }
  if (rota === '/assistente/sugestoes' && metodo === 'POST') {
    const texto = String(b.texto ?? '').trim();
    if (texto.length < 10) return new aCasa.Recusa(400, 'Escreva a sugestão com pelo menos dez letras.');
    const nova = { id: `sug${aCasa.SUGESTOES.length + 1}`, texto, tela: b.tela ? String(b.tela) : null,
      criadaEm: new Date().toISOString(), casa: 'Casa 03 (piloto)', autor: aCasa.eu.fullName, cargo: aCasa.eu.role, autorId: aCasa.eu.id };
    aCasa.SUGESTOES.unshift(nova);
    return { id: nova.id, criadaEm: nova.criadaEm };
  }
  if (rota === '/assistente/sugestoes') {
    const leTodas = ['coordenador', 'gestor_geral', 'admin_tecnico'].includes(aCasa.eu.role);
    return aCasa.SUGESTOES.filter((x) => leTodas || x.autorId === aCasa.eu.id);
  }
  if (rota === '/avisos-no-celular/estado') return { ligado: false };
  if (rota === '/avisos-no-celular/desligar') return { ligado: false, desligado: false };
  /*
   * ESPERANDO POR VOCÊ (fase 385): o que espera a decisão de quem olha, pela
   * mesma lista do servidor (`esperando-por-voce.regra.ts`). O pedido da própria
   * pessoa e o texto que ela escreveu não entram: ninguém decide o próprio pedido.
   */
  if (rota === '/reports/esperando-por-voce') {
    const tipos = O_QUE_ESPERA_CADA_CARGO[aCasa.eu.role] ?? [];
    const eu = aCasa.eu;
    const casa = aCasa.CASA.code;
    const ddmm = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
    const daAta = (ataId: string) => {
      const t = aCasa.turnoDaAta(ataId);
      return t ? `ATA ${t.turno === 'diurno' ? 'diurna' : 'noturna'} de ${ddmm(t.data)}` : 'ATA';
    };
    const itens: ItemQueEspera[] = [];
    if (tipos.includes('substituicao')) {
      /* Só o do turno de quem olha, como o servidor (`app_decide_substituicao`, fase 392). */
      for (const p of aCasa.PEDIDOS_SUB.filter((x) => x.status === 'solicitada' && x.pedidoPor !== eu.fullName
          && aCasa.decideSubstituicao(x.horario, eu.role))) {
        itens.push({ tipo: 'substituicao', id: p.id, sobre: p.atividade, quem: p.pedidoPor,
          em: p.solicitadoEm, casa });
      }
    }
    if (tipos.includes('escrever_na_ata')) {
      /* O líder só decide a ATA do turno dele, como no servidor (`app_decide_escrita_na_ata`). */
      for (const p of aCasa.PEDIDOS_DE_ESCRITA.filter((x) => x.autorizado === null && x.quemId !== eu.id
          && aCasa.decideEscritaNaAta(x.ataId, eu.role))) {
        itens.push({ tipo: 'escrever_na_ata', id: p.id, sobre: daAta(p.ataId), quem: p.quem, em: p.em, casa });
      }
    }
    if (tipos.includes('ler_a_linha_restrita') && aCasa.DECIDE_LEITURA.includes(eu.role)) {
      for (const p of aCasa.PEDIDOS_DE_LEITURA.filter((x) => x.liberado === null && !x.retiradoEm
          && x.quemId !== eu.id)) {
        itens.push({ tipo: 'ler_a_linha_restrita', id: p.id, sobre: daAta(p.ataId), quem: p.quem, em: p.em, casa });
      }
    }
    if (tipos.includes('acompanhamento')) {
      for (const f of aCasa.ACOMPANHAMENTOS.filter((x) => x.situacao === 'em_aprovacao'
          && x.redator !== eu.fullName)) {
        const envio = [...f.historico].reverse().find((h) => h.acao === 'enviado para aprovação');
        itens.push({ tipo: 'acompanhamento', id: f.id,
          sobre: `Acompanhamento ${f.tipo} de ${aCasa.kid(f.personId)?.nome ?? 'uma criança'}, ${f.periodo}`,
          quem: f.redator, em: envio?.em ?? new Date().toISOString(), casa });
      }
    }
    if (tipos.includes('relatorio')) {
      for (const r of aCasa.RELATORIOS.filter((x) => x.situacao === 'em_aprovacao' && x.autor !== eu.fullName)) {
        const de = r.personId ? ` de ${aCasa.kid(r.personId)?.nome ?? 'uma criança'}` : ' da casa';
        const periodo = r.periodo.de === r.periodo.ate ? `, ${ddmm(r.periodo.de)}`
          : `, de ${ddmm(r.periodo.de)} a ${ddmm(r.periodo.ate)}`;
        itens.push({ tipo: 'relatorio', id: r.id, sobre: `${r.tipo}${de}${periodo}`, quem: r.autor,
          em: r.em, casa: r.unidade ?? null });
      }
    }
    if (tipos.includes('comunicacao_externa')) {
      for (const c of aCasa.COMUNICACOES.filter((x) => x.status === 'em_revisao' && x.autorId !== eu.id)) {
        itens.push({ tipo: 'comunicacao_externa', id: c.id, sobre: aCasa.ORGAOS_EXTERNOS.find((o) => o.cod === c.orgao)?.label ?? 'Outro órgão',
          quem: c.responsavel, em: c.quando ?? new Date().toISOString(), casa });
      }
    }
    if (tipos.includes('rotina_da_casa_de_antes')) {
      /* Uma linha por criança, como no servidor (fase 402). */
      const abertos = aCasa.ROTINA_DE_ANTES.filter((x) => !x.decisao && aCasa.todosKids().some((k) => k.id === x.personId));
      for (const id of new Set(abertos.map((x) => x.personId))) {
        const dela = abertos.filter((x) => x.personId === id);
        itens.push({ tipo: 'rotina_da_casa_de_antes', id,
          sobre: `${aCasa.kid(id)?.nome ?? 'Uma criança'}: ${quantos(dela.length, 'item para decidir', 'itens para decidir')}`,
          quem: dela[0].trouxe, em: dela[0].chegouEm, casa });
      }
    }
    if (tipos.includes('palavra')) {
      for (const w of aCasa.PALAVRAS_ENSINADAS.filter((x) => x.decisoes.length === 0 && x.autorId !== eu.id)) {
        itens.push({ tipo: 'palavra', id: w.id, sobre: w.diz, quem: w.autor, em: w.criadaEm, casa });
      }
    }
    return itens.sort((x, y) => x.em.localeCompare(y.em));
  }
  if (rota === '/notifications/count') {
    return { naoLidas: aCasa.AVISOS.filter((a) => !a.lida).length,
             tituloSeguro: 'Há uma pendência na Rede Acolher' };
  }
  if (rota === '/notifications' && metodo === 'GET') {
    const so = q.get('unread') === 'true';
    return aCasa.AVISOS.filter((a) => !so || !a.lida);
  }
  if (seg[0] === 'notifications' && seg[2] === 'read' && metodo === 'POST') {
    const a = aCasa.AVISOS.find((x) => x.id === seg[1]);
    if (!a) return new aCasa.Recusa(404, 'Aviso não encontrado.');
    a.lida = true; return { ok: true };
  }
  if (seg[0] === 'notifications' && seg[2] === 'acknowledge' && metodo === 'POST') {
    const a = aCasa.AVISOS.find((x) => x.id === seg[1]);
    if (!a) return new aCasa.Recusa(404, 'Aviso não encontrado.');
    a.lida = true; a.ciente = true; return { ok: true };
  }
  return SEGUE;
}
