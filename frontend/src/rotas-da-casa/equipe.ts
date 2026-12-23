/*
 * O SERVIDOR DE MENTIRA DE UMA CASA: a equipe, a escala de quem trabalha, a implantação e a sincronização.
 *
 * Estas rotas moravam no `responder` do `mock-casa.ts` e vieram para cá na fase 384, só
 * mudando de lugar: cada bloco na mesma ordem, com as mesmas frases. O estado da casa é o
 * `aCasa` (`Casa`), que a fábrica monta; o que não for deste assunto devolve `SEGUE`, e o
 * `responder` pergunta ao arquivo seguinte, na ordem de sempre.
 */
import { quantos } from '../../../backend/src/kernel/common/quantos';
import { FRASE_DA_SENHA, senhaAceita } from '../../../backend/src/kernel/common/senha.regra';
import { FRASE_QUEM_ESCOLHE_O_DO_MES, mesesQueSeEscolhem, MOTIVO_DA_TROCA_MINIMO, PORQUE_MINIMO, rotuloDoMes } from '../../../backend/src/modules/alignments/funcionario-do-mes.regra';
import { ALCANCE_POR_CARGO } from '../../../backend/src/modules/identity/alcance';
import { ehProfissao, PROFISSOES } from '../../../backend/src/modules/identity/profissao.regra';
import { DOSSIE_EXIGIDO } from '../../../backend/src/modules/people/dossie-exigido';
import { avaliar, avaliarArquivo, avaliarDisco, avaliarDrive, TITULOS } from '../../../backend/src/modules/relogio/implantacao.regra';
import { QUEM_LE_O_QUE_MUDOU } from '../../../backend/src/modules/reports/o-que-mudou.regra';
import { AVISO_DO_RANKING, type ContagensDaCasa, FINALIDADE_MINIMA, FRASE_QUEM_VE_O_RANKING, GRUPOS_DO_RANKING, montarRanking, type PessoaNoRanking, pessoasEmOrdem, TIPOS_DE_REGISTRO } from '../../../backend/src/modules/reports/ranking.regra';
import { TIPOS_OFFLINE, TIPOS_OFFLINE_KINDS } from '../../../backend/src/modules/sync/tipos-offline';
import { ErroApi } from '../api';
import { senhaInicialDoPrototipo } from './comum';
import type { Casa } from '../mock-casa';
import { SEGUE } from './segue';

export function rotasEquipe(aCasa: Casa, rota: string, seg: string[], q: URLSearchParams,
                   b: any, metodo: string): unknown {
  // ---- equipe
  /**
   * `GET /staff` no formato do servidor — em PORTUGUÊS.
   *
   * O mock devolvia `fullName`, `role`, `active` e `houses`, e a tela lê
   * `nome`, `cargo`, `setor`, `casa` e `ativo`. O resultado no protótipo era a
   * equipe inteira aparecendo como DESATIVADA, sem setor e com "0 pessoas" em
   * cada função — e ninguém tinha notado, porque a tela não quebra: ela mente
   * baixinho.
   */
  /*
   * OS APARELHOS INSTITUCIONAIS (§11.7, pendência #7).
   *
   * O aparelho é uma CREDENCIAL: o código nasce no registro, aparece UMA vez,
   * e o sistema guarda só a impressão digital dele. Aqui, na demonstração, o
   * "código" é fictício e nada é conferido contra ele — o que a folha precisa
   * ensaiar é o gesto: registrar, anotar o código na hora, e revogar com
   * motivo sem apagar o histórico.
   */
  if (rota === '/devices' && metodo === 'GET') {
    if (!['coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'O cadastro de aparelhos é da coordenação.');
    }
    return aCasa.APARELHOS;
  }
  if (rota === '/devices' && metodo === 'POST') {
    if (!['coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'O registro de aparelhos é da coordenação.');
    }
    const institucional = !b.houseId;
    if (institucional && aCasa.eu.role !== 'gestor_geral') {
      return new aCasa.Recusa(403,
        'O aparelho da instituição, o que vale nas oito casas, é registrado pelo Gestor '
        + 'Geral. A coordenação registra aparelhos da própria casa, informando a casa.');
    }
    const rotulo = String(b.rotulo ?? '').trim();
    if (rotulo.length < 3) {
      return new aCasa.Recusa(400,
        'Dê um nome ao aparelho, algo que a equipe reconheça na prateleira.');
    }
    if (aCasa.APARELHOS.some((a) => a.ativo && a.rotulo === rotulo)) {
      return new aCasa.Recusa(400, 'Já existe um aparelho com este nome nesta casa.');
    }
    const id = aCasa.uid();
    aCasa.APARELHOS.unshift({
      id, rotulo, ativo: true,
      escopo: institucional ? 'instituicao' : 'casa',
      registradoEm: new Date().toISOString(),
      revogadoEm: null, motivoRevogacao: null, ultimoUso: null,
    });
    return {
      id, rotulo, escopo: institucional ? 'instituicao' : 'casa',
      // Fictício de propósito, e com o formato do de verdade: quem ensaia
      // precisa ver que é longo o bastante para não ser digitado de cabeça.
      token: `demo-${aCasa.uid()}${aCasa.uid()}`.replace(/-/g, '').slice(0, 40),
      aviso: 'Guarde este código no aparelho agora: ele é mostrado uma única vez. O sistema '
        + 'conserva apenas a impressão digital dele — se perder, registre outro aparelho e '
        + 'revogue este.',
    };
  }
  if (seg[0] === 'devices' && seg[2] === 'revoke' && metodo === 'POST') {
    if (!['coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'A revogação de aparelhos é da coordenação.');
    }
    const alvo = aCasa.APARELHOS.find((a) => a.id === seg[1]);
    if (!alvo) return new aCasa.Recusa(404, 'Aparelho não encontrado.');
    // Revogado NÃO some da lista: as doses que ele confirmou continuam
    // rastreáveis, e apagá-lo transformaria cada uma num aparelho desconhecido.
    alvo.ativo = false;
    alvo.revogadoEm = new Date().toISOString();
    alvo.motivoRevogacao = String(b.motivo ?? '').trim() || null;
    return { ok: true,
      aviso: 'Aparelho revogado. O registro permanece: as confirmações feitas por ele '
        + 'continuam rastreáveis.' };
  }

  /*
   * SINCRONIZAÇÃO (§17).
   *
   * A demonstração começa com UM conflito em aberto, e ele é o caso real que a
   * regra do §17.4 existe para tratar: a mesma dose confirmada duas vezes —
   * uma pelo tablet que estava sem sinal e subiu depois, outra pelo aparelho
   * que tinha rede. Nenhuma das duas está "errada"; o que resolve é a frase
   * que a equipe escreve, e é ela que fica ao lado das duas versões.
   */
  /*
   * A SAÚDE DA IMPLANTAÇÃO (fase 185). A regra é a MESMA do servidor
   * (`implantacao.regra.ts`); o que é de demonstração são os instantes: o
   * relógio rodou às 5h, o aviso de meia hora há poucos minutos, o backup de
   * madrugada, um e-mail que falhou anteontem, e a restauração conferida há
   * quarenta dias, para a tela mostrar o que é ATENÇÃO.
   */
  /*
   * O QUE MUDOU DESDE O MEU ÚLTIMO PLANTÃO (fase 186). Na demonstração, o
   * último plantão de todo mundo terminou ontem às 20h; o que se passou desde
   * então é fixo e fictício: uma ocorrência, a ATA da noite e dois remédios.
   * O servidor lê pelo cargo de quem pergunta; aqui, o gestor fica de fora
   * como lá.
   */
  /*
   * OS NÚMEROS DE UMA CRIANÇA (fase 221), como `NumerosDaCriancaService`: o que
   * o protótipo guarda (remédio em uso, as doses de hoje, a internação, a
   * convivência, a saída pelo portão, as conquistas e as fotos marcadas) e, para
   * os trinta dias que o protótipo não viveu, uma conta fictícia fixa por
   * criança. Internação e PIA seguem o cargo, como no servidor: `null`, e não zero.
   */
  if (seg[0] === 'reports' && seg[1] === 'acolhido' && seg[3] === 'numeros' && metodo === 'GET') {
    const k = aCasa.kid(seg[2]);
    if (!k) return new aCasa.Recusa(404, 'Acolhido não encontrado, ou fora do seu alcance.');
    const entre = (de: string, ate: string) =>
      Math.round((Date.parse(`${ate}T12:00:00Z`) - Date.parse(`${de}T12:00:00Z`)) / 86_400_000);
    const ep = (k.episodios ?? []).find((e: any) => !e.ended_at) ?? null;
    /* A criança cadastrada no protótipo não tem episódio semeado: o acolhimento
       começa no dia da ficha da chegada (fase 253), e não sete meses atrás. */
    const acolhidaDesde = ep?.started_at ?? aCasa.ACOLHIMENTOS[k.id]?.ingressoEm ?? '2026-02-28';
    const casaDesde = '2026-02-28' > acolhidaDesde ? '2026-02-28' : acolhidaDesde;
    const semente = [...String(k.id)].reduce((t, c) => t + c.charCodeAt(0), 0);
    const deHoje = aCasa.DOSES.filter((d) => d.personId === k.id);
    const emUso = aCasa.ESQUEMAS.filter((e) => e.acolhido.id === k.id && e.status === 'ativa').length;
    const base = emUso ? 28 * emUso : 0;
    const fora = emUso ? semente % 3 : 0;
    const naoDadas = emUso ? semente % 2 : 0;
    const noHorario = base - fora - naoDadas + deHoje.filter((d) => d.estado === 'administrado_no_horario').length;
    const daCasa = (x: string) => x >= aCasa.emDias(-30).slice(0, 10);
    return {
      geral: {
        acolhidaDesde, diasNoAcolhimento: entre(acolhidaDesde, aCasa.HOJE), episodio: ep?.number ?? 1,
        episodios: (k.episodios ?? []).length || 1, casaDesde, diasNaCasa: entre(casaDesde, aCasa.HOJE),
        casasNesteAcolhimento: 1,
        /* Como o servidor: quem lê o PIA recebe a data dele, e a criança cadastrada
           nesta demonstração ainda não tem PIA anexado (fase 253). */
        pia: ['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)
          ? (aCasa.ehNova(k)
              ? (() => { const vence = aCasa.DOSSIE_DOCS.filter((d) => d.personId === k.id && d.chave === 'pia' && d.validoAte)
                    .map((d) => d.validoAte!).sort().pop() ?? null;
                  return { vence, dias: vence ? entre(aCasa.HOJE, vence) : null }; })()
              : (() => { const vence = aCasa.emDias(40 + (semente % 90) - 30).slice(0, 10); return { vence, dias: entre(aCasa.HOJE, vence) }; })())
          : null,
      },
      saude: {
        remediosEmUso: emUso,
        doses30: { previstas: base + deHoje.filter((d) => !d.pendente).length, noHorario, foraDoHorario: fora,
                   naoDadas, semConfirmacao: 0, ausente: 0 },
        /* Do histórico de saúde da criança (fase 226), como o servidor conta. */
        atendimentos90: aCasa.ATENDIMENTOS.filter((x) => x.personId === k.id && x.quando >= aCasa.emDias(-90)).length,
        ultimoAtendimento: (() => {
          const x = aCasa.ATENDIMENTOS.filter((y) => y.personId === k.id && y.quando <= new Date().toISOString())
            .sort((p, q2) => q2.quando.localeCompare(p.quando))[0];
          return x ? { dia: x.quando.slice(0, 10), tipo: x.tipo } : null;
        })(),
        proximoRetorno: aCasa.ATENDIMENTOS.filter((x) => x.personId === k.id && x.retornoEm && x.retornoEm >= aCasa.HOJE)
          .map((x) => x.retornoEm!).sort()[0] ?? null,
        internacoes: ['equipe_tecnica', 'coordenador', 'gestor_geral', 'lider_diurno', 'lider_noturno_geral', 'enfermagem', 'educador'].includes(aCasa.eu.role)
          ? (() => {
              const minhas = aCasa.INTERNACOES.filter((i) => i.acolhidoId === k.id);
              return { total: minhas.length, agora: minhas.some((i) => !i.ate),
                       ultima: minhas.map((i) => i.desde.slice(0, 10)).sort().pop() ?? null };
            })()
          : null,
      },
      familia: {
        convivencias90: aCasa.CONVIVENCIAS.filter((c) => c.personId === k.id && c.saiuEm >= aCasa.emDias(-90)).length,
        comAFamiliaAgora: aCasa.CONVIVENCIAS.some((c) => c.personId === k.id && c.status !== 'encerrada' && !c.voltouEm),
        saidas30: aCasa.SAIDAS_PORTAO.filter((x) => x.personId === k.id && daCasa(x.saiuEm)).length,
      },
      vida: {
        conquistas: aCasa.MARCOS.filter((m) => m.acolhidoId === k.id).length,
        ultimaConquista: (() => {
          const m = aCasa.MARCOS.filter((x) => x.acolhidoId === k.id).sort((a, b) => b.quando.localeCompare(a.quando))[0];
          return m ? { dia: m.quando, tipo: m.tipo } : null;
        })(),
        fotosEmQueAparece: aCasa.MARCAS_FOTO.filter((m) => m.personId === k.id && !m.retirada).length,
      },
    };
  }

  /*
   * O QUE MUDOU DESDE O ÚLTIMO PLANTÃO (fase 186), LIDO DO QUE A CASA REGISTROU (fase 310).
   *
   * Até a 310 esta resposta era escrita à mão: uma ocorrência de Bruno e Kauã às
   * 21h40 que não existia na lista das Ocorrências, linhas da ATA que ninguém
   * escreveu e remédios que a Saúde não tinha. Quem abria o detalhe procurava o
   * registro e não achava. Agora ela sai das mesmas listas que as telas leem:
   * a ocorrência registrada aparece aqui, a linha escrita na ATA aparece aqui.
   * Como o servidor, sem o texto da ocorrência e sem linha restrita.
   */
  if (rota.startsWith('/reports/o-que-mudou') && metodo === 'GET') {
    if (!QUEM_LE_O_QUE_MUDOU.includes(aCasa.eu.role)) {
      throw new Error('Esta folha é de quem trabalha no plantão da casa.');
    }
    /* Desde o começo do turno anterior, fixo: o "já li" de cada pessoa é guardado por este
       instante, e um começo que andasse a cada pedido reabriria o cartão a toda hora. */
    const desde = aCasa.ANTERIOR.abre;
    const depois = (iso: string | null | undefined) => !!iso && iso >= desde;
    const SITUACAO: Record<string, string> = {
      aberta: 'aberta', em_acompanhamento: 'em acompanhamento', reaberta: 'reaberta',
      encerrada_operacional: 'encerrada pelo plantão', aguardando_revisao_tecnica: 'esperando a técnica',
      fechada: 'fechada',
    };
    const ocorrencias = aCasa.OCORRENCIAS.filter((o) => depois(o.quando ?? o.abertaEm))
      .sort((x, y) => (x.quando ?? x.abertaEm).localeCompare(y.quando ?? y.abertaEm))
      .map((o) => {
        const cat = aCasa.CATEGORIAS_OCORRENCIA.find((c) => c.cod === o.categoria)!;
        return {
          id: o.id,
          rotulo: cat.restrita ? 'Ocorrência de acesso restrito' : cat.label,
          quando: o.quando ?? o.abertaEm, situacao: SITUACAO[o.status] ?? o.status,
          restrita: !!cat.restrita,
          criancas: cat.restrita || !o.personId ? null : (aCasa.kid(o.personId)?.nome ?? null),
          por: o.abertaPor,
        };
      });
    const a = aCasa.ATAS.find((x) => x.plantaoId === 's0');
    const linhas = a ? aCasa.LINHAS_ATA.filter((l) => l.ataId === a.id && !l.restrita) : [];
    const ata = a ? {
      data: aCasa.ANTERIOR.abre.slice(0, 10), turno: aCasa.ANTERIOR.turno,
      situacao: a.status === 'fechada' ? 'fechada' : 'ainda aberta',
      fechadaPor: a.fechadaPor ?? null,
      pendencias: a.pendencias?.trim() || null, linhas: linhas.length,
      ultimas: [...linhas].sort((x, y) => y.quando.localeCompare(x.quando)).slice(0, 3)
        .map((l) => ({ quem: l.quem, quando: l.quando, texto: l.texto })),
    } : null;
    const remedios = [
      ...aCasa.ESQUEMAS.filter((e) => depois(e.assinadaEm) && e.status !== 'rascunho')
        .map((e) => ({ tipo: 'novo' as const, crianca: e.acolhido.nome, medicamento: e.medicamento,
                       dose: e.dose, quando: e.assinadaEm! })),
      ...aCasa.ESQUEMAS.filter((e) => e.status === 'suspensa' && depois(e.suspensaEm))
        .map((e) => ({ tipo: 'suspenso' as const, crianca: e.acolhido.nome, medicamento: e.medicamento,
                       dose: e.dose, quando: e.suspensaEm! })),
    ].sort((x, y) => x.crianca.localeCompare(y.crianca) || x.quando.localeCompare(y.quando));
    return { desde, base: 'plantao', limitado: false, ocorrencias, ata, remedios };
  }

  if (rota === '/implantacao/saude' && metodo === 'GET') {
    if (!(aCasa.eu.role === 'gestor_geral' || (aCasa.eu.role === 'coordenador' && aCasa.TODAS_AS_CASAS.has(aCasa.eu.id)))) {
      throw new Error('A saúde da implantação é do Gestor Geral e da Subgerência.');
    }
    const agora = Date.now();
    const antes = (horas: number) => new Date(agora - horas * 3_600_000).toISOString();
    const hora = Number(new Date().toLocaleString('en-US', { hour: 'numeric', hour12: false, timeZone: 'America/Sao_Paulo' }));
    const desdeAs = (h: number) => (hora >= h ? hora - h : hora + 24 - h) + 0.2;
    const ok = (horas: number, falhas7d = 0) => ({
      ultimo: { em: antes(horas), ok: true, detalhe: {} }, ultimoOk: antes(horas), falhas7d });
    const eventos: Record<string, ReturnType<typeof ok>> = {
      relogio: ok(desdeAs(5)),
      fim_do_plantao: ok(0.07),
      backup: ok(desdeAs(2)),
      restauracao: ok(24 * 40),
      email: ok(3, 1),
      base: ok(24 * 3),
      copia_arquivos: ok(0.05),
    };
    return {
      agora: new Date(agora).toISOString(),
      sinais: [
        { cod: 'arquivo_continuo', titulo: 'O arquivo contínuo do banco',
          ...avaliarArquivo({ ligado: true, ultimoArquivado: antes(0.01), ultimaFalha: null, falhas: 0 }, agora) },
        ...TITULOS.map(([cod, titulo]) => ({ cod, titulo, ...avaliar(cod, eventos[cod], agora) })),
        { cod: 'disco', titulo: 'O espaço em disco',
          ...avaliarDisco([{ livre: 612 * 1024 ** 3, total: 930 * 1024 ** 3 }], agora) },
        { cod: 'drive', titulo: 'A fila do Drive',
          ...avaliarDrive({ aguardando: 2, falhou: 0, maisAntigoAguardando: antes(1), ultimoEnviado: antes(0.5) }, agora) },
      ],
    };
  }

  if (rota === '/sync/status' && metodo === 'GET') {
    return {
      aplicadas: 12,
      conflitos: aCasa.CONFLITOS.filter((c) => c.aberto).length,
      ultimaSincronizacao: aCasa.emHoras(7, 10),
      /* A lista vem do arquivo compartilhado, e não escrita à mão aqui: a
       * versão anterior anunciava `check.confirm`, que o servidor não sabe
       * aplicar, e omitia `activity.acknowledge` e `health.evolution`, que
       * ele sabe. Servidor de mentira que responde melhor (ou pior) que o
       * servidor ensaia um sistema que não existe. */
      tiposSuportados: [...TIPOS_OFFLINE_KINDS],
    };
  }

  /*
   * A CHEGADA DA FILA LOCAL (§17.1).
   *
   * Responde como o servidor responde, e não como a tela gostaria: cada
   * operação recebe um destino, e `podeLimpar` traz SÓ o que foi aplicado.
   * O aparelho apaga por essa lista — se ela viesse cheia por educação, o
   * protótipo ensinaria a equipe a confiar num apagamento que o sistema real
   * não faz (§17.2).
   */
  if (rota === '/sync/push' && metodo === 'POST') {
    const ops: any[] = Array.isArray(b.operacoes) ? b.operacoes : [];
    if (!ops.length) return new aCasa.Recusa(400, 'Nada a sincronizar.');
    const resultados = ops.map((op) => {
      const tipo = TIPOS_OFFLINE.find((t) => t.kind === op.kind);
      if (!tipo) {
        return { clientOpId: op.clientOpId, status: 'rejeitada', motivo: 'tipo de operação desconhecido' };
      }
      // Fase 168: registro de outra pessoa espera por ela, como no servidor.
      if (op.autorId && op.autorId !== aCasa.eu.id) {
        return { clientOpId: op.clientOpId, status: 'aguardando_autor',
                 motivo: 'Registrado por outra pessoa neste aparelho. Entra quando ela entrar.' };
      }
      // 0930: confirmação de dose não se guarda sem sinal, em aparelho nenhum.
      if (tipo.foraDaFilaOffline) {
        return { clientOpId: op.clientOpId, status: 'rejeitada',
                 motivo: 'Sem internet não dá para confirmar remédio: a mesma dose poderia ser '
                   + 'confirmada em dois aparelhos. Confirme quando o sinal voltar.' };
      }
      /* A linha da ATA e a ocorrência guardadas sem sinal (fase 358) entram de
         verdade, pela mesma rota da tela; a recusa vira conflito, como no servidor. */
      const comoRota: Record<string, () => unknown> = {
        'ata.note': () => aCasa.responder(`/shifts/ata/${op.payload?.ataId}/notes`,
          ['shifts', 'ata', String(op.payload?.ataId), 'notes'], new URLSearchParams(),
          { texto: op.payload?.texto, restrita: op.payload?.restrita === true,
            __daFila: true, __quando: op.happenedAt, __clientOpId: op.clientOpId }, 'POST'),
        'incident.open': () => aCasa.responder('/incidents', ['incidents'], new URLSearchParams(),
          { ...(op.payload ?? {}), __daFila: true, __clientOpId: op.clientOpId }, 'POST'),
      };
      if (comoRota[op.kind]) {
        const res: any = comoRota[op.kind]();
        if (res instanceof aCasa.Recusa) {
          return { clientOpId: op.clientOpId, status: 'conflito', motivo: res.message };
        }
        return { clientOpId: op.clientOpId, status: res?.duplicada ? 'duplicada' : 'aplicada' };
      }
      return { clientOpId: op.clientOpId, status: 'aplicada' };
    });
    return {
      recebidas: ops.length,
      resultados,
      podeLimpar: resultados.filter((r) => ['aplicada', 'duplicada'].includes(r.status))
        .map((r) => r.clientOpId),
      sincronizadoEm: new Date().toISOString(),
    };
  }
  if (rota.startsWith('/sync/conflicts') && metodo === 'GET') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Os registros sem internet que esperam decisão são vistos pela equipe técnica e pela coordenação.');
    }
    return aCasa.CONFLITOS.filter((c) => c.aberto).map(({ aberto, ...resto }) => ({
      ...resto,
      aviso: 'As duas versões ficam registradas. Quem conhece o caso escolhe qual vale.',
    }));
  }
  if (seg[0] === 'sync' && seg[1] === 'conflicts' && seg[3] === 'resolve'
      && metodo === 'POST') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403,
        'Somente equipe técnica e coordenação resolvem conflitos de sincronização.');
    }
    const alvo = aCasa.CONFLITOS.find((c) => c.id === seg[2] && c.aberto);
    if (!alvo) return new aCasa.Recusa(404, 'Conflito não encontrado ou já resolvido.');
    if (!String(b.decisao ?? '').trim()) {
      return new aCasa.Recusa(400, 'Descreva a decisão e o motivo.');
    }
    // Resolver é registrar a decisão: nenhuma das duas versões é apagada.
    alvo.aberto = false;
    return { ok: true,
      aviso: 'Decisão registrada. As versões originais permanecem preservadas.' };
  }

  /*
   * O TRABALHO DA EQUIPE (fase 117) — antes do ramo `/staff`, porque
   * `/staff/work` cairia nele por prefixo.
   *
   * O mock recusa pelos MESMOS motivos e com as MESMAS frases do servidor
   * (§6.14): cargo fora da lista, finalidade curta, pessoa e setor juntos.
   * Demonstrar uma tela que aceita tudo é pior do que não demonstrar: quem
   * ensaia com ela aprende uma regra que não existe.
   */
  /* As internações de UMA criança, e os ofícios sobre ela (fase 118). */
  if (seg[0] === 'nursing' && seg[1] === 'hospitalizations' && seg[2] === 'person') {
    return aCasa.INTERNACOES.filter((i) => i.acolhidoId === seg[3]).map((i) => ({
      id: i.id, hospital: i.hospital, motivo: i.motivo,
      desde: i.desde, ate: i.ate, status: i.status, desfecho: i.desfecho,
      abriu: i.abertaPor, encerrou: i.encerradaPor,
    }));
  }
  if (seg[0] === 'incidents' && seg[1] === 'communications' && seg[2] === 'person') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) return [];
    return aCasa.COMUNICACOES.filter((c) => c.personId === seg[3]).map((c) => ({
      id: c.id, orgao: aCasa.ORGAOS_EXTERNOS.find((o) => o.cod === c.orgao)?.label ?? c.orgao,
      destinatarioFuncional: c.destinatarioFuncional, canal: c.canal,
      status: c.status, resumo: c.resumo, quando: c.quando,
      aprovadaEm: c.aprovadaEm, entregueEm: c.entregueEm,
      ocorrenciaId: c.ocorrenciaId, responsavel: c.responsavel,
    }));
  }
  /*
   * O PAINEL DAS OITO CASAS (fase 120).
   *
   * Semeado com OITO casas de verdade, e não com a Casa 03 sozinha: a tela
   * existe para comparar, e um painel de uma casa só não demonstra nada
   * (§6.19). Os números são fictícios e DESIGUAIS de propósito — um painel em
   * que todas as casas têm o mesmo número não mostra o que ele quer ver.
   *
   * E a Casa 03, que é a do protótipo, traz os números das outras telas: quem
   * conferir a tabela de lanches na Cozinha encontra o mesmo total aqui.
   */
  if (rota.startsWith('/reports/metrics')) {
    if (aCasa.eu.role !== 'gestor_geral') {
      return new aCasa.Recusa(403,
        'O painel das oito casas é do Gestor Geral, que responde pela instituição.');
    }
    /* A linha DESTA casa sai dos registros dela (fase 226); o `mock.ts` junta a
       linha de cada casa, e a soma é a do que se vê entrando em cada uma. */
    const casas = aCasa.METRICAS_DAS_CASAS.map((m) => (m.codigo === aCasa.CASA.code ? { ...m, ...aCasa.numerosDoMes() } : m));
    const soma = (f: (c: typeof casas[number]) => number) =>
      casas.reduce((t, c) => t + f(c), 0);
    const total: Record<string, number> = { casas: casas.length };
    for (const k of Object.keys(casas[0]) as (keyof typeof casas[number])[]) {
      if (typeof casas[0][k] === 'number') total[k as string] = soma((c) => Number(c[k]));
    }
    return {
      de: aCasa.emDias(-29, 0, 0).slice(0, 10), ate: aCasa.HOJE,
      casas, total,
      ressalvas: [
        `${quantos(soma((c) => c.notasSemValor), 'nota fiscal', 'notas fiscais')} sem valor lançado `
        + '(o total gasto é maior do que o número acima até elas terem valor).',
        /* Terceira versão desta frase: ela é reescrita junto do código, porque
           frase de tela que envelhece é frase que mente (fase 139). */
        'O painel conta o conceito do bimestre que a equipe escreveu, com o porquê ao lado: '
        + 'quem está acompanhando o ano e quem não está. Quem acompanha com apoio conta como '
        + 'acompanhando, e o apoio aparece na caixa dele.',
        'O conceito conta no bimestre a que se refere, mesmo lançado depois: o do 3º bimestre '
        + 'lançado em novembro conta no 3º. E conta uma vez por criança, na versão mais recente.',
        'As casas aparecem na ordem do código.',
      ],
    };
  }
  /*
   * O RANKING DAS CASAS (fase 323). Esta cópia conta os registros DESTA casa, como o
   * `app_ranking_das_casas` (reports/1727); o `mock.ts` junta a linha de cada casa e a
   * conta das notas é a do `ranking.regra.ts`, a mesma do servidor. Nenhuma criança sai.
   */
  if (rota === '/reports/ranking' || /^\/reports\/ranking\/[^/]+\/pessoas$/.test(rota)) {
    /* O que cada pessoa registrou pede a finalidade (fase 330), como o servidor. */
    if (rota !== '/reports/ranking' && String(b?.finalidade ?? '').trim().length < FINALIDADE_MINIMA) {
      return new aCasa.Recusa(400, `Escreva a finalidade desta consulta, com pelo menos ${FINALIDADE_MINIMA} letras. Ela fica registrada com o seu nome.`);
    }
    if (!(aCasa.eu.role === 'gestor_geral' || (aCasa.eu.role === 'coordenador' && aCasa.TODAS_AS_CASAS.has(aCasa.eu.id)))) {
      return new aCasa.Recusa(403, FRASE_QUEM_VE_O_RANKING);
    }
    aCasa.semearVisitas();
    /* O período vem na consulta (as casas) ou no corpo (as pessoas, POST desde a 330). */
    const ateQ = (b?.ate as string | undefined) || q.get('ate') || aCasa.HOJE;
    const ateR = ateQ > aCasa.HOJE ? aCasa.HOJE : ateQ;
    const deR = (b?.de as string | undefined) || q.get('de') || aCasa.emDias(-29, 0, 0).slice(0, 10);
    if (deR > ateR) return new aCasa.Recusa(400, 'A data inicial vem depois da final. Confira o período.');
    const noPeriodo = (iso: string | null | undefined) => !!iso && iso.slice(0, 10) >= deR && iso.slice(0, 10) <= ateR;
    /* O horário da dose e da chamada é o instante, em ISO: o que já passou é o de antes de agora. */
    const agoraIso = new Date().toISOString();
    /* Os registros de cada pessoa, pelo nome que o protótipo guarda. */
    const registros: { quem: string; tipo: string }[] = [
      ...aCasa.LINHAS_ATA.filter((l) => noPeriodo(l.escritaEm)).map((l) => ({ quem: l.quem, tipo: 'ata' })),
      ...aCasa.DOSES.filter((d) => d.confirmadaPor && noPeriodo(d.administradaEm)).map((d) => ({ quem: d.confirmadaPor as string, tipo: 'dose' })),
      ...aCasa.CHAMADAS.filter((k) => k.status === 'confirmada' && k.confirmadaPor && noPeriodo(k.confirmadaEm ?? aCasa.HOJE))
        .map((k) => ({ quem: k.confirmadaPor as string, tipo: 'chamada' })),
      ...Object.values(aCasa.FREQUENCIA_EDU).flat().filter((m) => m.por && noPeriodo(m.em)).map((m) => ({ quem: m.por as string, tipo: 'frequencia' })),
      ...aCasa.ATENDIMENTOS_TECNICOS.filter((a) => noPeriodo(a.registradoEm)).map((a) => ({ quem: a.por, tipo: 'atendimento' })),
      ...aCasa.VISITAS.filter((v) => noPeriodo(v.entrou)).map((v) => ({ quem: v.por, tipo: 'visita' })),
      /* O trabalho do plantão, e não a ocorrência (fase 330, como o reports/1741). */
      ...aCasa.PLANTOES.flatMap((p) => p.passagens).filter((x) => noPeriodo(x.assinadaEm)).map((x) => ({ quem: x.quem, tipo: 'passagem' })),
      /* A chamada em que a pessoa marcou, uma vez (o reports/1748). */
      ...aCasa.CHAMADAS.flatMap((k) => [...new Set(Object.values(k.resultados).filter((r) => r.por && noPeriodo(r.em))
        .map((r) => r.por as string))]).map((quem) => ({ quem, tipo: 'marcacao' })),
      ...aCasa.ATIVIDADES_CONCLUIDAS.filter((x) => noPeriodo(x.em)).map((x) => ({ quem: x.quem, tipo: 'atividade' })),
    ];
    const equipe = aCasa.EQUIPE_CASA.filter((m) => m.cargo !== 'gestor_geral');
    if (rota !== '/reports/ranking') {
      const pessoas: PessoaNoRanking[] = equipe.map((m) => {
        const porTipo = Object.fromEntries(TIPOS_DE_REGISTRO.map((t) => [t.chave,
          registros.filter((x) => x.quem === m.nome && x.tipo === t.chave).length]));
        return { id: m.id, nome: m.nome, cargo: m.cargo, porTipo,
          total: Object.values(porTipo).reduce((t, n) => t + n, 0) };
      });
      return { de: deR, ate: ateR, houseId: aCasa.CASA.id, aviso: AVISO_DO_RANKING, tipos: TIPOS_DE_REGISTRO,
        pessoas: pessoasEmOrdem(pessoas) };
    }
    const kids = aCasa.todosKids();
    const docs = (k: { id: string }, chave: string) => aCasa.DOSSIE_DOCS.filter((d) => d.personId === k.id && d.chave === chave);
    const emDia = (k: { id: string }, chave: string) => docs(k, chave).some((d) => !d.validoAte || d.validoAte >= aCasa.HOJE);
    const tresMeses = (() => { const d = new Date(`${aCasa.HOJE}T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() - 3); return d.toISOString().slice(0, 10); })();
    const obrigatorios = DOSSIE_EXIGIDO.filter((i) => i.obrigatorio).map((i) => i.chave);
    const doLivro = aCasa.ARQUIVO_ATAS.filter((d) => d.data >= deR && d.data <= ateR && d.data < aCasa.HOJE)
      .flatMap((d) => [d.diurno, d.noturno]).filter(Boolean);
    const dosesDaEquipe = aCasa.DOSES.filter((d) => d.horario <= agoraIso && ['administrado_no_horario', 'administrado_com_atraso',
      'nao_administrado', 'aguardando_confirmacao'].includes(d.estado));
    const chamadasAteAgora = aCasa.CHAMADAS.filter((k) => k.horario <= agoraIso);
    let esperada = 0, marcada = 0;
    for (const v of Object.values(aCasa.VINCULOS_EDU).flat()) {
      const marcas = new Set((aCasa.FREQUENCIA_EDU[v.id] ?? []).map((m) => m.dia));
      for (let d = new Date(`${deR}T12:00:00Z`); d.toISOString().slice(0, 10) <= ateR; d.setUTCDate(d.getUTCDate() + 1)) {
        const diaIso = d.toISOString().slice(0, 10);
        if (diaIso < v.inicio || (v.encerradoEm && diaIso >= v.encerradoEm.slice(0, 10))) continue;
        if (!v.dias.includes(aCasa.diaIsoDaSemana(diaIso))) continue;
        esperada += 1; if (marcas.has(diaIso)) marcada += 1;
      }
    }
    const compras = aCasa.COMPRAS_MED.filter((c) => !c.retirada && c.em >= deR && c.em <= ateR);
    const linha: ContagensDaCasa = {
      houseId: aCasa.CASA.id, codigo: aCasa.CASA.code, nome: aCasa.CASA.name,
      acolhidos: kids.length, equipe: equipe.length,
      piaEmDia: kids.filter((k) => emDia(k, 'pia')).length,
      reavaliacaoEmDia: kids.filter((k) => docs(k, 'relatorio_reavaliacao').some((d) => (d.emitidoEm ?? d.anexadoEm.slice(0, 10)) > tresMeses)
        || (k.episodios ?? []).some((e) => !e.ended_at && e.started_at.slice(0, 10) > tresMeses)).length,
      comReceita: kids.filter((k) => docs(k, 'receita').length > 0).length,
      receitaEmDia: kids.filter((k) => emDia(k, 'receita')).length,
      vacinaEmDia: kids.filter((k) => emDia(k, 'caderneta_vacinacao')).length,
      dossieCompleto: kids.filter((k) => obrigatorios.every((ch) => docs(k, ch).length > 0)).length,
      atas: doLivro.length, atasSemPendencia: doLivro.filter((c: any) => c.status === 'fechada').length,
      doses: dosesDaEquipe.length, dosesNoHorario: dosesDaEquipe.filter((d) => d.estado === 'administrado_no_horario').length,
      chamadas: chamadasAteAgora.length, chamadasConfirmadas: chamadasAteAgora.filter((k) => k.status === 'confirmada').length,
      frequenciaEsperada: esperada, frequenciaMarcada: marcada,
      atendimentos: aCasa.ATENDIMENTOS_TECNICOS.filter((a) => a.dia >= deR && a.dia <= ateR).length,
      visitas: aCasa.VISITAS.filter((v) => noPeriodo(v.entrou)).length,
      registros: registros.filter((x) => equipe.some((m) => m.nome === x.quem)).length,
      pessoasQueRegistraram: equipe.filter((m) => registros.some((x) => x.quem === m.nome)).length,
      notasCentavos: compras.reduce((t, c) => t + (c.totalCentavos ?? 0), 0),
      notasSemValor: compras.filter((c) => c.totalCentavos == null).length,
    };
    return { de: deR, ate: ateR, aviso: AVISO_DO_RANKING, grupos: GRUPOS_DO_RANKING, casas: montarRanking([linha]) };
  }
  if (rota === '/staff/work/options') {
    return {
      setores: aCasa.TIPOS_SETOR.map((t) => ({ cod: t.code, label: t.label, descricao: t.descricao })),
      janelaMaximaDias: 92,
      /* Só o Gestor Geral tem a aba de contagens (fase 119). Quem decide é o
         servidor: uma aba que responde 403 ensina que o sistema é caprichoso. */
      temMetricas: aCasa.eu.role === 'gestor_geral',
      aviso: 'Aqui está o que foi feito, em ordem, com data e hora, sem somar por pessoa.',
      sobreAFinalidade: 'Escreva por que está abrindo. A frase fica no registro desta consulta, '
        + 'com o seu nome.',
    };
  }
  /*
   * AS CONTAGENS (fase 119). Antes de `/staff/work`, que casaria por prefixo.
   *
   * Recusa pelos MESMOS motivos e com as MESMAS frases do servidor, e devolve
   * os quatro recortes ORDENADOS POR NOME — a ordem é parte da regra, não do
   * capricho da tela (§6.14).
   */
  if (rota === '/staff/work/metrics' && metodo === 'POST') {
    if (aCasa.eu.role !== 'gestor_geral') {
      return new aCasa.Recusa(403,
        'A visão de contagens é do Gestor Geral, que responde pelas oito casas.');
    }
    if (String(b.finalidade ?? '').trim().length < 10) {
      return new aCasa.Recusa(400,
        'Escreva a finalidade desta consulta. Ela fica registrada com o seu nome.');
    }
    const cargoDe = (id: string) => aCasa.EQUIPE_CASA.find((x) => x.id === id)?.cargo ?? '—';
    const rotuloDoCargo = (c: string) => aCasa.TIPOS_SETOR.find((t) => t.code === c)?.label ?? c;
    const somar = <T,>(chave: (l: Casa['TRABALHO_DA_EQUIPE'][number]) => T) => {
      const mapa = new Map<T, number>();
      for (const l of aCasa.TRABALHO_DA_EQUIPE) mapa.set(chave(l), (mapa.get(chave(l)) ?? 0) + 1);
      return [...mapa.entries()];
    };
    /* Em PORTUGUÊS, como o servidor (fase 119): a colação do banco punha
       "Cátia" depois de "Cida", e quem ordena para a tela é o serviço. Um mock
       com outra ordem ensaiaria uma tela que não existe (§6.14). */
    const porNome = <T extends { rotulo: string }>(xs: T[]) =>
      xs.slice().sort((x, y) => x.rotulo.localeCompare(y.rotulo, 'pt-BR'));
    return {
      de: aCasa.emDias(-29, 0, 0).slice(0, 10), ate: aCasa.HOJE,
      porCasa: [{ casa: aCasa.CASA.code, quantos: aCasa.TRABALHO_DA_EQUIPE.length }],
      porSetor: porNome(somar((l) => rotuloDoCargo(cargoDe(l.userId)))
        .map(([rotulo, quantos]) => ({ rotulo, quantos })))
        .map((x) => ({ setor: x.rotulo, quantos: x.quantos })),
      porPessoa: porNome(somar((l) => l.userId)
        .map(([id, quantos]) => ({
          rotulo: aCasa.EQUIPE_CASA.find((x) => x.id === id)?.nome ?? '—',
          cargo: rotuloDoCargo(cargoDe(id)), quantos,
        })))
        .map((x) => ({ quem: x.rotulo, cargo: x.cargo, quantos: x.quantos })),
      porAcao: porNome(somar((l) => l.acao)
        .map(([rotulo, quantos]) => ({ rotulo, quantos })))
        .map((x) => ({ acao: x.rotulo, codigo: '', quantos: x.quantos })),
      aviso: 'Estes números contam REGISTROS, não trabalho. Quem passou a noite com uma '
        + 'criança no colo registrou menos, e fez mais. A lista sai por nome, nunca por '
        + 'total: ordenar por número é uma classificação, e ela precisa ser decisão de '
        + 'quem lê, não desenho da tela.',
      sobreCriancas: 'Nenhuma contagem aqui é por criança acolhida. O que se conta são atos '
        + 'de trabalho — chamadas abertas, doses confirmadas, linhas de ATA.',
    };
  }
  if (rota === '/staff/work' && metodo === 'POST') {
    if (!['equipe_tecnica', 'lider_diurno', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403,
        'O trabalho da equipe é lido pela equipe técnica, pelo Líder Diurno, pela coordenação e '
        + 'pelo Gestor Geral, nas casas que alcançam.');
    }
    const pessoaId = b.pessoaId || null;
    const setor = b.setor || null;
    if (!pessoaId === !setor) {
      return new aCasa.Recusa(400,
        'Escolha uma pessoa da equipe OU um setor. A busca é por um dos dois, nunca pelos dois.');
    }
    if (String(b.finalidade ?? '').trim().length < 10) {
      return new aCasa.Recusa(400,
        'Escreva a finalidade desta consulta: por exemplo, "apuração do episódio de 12/09" ou '
        + '"preparação da avaliação semestral". Ela fica registrada com o seu nome.');
    }
    const linhas = aCasa.TRABALHO_DA_EQUIPE.filter((l) =>
      (pessoaId ? l.userId === pessoaId : true)
      && (setor ? aCasa.EQUIPE_CASA.find((m) => m.id === l.userId)?.cargo === setor : true));
    return {
      de: aCasa.emDias(-13, 0, 0).slice(0, 10), ate: aCasa.HOJE,
      cortado: false,
      linhas: linhas.map((l) => {
        const m = aCasa.EQUIPE_CASA.find((x) => x.id === l.userId)!;
        return {
          id: l.id, quando: l.quando, acao: l.acao, codigo: l.codigo,
          quem: m.nome, cargo: aCasa.TIPOS_SETOR.find((t) => t.code === m.cargo)?.label ?? m.cargo,
          casa: aCasa.CASA.code, entidade: l.entidade, entidadeId: null,
          finalidadeDeclarada: l.finalidadeDeclarada ?? null,
        };
      }),
      aviso: linhas.length
        ? 'O que aparece aqui é o que foi feito, em ordem. Nada está somado: a pergunta é '
          + '"o que foi feito", e não "quem fez mais".'
        : 'Nenhum registro no período, nas casas que você alcança. Isso não quer dizer que '
          + 'ninguém trabalhou — quer dizer que nada deste período chega até aqui.',
    };
  }
  /* ---------- Os encontros de alinhamento (fase 322): a mesma regra do banco (1721). ---------- */
  /* ---------- O funcionário do mês (fase 324): a mesma regra do banco (1728). ---------- */
  if (seg[0] === 'alignments' && seg[1] === 'funcionario-do-mes') {
    const quem = (id: string) => aCasa.EQUIPE_CASA.find((m) => m.id === id)
      ?? Object.values(aCasa.USUARIOS).map((u) => ({ id: u.id, nome: u.fullName, cargo: u.role })).find((u) => u.id === id);
    const geral = aCasa.TODAS_AS_CASAS.has(aCasa.eu.id);
    const daCasa = (houseId: unknown) => !!houseId;
    const escolhe = (casa: boolean) => aCasa.eu.role === 'coordenador' && (casa ? !geral : geral);
    const podeSer = (casa: boolean, id: string) => {
      const p = quem(id);
      if (!p || id === aCasa.eu.id || aCasa.DESATIVADOS.has(id) || p.cargo === 'gestor_geral') return false;
      return casa ? aCasa.EQUIPE_CASA.some((m) => m.id === id) : true;
    };
    const vale = (e: Casa['DO_MES'][number]) => !aCasa.DO_MES.some((x) => x.substitui === e.id);
    const meses = mesesQueSeEscolhem(aCasa.HOJE);
    /* Quem vê o histórico e o motivo da troca (fase 330), como o servidor: quem escolhe e a
       gestão veem tudo; a pessoa, o que é dela; quem foi trocada, o motivo; o resto, o mês de agora. */
    const veTudo = (e: Casa['DO_MES'][number]) => aCasa.eu.role === 'gestor_geral' || geral || (e.casa && escolhe(true));
    const trocada = (e: Casa['DO_MES'][number]) => aCasa.DO_MES.find((x) => x.id === e.substitui)?.pessoaId;
    const visivel = (e: Casa['DO_MES'][number]) => veTudo(e) || e.pessoaId === aCasa.eu.id
      || trocada(e) === aCasa.eu.id || (vale(e) && e.mes === meses[0]);
    const emPortugues = (e: Casa['DO_MES'][number]) => {
      const p = quem(e.pessoaId);
      return { id: e.id, mes: e.mes, mesRotulo: rotuloDoMes(e.mes), pessoaId: e.pessoaId, pessoa: p?.nome ?? '',
        cargo: p?.cargo ?? '', profissao: p ? aCasa.profissaoDe(p.id, p.cargo) : null, porque: e.porque,
        por: quem(e.porId)?.nome ?? '', em: e.em, casa: e.casa ? aCasa.cfg.casa.code : null, vale: vale(e),
        motivoDaTroca: veTudo(e) || e.pessoaId === aCasa.eu.id || trocada(e) === aCasa.eu.id ? e.motivoDaTroca : null };
    };
    if (seg[2] === 'candidatos' && metodo === 'GET') {
      const casa = daCasa(q.get('houseId'));
      if (!escolhe(casa)) return new aCasa.Recusa(403, FRASE_QUEM_ESCOLHE_O_DO_MES);
      const transversais = Object.values(aCasa.USUARIOS).map((u) => ({ id: u.id, nome: u.fullName, cargo: u.role }))
        .filter((u) => !aCasa.EQUIPE_CASA.some((m) => m.id === u.id));
      return { pessoas: [...aCasa.EQUIPE_CASA, ...(casa ? [] : transversais)].filter((p) => podeSer(casa, p.id))
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
        .map((p) => ({ id: p.id, nome: p.nome, cargo: p.cargo, profissao: aCasa.profissaoDe(p.id, p.cargo) })) };
    }
    if (seg.length === 2 && metodo === 'GET') {
      return {
        houseId: q.get('houseId') || null,
        mesesQueSeEscolhem: meses.map((m) => ({ mes: m, rotulo: rotuloDoMes(m) })),
        daCasa: aCasa.DO_MES.filter((e) => e.casa && visivel(e)).sort((a, b) => b.mes.localeCompare(a.mes) || b.em.localeCompare(a.em)).map(emPortugues),
        daFundacao: aCasa.DO_MES.filter((e) => !e.casa && visivel(e)).sort((a, b) => b.mes.localeCompare(a.mes) || b.em.localeCompare(a.em)).map(emPortugues),
        podeEscolherDaCasa: !!q.get('houseId') && escolhe(true), podeEscolherDaFundacao: escolhe(false),
      };
    }
    if (seg.length === 2 && metodo === 'POST') {
      const casa = daCasa(b.houseId);
      if (!escolhe(casa)) return new aCasa.Recusa(403, FRASE_QUEM_ESCOLHE_O_DO_MES);
      const mes = String(b.mes ?? '');
      if (!meses.includes(mes)) return new aCasa.Recusa(400, 'Escolha o mês: o de agora ou o anterior.');
      if (!podeSer(casa, String(b.pessoaId ?? ''))) {
        return new aCasa.Recusa(400, casa ? 'Escolha alguém que trabalha nesta casa. Você não escolhe a si mesma.'
          : 'Escolha alguém da Fundação. Você não escolhe a si mesma.');
      }
      const porque = String(b.porque ?? '').trim();
      if (porque.length < PORQUE_MINIMO) return new aCasa.Recusa(400, `Escreva o porquê da escolha, com pelo menos ${PORQUE_MINIMO} letras.`);
      const atual = aCasa.DO_MES.find((e) => e.casa === casa && e.mes === mes && vale(e));
      const motivo = String(b.motivoDaTroca ?? '').trim();
      if (atual && motivo.length < MOTIVO_DA_TROCA_MINIMO) {
        return new aCasa.Recusa(409, `Este mês já tem a escolha. Para trocar, escreva o motivo da troca, com pelo menos ${MOTIVO_DA_TROCA_MINIMO} letras.`);
      }
      const id = aCasa.uid();
      aCasa.DO_MES.push({ id, casa, mes, pessoaId: String(b.pessoaId), porque, porId: aCasa.eu.id, em: new Date().toISOString(),
        substitui: atual?.id ?? null, motivoDaTroca: atual ? motivo : null });
      /* O aviso a quem foi trocada é do servidor: o sino do protótipo não é por pessoa. */
      return { ok: true, id, aviso: 'Escolha registrada. A pessoa é avisada, e o porquê fica na tela dos Encontros.' };
    }
  }
  if (seg[0] === 'alignments' && seg[1] === 'encontros') {
    const pessoaPor = (id: string) => aCasa.EQUIPE_CASA.find((m) => m.id === id)
      ?? Object.values(aCasa.USUARIOS).map((u) => ({ id: u.id, nome: u.fullName, cargo: u.role })).find((u) => u.id === id);
    const ehGeral = (id: string) => aCasa.TODAS_AS_CASAS.has(id);
    const transversais = Object.values(aCasa.USUARIOS)
      .filter((u) => ['enfermagem', 'lider_noturno_geral'].includes(u.role))
      .map((u) => ({ id: u.id, nome: u.fullName, cargo: u.role }));
    const alinhaCom = (alvo: string) => {
      if (aCasa.eu.role !== 'coordenador' || alvo === aCasa.eu.id || aCasa.DESATIVADOS.has(alvo)) return false;
      const p = pessoaPor(alvo);
      if (!p) return false;
      if (ehGeral(aCasa.eu.id)) return p.cargo !== 'gestor_geral' && !ehGeral(alvo);
      return p.cargo !== 'coordenador' && !ehGeral(alvo) && aCasa.EQUIPE_CASA.some((m) => m.id === alvo);
    };
    const le = (e: Casa['ENCONTROS'][number]) => e.pessoaId === aCasa.eu.id || e.porId === aCasa.eu.id
      || (aCasa.eu.role === 'coordenador' && (ehGeral(aCasa.eu.id) || (e.casa !== null && pessoaPor(e.pessoaId)?.cargo !== 'coordenador')));
    const emPortugues = (e: Casa['ENCONTROS'][number]) => ({
      ...e, pessoa: pessoaPor(e.pessoaId)?.nome ?? '', por: pessoaPor(e.porId)?.nome ?? '',
      periodicidadeRotulo: ({ mensal: 'Mensal', trimestral: 'Trimestral', semestral: 'Semestral', anual: 'Anual' } as Record<string, string>)[e.periodicidade],
    });
    if (seg[2] === 'vocabulario') {
      return { periodicidades: [
        { code: 'mensal', label: 'Mensal' }, { code: 'trimestral', label: 'Trimestral' },
        { code: 'semestral', label: 'Semestral' }, { code: 'anual', label: 'Anual' }],
        aviso: 'O encontro fica escrito com os pontos positivos, o que podemos melhorar e os combinados.' };
    }
    if (seg[2] === 'comigo') {
      const meus = aCasa.ENCONTROS.filter((e) => e.pessoaId === aCasa.eu.id).map(emPortugues);
      return { encontros: meus, semCiencia: meus.filter((e) => !e.ciencia).length };
    }
    if (seg[2] === 'equipe') {
      if (aCasa.eu.role !== 'coordenador') return { pessoas: [], podeRegistrar: false };
      const todos = [...aCasa.EQUIPE_CASA, ...(ehGeral(aCasa.eu.id) ? transversais : [])].filter((p) => alinhaCom(p.id));
      return { podeRegistrar: true, pessoas: todos
        .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
        .map((p) => {
          const dela = aCasa.ENCONTROS.filter((e) => e.pessoaId === p.id).sort((a, b) => b.dia.localeCompare(a.dia));
          return { id: p.id, nome: p.nome, cargo: p.cargo, profissao: aCasa.profissaoDe(p.id, p.cargo), casa: aCasa.EQUIPE_CASA.some((m) => m.id === p.id) ? aCasa.cfg.casa.code : null,
                   ultimo: dela[0]?.dia ?? null, proximo: dela[0]?.proximo ?? null };
        }) };
    }
    if (seg[2] === 'pessoa' && metodo === 'GET') {
      const lidos = aCasa.ENCONTROS.filter((e) => e.pessoaId === seg[3] && le(e)).map(emPortugues);
      const pode = alinhaCom(seg[3]);
      if (!pode && !lidos.length && seg[3] !== aCasa.eu.id) return new aCasa.Recusa(404, 'Pessoa não encontrada.');
      return { pessoa: pessoaPor(seg[3])?.nome ?? null, podeRegistrar: pode, encontros: lidos };
    }
    if (seg.length === 2 && metodo === 'POST') {
      if (aCasa.eu.role !== 'coordenador') {
        return new aCasa.Recusa(403, 'O encontro de alinhamento é registrado pela coordenação da casa ou pela Subgerência.');
      }
      if (!alinhaCom(String(b.pessoaId ?? ''))) {
        return new aCasa.Recusa(403, 'Você registra o encontro com quem trabalha na sua casa; a Subgerência, com todos abaixo dela.');
      }
      if (!['mensal', 'trimestral', 'semestral', 'anual'].includes(String(b.periodicidade))) {
        return new aCasa.Recusa(400, 'Escolha se o encontro é mensal, trimestral, semestral ou anual.');
      }
      const dia = String(b.dia || aCasa.HOJE);
      if (dia > aCasa.HOJE) return new aCasa.Recusa(400, 'O dia do encontro não pode ser depois de hoje.');
      if (String(b.positivos ?? '').trim().length < 10) {
        return new aCasa.Recusa(400, 'Escreva os pontos positivos, com pelo menos 10 letras.');
      }
      if (b.proximo && String(b.proximo) <= dia) return new aCasa.Recusa(400, 'O próximo encontro precisa ser depois deste.');
      const id = aCasa.uid();
      aCasa.ENCONTROS.unshift({
        id, pessoaId: String(b.pessoaId), porId: aCasa.eu.id,
        casa: aCasa.EQUIPE_CASA.some((m) => m.id === b.pessoaId) ? aCasa.cfg.casa.code : null,
        periodicidade: String(b.periodicidade), dia, positivos: String(b.positivos).trim(),
        melhorar: String(b.melhorar ?? '').trim() || null, combinados: String(b.combinados ?? '').trim() || null,
        proximo: b.proximo ? String(b.proximo) : null, em: new Date().toISOString(), ciencia: null, adendos: [],
      });
      return { ok: true, id, aviso: 'Encontro registrado. A pessoa recebe o aviso para ler e dar ciência.' };
    }
    const e = aCasa.ENCONTROS.find((x) => x.id === seg[2]);
    if (seg[3] === 'ciencia' && metodo === 'POST') {
      if (!e || e.pessoaId !== aCasa.eu.id) return new aCasa.Recusa(404, 'Encontro não encontrado.');
      if (e.ciencia) return new aCasa.Recusa(409, 'A sua ciência já está registrada neste encontro.');
      const comentario = String(b.comentario ?? '').trim() || null;
      e.ciencia = { em: new Date().toISOString(), comentario };
      return { ok: true, aviso: comentario ? 'Ciência e comentário registrados.' : 'Ciência registrada.' };
    }
    if (seg[3] === 'adendo' && metodo === 'POST') {
      /* Quem registrou e a própria pessoa (fase 330, como o alignments/1742). */
      if (!e || (e.porId !== aCasa.eu.id && e.pessoaId !== aCasa.eu.id)) return new aCasa.Recusa(404, 'Encontro não encontrado.');
      const texto = String(b.texto ?? '').trim();
      if (texto.length < 10) return new aCasa.Recusa(400, 'Escreva o adendo, com pelo menos 10 letras.');
      e.adendos.push({ id: aCasa.uid(), texto, por: aCasa.eu.fullName, em: new Date().toISOString() });
      return { ok: true, aviso: e.pessoaId === aCasa.eu.id
        ? 'Resposta registrada, com o seu nome. Quem registrou o encontro é avisado.'
        : 'Adendo registrado. O que estava escrito continua como estava.' };
    }
    return new aCasa.Recusa(404, 'Encontro não encontrado.');
  }
  /* O líder da portaria (fase 353), como o servidor (identity/1759). */
  if (seg[0] === 'staff' && seg[1] === 'porteiros') {
    const souLider = aCasa.eu.role === 'portaria' && aCasa.LIDER_DA_PORTARIA.has(aCasa.eu.id) && !aCasa.DESATIVADOS.has(aCasa.eu.id);
    const rotuloDe = (c: { code: string; name: string }) => `${c.code} · ${c.name}`;
    const porteiros = () => [
      ...aCasa.EQUIPE_CASA.filter((m) => m.cargo === 'portaria').map((m) => ({ id: m.id, nome: m.nome,
        email: Object.keys(aCasa.USUARIOS).find((e) => aCasa.USUARIOS[e].id === m.id) ?? `${m.id}@paodospobres.dev`,
        casaId: aCasa.CASA.id, casa: rotuloDe(aCasa.CASA) })),
      ...aCasa.PORTEIROS_NOVOS,
    ].map((p) => ({ ...p, ativo: !aCasa.DESATIVADOS.has(p.id), lider: aCasa.LIDER_DA_PORTARIA.has(p.id),
      senhaInicialPendente: aCasa.PORTEIROS_NOVOS.some((n) => n.id === p.id), proprio: p.id === aCasa.eu.id }));
    if (seg.length === 2 && metodo === 'GET') {
      if (!souLider && !aCasa.alcancoTodasAsCasas(aCasa.eu)) {
        return new aCasa.Recusa(403, 'A lista dos porteiros é do líder da portaria, do Gestor Geral e da Subgerência.');
      }
      return { souLider, marcaLider: aCasa.alcancoTodasAsCasas(aCasa.eu),
        casas: aCasa.CASAS.map((c) => ({ id: c.id, rotulo: rotuloDe(c) })), porteiros: porteiros() };
    }
    if (!souLider) return new aCasa.Recusa(403, 'Cadastrar e desativar porteiro é do líder da portaria.');
    if (seg.length === 2 && metodo === 'POST') {
      const nome = String(b.nome ?? '').trim(), email = String(b.email ?? '').trim().toLowerCase();
      const casa = aCasa.CASAS.find((c) => c.id === b.casaId);
      if (!casa) return new aCasa.Recusa(400, 'Escolha a casa do porteiro.');
      if (nome.length < 3) return new aCasa.Recusa(400, 'Informe o nome completo.');
      if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(email)) return new aCasa.Recusa(400, 'E-mail institucional inválido.');
      if (aCasa.USUARIOS[email] || aCasa.PORTEIROS_NOVOS.some((p) => p.email === email)) return new aCasa.Recusa(409, 'Já existe uma conta com este e-mail.');
      const id = aCasa.uid();
      aCasa.PORTEIROS_NOVOS.push({ id, nome, email, casaId: casa.id, casa: rotuloDe(casa) });
      return { ok: true, id, senhaInicial: senhaInicialDoPrototipo(),
        aviso: `${nome} pode entrar na portaria. Entregue esta senha à pessoa; ela é mostrada uma única vez, e a pessoa troca no primeiro acesso.` };
    }
    if (seg.length === 4 && seg[3] === 'ativo' && metodo === 'POST') {
      const alvo = porteiros().find((p) => p.id === seg[2]);
      if (seg[2] === aCasa.eu.id) return new aCasa.Recusa(400, 'Você não pode desativar a própria conta.');
      if (!alvo) return new aCasa.Recusa(404, 'Usuário não encontrado.');
      if (alvo.lider) return new aCasa.Recusa(403, 'A conta do líder da portaria é cuidada pelo Gestor Geral ou pela Subgerência.');
      if (b.ativo === true) { aCasa.DESATIVADOS.delete(alvo.id); return { ok: true, ativo: true, aviso: 'Reativado. Ele volta a entrar na portaria.' }; }
      if (String(b.motivo ?? '').trim().length < 5) return new aCasa.Recusa(400, 'Informe o motivo da desativação. Ele fica registrado.');
      aCasa.DESATIVADOS.add(alvo.id);
      return { ok: true, ativo: false, aviso: 'Desativado, e as sessões abertas foram encerradas. Tudo o que ele registrou continua com o nome dele.' };
    }
  }
  if (seg[0] === 'staff' && seg[2] === 'lider-da-portaria' && metodo === 'POST') {
    if (!aCasa.alcancoTodasAsCasas(aCasa.eu)) return new aCasa.Recusa(403, 'O líder da portaria é escolhido pelo Gestor Geral ou pela Subgerência.');
    const alvo = aCasa.EQUIPE_CASA.find((m) => m.id === seg[1]) ?? aCasa.PORTEIROS_NOVOS.map((p) => ({ id: p.id, nome: p.nome, cargo: 'portaria' }))
      .find((p) => p.id === seg[1]);
    if (!alvo) return new aCasa.Recusa(404, 'Usuário não encontrado.');
    if (alvo.cargo !== 'portaria') return new aCasa.Recusa(400, 'O líder da portaria é uma conta da portaria.');
    const lider = b.lider !== false;
    if (lider) aCasa.LIDER_DA_PORTARIA.add(alvo.id); else aCasa.LIDER_DA_PORTARIA.delete(alvo.id);
    return { ok: true, lider, aviso: lider
      ? `${alvo.nome} passa a ser o líder da portaria: cadastra, desativa e reativa os porteiros das oito casas.`
      : `${alvo.nome} deixa de ser o líder da portaria.` };
  }
  if (rota === '/staff' && metodo === 'POST') {
    if (b.todasAsCasas && aCasa.eu.role !== 'gestor_geral') {
      return new aCasa.Recusa(403, 'Só o Gestor Geral define quem é a Subgerência.');
    }
    if (b.todasAsCasas && (b.cargo !== 'coordenador' || b.casaId)) {
      return new aCasa.Recusa(400, 'A Subgerência é uma coordenação sem casa: escolha o cargo '
        + 'Coordenação e deixe a casa em branco.');
    }
    if (aCasa.cargoDeTodasAsCasas(b.cargo) && !aCasa.alcancoTodasAsCasas(aCasa.eu)) {
      return new aCasa.Recusa(403, 'A conta de quem atende todas as casas é criada e alterada pelo Gestor Geral ou pela Subgerência.');
    }
    const senha = String(b.senha ?? '').trim() || senhaInicialDoPrototipo();
    if (!senhaAceita(senha)) return new aCasa.Recusa(400, FRASE_DA_SENHA);
    return { id: aCasa.uid(), senhaInicial: senha,
      aviso: 'Entregue esta senha à pessoa. Ela é mostrada uma única vez, e no primeiro acesso '
        + 'a pessoa cria a senha dela antes de começar. No protótipo, a conta não entra na lista.' };
  }
  if (seg[0] === 'staff' && seg[2] === 'coordenacao-geral' && metodo === 'POST') {
    if (aCasa.eu.role !== 'gestor_geral') {
      return new aCasa.Recusa(403, 'Só o Gestor Geral define quem é a Subgerência.');
    }
    const alvo = Object.values(aCasa.USUARIOS).find((u) => u.id === seg[1])
      ?? aCasa.EQUIPE_CASA.map((m) => ({ id: m.id, fullName: m.nome, role: m.cargo })).find((m) => m.id === seg[1]);
    if (!alvo) return new aCasa.Recusa(404, 'Pessoa não encontrada.');
    if (alvo.role !== 'coordenador') {
      return new aCasa.Recusa(400, 'A Subgerência é do cargo Coordenação. Troque o cargo antes.');
    }
    const todas = b.todas !== false;
    /* A senha de antes não acompanha a conta para as oito casas (identity/1683). */
    const senhaNova = todas && !aCasa.TODAS_AS_CASAS.has(alvo.id) ? senhaInicialDoPrototipo() : null;
    if (todas && !aCasa.TODAS_AS_CASAS.has(alvo.id)) aCasa.EMAIL_A_CONFIRMAR.add(alvo.id);
    if (!todas) aCasa.EMAIL_A_CONFIRMAR.delete(alvo.id);
    if (todas) aCasa.TODAS_AS_CASAS.add(alvo.id); else aCasa.TODAS_AS_CASAS.delete(alvo.id);
    return { ok: true, todasAsCasas: todas, ...(senhaNova ? { senhaInicial: senhaNova } : {}),
      ...(todas && aCasa.EMAIL_A_CONFIRMAR.has(alvo.id) ? { emailAConfirmar: true } : {}),
      aviso: todas
        ? `${alvo.fullName} passa a coordenar as oito casas. O vínculo com a casa em que estava foi encerrado, e o histórico continua.`
          + (senhaNova ? ' A senha de antes deixou de valer e as sessões abertas foram encerradas. Entregue esta senha nova à pessoa; ela é mostrada uma única vez.' : '')
          + (aCasa.EMAIL_A_CONFIRMAR.has(alvo.id) ? ' Confira o e-mail institucional da pessoa em Confirmar o e-mail: até lá, o esqueci minha senha e o convite não vão a ele.' : '')
        : `${alvo.fullName} deixa de coordenar as oito casas. Para voltar a uma casa, lance o vínculo na equipe dela.` };
  }
  if (rota === '/staff') {
    const podeEditar = ['coordenador', 'gestor_geral', 'equipe_tecnica'].includes(aCasa.eu.role);
    /* A Subgerência aparece para quem cadastra coordenação: o Gestor Geral. */
    const geral = aCasa.eu.role === 'gestor_geral'
      ? [...aCasa.TODAS_AS_CASAS].map((id) => Object.values(aCasa.USUARIOS).find((u) => u.id === id)!)
          .filter(Boolean).map((u) => ({
            id: u.id, nome: u.fullName, email: Object.keys(aCasa.USUARIOS).find((e) => aCasa.USUARIOS[e].id === u.id),
            cargo: u.role, setor: aCasa.TIPOS_SETOR.find((t) => t.code === u.role)?.label ?? u.role,
            transversal: false, casa: null, casaId: null, ativo: !aCasa.DESATIVADOS.has(u.id),
            ultimoAcesso: null, senhaInicialPendente: false, editavel: true,
            proprio: false, corDaLinha: null, todasAsCasas: true,
            emailAConfirmar: aCasa.EMAIL_A_CONFIRMAR.has(u.id),
          }))
      : [];
    return [...aCasa.EQUIPE_CASA.filter((m) => !aCasa.TODAS_AS_CASAS.has(m.id)).map((m) => ({
      id: m.id,
      nome: m.nome,
      email: `${m.nome.split(' ')[0].toLowerCase().normalize('NFD').replace(/[^a-z]/g, '')}@paodospobres.dev`,
      cargo: m.cargo,
      profissao: aCasa.profissaoDe(m.id, m.cargo),
      setor: aCasa.TIPOS_SETOR.find((t) => t.code === m.cargo)?.label ?? m.cargo,
      transversal: aCasa.TIPOS_SETOR.find((t) => t.code === m.cargo)?.transversal ?? false,
      casa: aCasa.CASA.code, casaId: aCasa.CASA.id,
      ativo: !aCasa.DESATIVADOS.has(m.id),
      ultimoAcesso: null,
      senhaInicialPendente: false,
      /* A conta de quem atende todas as casas só é alterada por quem também alcança
         todas (identity/1681 e 1682): o Gestor Geral e a Subgerência. */
      editavel: podeEditar && (!(aCasa.TIPOS_SETOR.find((t) => t.code === m.cargo)?.transversal ?? false)
        || aCasa.eu.role === 'gestor_geral' || aCasa.TODAS_AS_CASAS.has(aCasa.eu.id)),
      proprio: m.id === aCasa.eu.id,
      corDaLinha: aCasa.CORES_DA_LINHA.get(m.id) ?? null,
      todasAsCasas: false,
      emailAConfirmar: aCasa.EMAIL_A_CONFIRMAR.has(m.id),
    })), ...geral];
  }
  if (rota.startsWith('/staff/line-colors')) {
    return [...aCasa.CORES_DA_LINHA.entries()].map(([userId, cor]) => ({
      cor, userId,
      deQuem: aCasa.EQUIPE_CASA.find((m) => m.id === userId)?.nome ?? '—',
    }));
  }
  if (seg[0] === 'staff' && seg[2] === 'line-color') {
    if (!['coordenador', 'gestor_geral', 'equipe_tecnica'].includes(aCasa.eu.role)) {
      throw new ErroApi(403, 'Só a equipe técnica ou a coordenação definem a cor da linha.');
    }
    const cor = b.cor ?? null;
    if (cor === null) { aCasa.CORES_DA_LINHA.delete(seg[1]); return { definida: true, cor: null }; }
    /* O servidor de mentira RECUSA o que o servidor recusa — inclusive
       nomeando de quem é a cor, que é o que faz a recusa ser útil. */
    for (const [outro, c] of aCasa.CORES_DA_LINHA) {
      if (c === cor && outro !== seg[1]) {
        const dono = aCasa.EQUIPE_CASA.find((m) => m.id === outro)?.nome ?? 'outra pessoa';
        throw new ErroApi(409, `Esta cor já é de ${dono}.`);
      }
    }
    aCasa.CORES_DA_LINHA.set(seg[1], cor);
    return { definida: true, cor };
  }
  /**
   * O que cada setor enxerga. No protótipo a lista é a mesma do servidor,
   * copiada de `backend/src/modules/identity/alcance.ts` — e o teste de
   * contrato cobra que as duas não divirjam.
   */
  /**
   * `GET /reports/kitchen` — a projeção deliberadamente pobre da cozinha:
   * nome, o que evitar, a substituição e quando revisar. Sem motivo, sem CPF,
   * sem caso, sem histórico.
   */
  /*
   * O PAINEL DAS UNIDADES (§18.1–§18.3).
   *
   * A ordem é a do CÓDIGO da casa, como no servidor, e nunca a do número:
   * ordenar por ocorrências vira cobrança sobre quem registra mais (§3.3).
   *
   * A Casa 03 é a única com dados de verdade na demonstração; as outras sete
   * aparecem com o que se sabe delas — existir, e ter um teto. Inventar
   * números para as sete faria a demonstração ensinar comparação entre casas,
   * que é exatamente o que o painel recusa.
   */
  if (rota === '/reports/panel' && metodo === 'GET') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'O painel das unidades é da equipe técnica, da coordenação e do '
        + 'Gestor Geral.');
    }
    /* A Subgerência alcança as oito pelo banco, como o Gestor Geral (fase 359). */
    const oitoCasas = aCasa.alcancoTodasAsCasas(aCasa.eu);
    /* Na ordem do código, como o `ORDER BY h.code` do servidor (fase 359): o protótipo
       punha a casa aberta primeiro, e a tela diz que segue o código. */
    return (oitoCasas ? [...aCasa.CASAS].sort((a, b) => a.code.localeCompare(b.code, 'pt-BR', { numeric: true }))
      : [aCasa.CASA]).map((c) => {
      const daCasa = c.id === aCasa.CASA.id;
      const ativos = daCasa ? aCasa.todosKids().length : 0;
      return {
        id: c.id, codigo: c.code, nome: c.name,
        // Só a Casa 03 tem dados de verdade na demonstração; o limite das
        // outras sete é o número praticado, e mudar o desta não mexe no delas.
        ocupacao: { ativos, limite: daCasa ? aCasa.LIMITE.valor : 20,
                    acimaDoLimite: ativos > (daCasa ? aCasa.LIMITE.valor : 20) },
        entradas30d: daCasa ? aCasa.NOVOS.length + aCasa.todosKids().filter((k) => (k.episodios ?? [])
          .some((e) => !e.ended_at && e.started_at >= aCasa.emDias(-30).slice(0, 10))).length : 0,
        transferenciasAguardando: daCasa
          ? aCasa.TRANSFERENCIAS.filter((t) => t.caixa === 'recebida' && t.situacao === 'solicitada').length
          : 0,
        acompanhamentosAbertos: daCasa
          ? aCasa.ACOMPANHAMENTOS.filter((f) => f.situacao !== 'aprovado').length : 0,
        arquivoComFalha: daCasa ? aCasa.ARQUIVO.filter((a) => a.estado === 'falhou').length : 0,
      };
    });
  }
  if (rota.startsWith('/reports/house-monthly') && metodo === 'GET') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'O quadro do mês é da equipe técnica, da coordenação e do '
        + 'Gestor Geral.');
    }
    const mesPedido = q.get('mes') ?? '';
    if (!/^\d{4}-\d{2}(-\d{2})?$/.test(mesPedido)) {
      return new aCasa.Recusa(400, 'Informe o mês no formato AAAA-MM.');
    }
    const daCasa = (q.get('houseId') ?? aCasa.CASA.id) === aCasa.CASA.id;
    // Mês que não é o corrente volta sem registro — e a folha diz que isso não
    // é fato negativo, que é o ponto do §14.6.
    const corrente = mesPedido.slice(0, 7) === new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit',
    }).format(new Date()).slice(0, 7);
    const cheio = daCasa && corrente;
    /* O MÊS PELOS REGISTROS DO MÊS (fase 359): a entrada pelo começo da estadia, a
       saída pelo dia em que foi ao acervo, a ocorrência pelo dia em que foi aberta e
       a ATA pelo dia do livro. Antes, todo mês que não era o corrente voltava zero, e
       os seis meses do painel mostrariam cinco zeros que ninguém registrou. */
    const m7 = mesPedido.slice(0, 7);
    const mesSP = (iso: string) => new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit' }).format(new Date(iso)).slice(0, 7);
    const noMes = (d: string | null | undefined) => !!d && mesSP(d) === m7;
    const entradas = !daCasa ? 0 : aCasa.todosKids().filter((k) => (k.episodios ?? [])
      .some((e) => e.started_at.slice(0, 7) === m7)).length;
    const saidas = !daCasa ? 0 : aCasa.ACERVO.filter((a) => noMes(a.saiuEm)).length;
    const atasDoMes = !daCasa ? 0 : aCasa.ARQUIVO_ATAS.filter((x) => x.data.slice(0, 7) === m7)
      .reduce((n, x) => n + (x.diurno?.status === 'fechada' ? 1 : 0)
        + (x.noturno?.status === 'fechada' ? 1 : 0), 0);
    return {
      mes: m7,
      ocupacao: { ativosHoje: daCasa ? aCasa.todosKids().length : 0 },
      fluxo: { entradas, saidas },
      'ocorrências': !daCasa ? 0 : aCasa.OCORRENCIAS.filter((o) => noMes(o.abertaEm)).length,
      acompanhamentos: {
        aprovados: cheio ? aCasa.ACOMPANHAMENTOS.filter((f) => f.situacao === 'aprovado').length : 0,
        abertos: cheio ? aCasa.ACOMPANHAMENTOS.filter((f) => f.situacao !== 'aprovado').length : 0,
      },
      atasFechadas: atasDoMes,
      documentosArquivados: cheio ? aCasa.ARQUIVO.filter((a) => a.estado === 'verificado').length : 0,
      /* Só o que está EM ABERTO: comida cancelada não é comida que saiu, e
         somá-la inflaria o número que a Fundação usa para pedir doação. */
      porcoesDeLanche: cheio
        ? aCasa.PEDIDOS_COZINHA.filter((p) => p.tipo === 'lanche' && p.status === 'aberto')
          .reduce((n, p) => n + p.quantidade, 0) : 0,
      cestasBasicas: cheio
        ? aCasa.PEDIDOS_COZINHA.filter((p) => p.tipo === 'cesta_basica' && p.status === 'aberto')
          .reduce((n, p) => n + p.quantidade, 0) : 0,
      nota: 'Contagens do mês. Nenhum número aqui classifica casas, equipes ou acolhidos, e '
        + 'ausência de registro não é fato negativo (§3.3, §14.6).',
    };
  }
  if (rota === '/reports/kitchen' && metodo === 'GET') {
    /* A mesma lista de `QUEM_LE_AS_RESTRICOES`, no profile.service (fase 173). */
    if (!['cozinha', 'coordenador', 'equipe_tecnica', 'gestor_geral', 'educador',
          'lider_diurno', 'lider_noturno_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Sem acesso ao relatório de alimentação.');
    }
    return aCasa.todosKids()
      .flatMap((k) => aCasa.restricoesDe(k).map((r) => ({
        nome: k.nome,
        evitar: r.restriction,
        substituicao: r.substitution ?? null,
        orientacao: r.guidance ?? null,
        revisarEm: null,
      })));
  }

  if (rota === '/staff/alcance') return { cargos: ALCANCE_POR_CARGO };

  /**
   * `GET /staff/sectors` — os setores que ESTE cargo pode cadastrar, no
   * formato do servidor (`code`, não `cod`). A coordenação e a técnica montam a
   * equipe da casa; conta que alcança as oito casas (a Enfermagem, o Líder
   * Noturno Geral, o Gestor Geral) é criada só por quem também alcança as oito:
   * o Gestor Geral e a Subgerência (decisão de 08/11, identity/1683).
   */
  if (rota === '/staff/sectors') {
    const podeCadastrar: Record<string, string[]> = {
      coordenador: ['educador', 'lider_diurno', 'equipe_tecnica', 'cozinha', 'portaria',
        ...(aCasa.TODAS_AS_CASAS.has(aCasa.eu.id) ? ['enfermagem'] : [])],
      gestor_geral: aCasa.TIPOS_SETOR.map((t) => t.code),
      equipe_tecnica: ['educador', 'lider_diurno', 'equipe_tecnica', 'cozinha', 'portaria'],
    };
    const meus = podeCadastrar[aCasa.eu.role] ?? [];
    return aCasa.TIPOS_SETOR.filter((t) => meus.includes(t.code))
      .map((t) => ({ ...t, exigeCasa: !t.transversal }));
  }
  /**
   * Desativar, reativar e redefinir senha — cada um com a sua frase.
   *
   * Havia um curinga aqui que respondia "no protótipo, a alteração vale só
   * nesta tela" para QUALQUER coisa sob /staff/. Redefinir a senha de alguém
   * não é "uma alteração": encerra as sessões abertas e devolve uma senha que
   * aparece uma única vez. Um curinga que engole isso ensina a equipe uma
   * operação que não é a do sistema.
   */
  if (seg[0] === 'staff' && seg[2] === 'confirm-email' && metodo === 'POST') {
    /* A mesma pergunta do servidor (identity/1686): só a conta que ficou a confirmar, e só
       quem administra aquele cargo (a Subgerência confirma a Enfermagem; a Coordenação
       Geral e o Líder Noturno Geral, só o Gestor Geral). */
    if (!aCasa.alcancoTodasAsCasas(aCasa.eu) || !aCasa.EMAIL_A_CONFIRMAR.has(seg[1])) return new aCasa.Recusa(404, 'Usuário não encontrado.');
    if (seg[1] === aCasa.eu.id) return new aCasa.Recusa(403, 'A sua própria conta é alterada por quem administra a equipe.');
    if (aCasa.eu.role !== 'gestor_geral' && aCasa.TODAS_AS_CASAS.has(seg[1])) {
      return new aCasa.Recusa(403, 'O e-mail da Subgerência é confirmado pelo Gestor Geral.');
    }
    const email = String(b.email ?? '').trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return new aCasa.Recusa(400, 'E-mail institucional inválido.');
    aCasa.EMAIL_A_CONFIRMAR.delete(seg[1]);
    const nome = aCasa.EQUIPE_CASA.find((m) => m.id === seg[1])?.nome
      ?? Object.values(aCasa.USUARIOS).find((u) => u.id === seg[1])?.fullName ?? 'a pessoa';
    return { ok: true, aviso: `E-mail de ${nome} confirmado. O esqueci minha senha e o convite passam a ir para ele.` };
  }
  if (seg[0] === 'staff' && seg[2] === 'deactivate' && metodo === 'POST') {
    if (!['coordenador', 'gestor_geral', 'equipe_tecnica'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Administrar a equipe é da coordenação, da gestão ou da '
        + 'equipe técnica.');
    }
    if (aCasa.contaDeTodasAsCasas(seg[1]) && !aCasa.alcancoTodasAsCasas(aCasa.eu)) return new aCasa.Recusa(403, 'A conta de quem atende todas as casas é criada e alterada pelo Gestor Geral ou pela Subgerência.');
    aCasa.DESATIVADOS.add(seg[1]);
    return { ok: true, ativo: false,
      aviso: 'Desativado, e as sessões abertas foram encerradas. O histórico e a autoria '
        + 'de tudo o que registrou permanecem — o sistema não apaga pessoas.' };
  }
  if (seg[0] === 'staff' && seg[2] === 'reactivate' && metodo === 'POST') {
    if (aCasa.contaDeTodasAsCasas(seg[1]) && !aCasa.alcancoTodasAsCasas(aCasa.eu)) return new aCasa.Recusa(403, 'A conta de quem atende todas as casas é criada e alterada pelo Gestor Geral ou pela Subgerência.');
    aCasa.DESATIVADOS.delete(seg[1]);
    return { ok: true, ativo: true, aviso: 'Reativado. O histórico dele nunca deixou de existir.' };
  }
  if (seg[0] === 'staff' && seg[2] === 'reset-password' && metodo === 'POST') {
    if (!['coordenador', 'gestor_geral', 'equipe_tecnica'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Redefinir senha é da coordenação, da gestão ou da '
        + 'equipe técnica.');
    }
    if (aCasa.contaDeTodasAsCasas(seg[1]) && !aCasa.alcancoTodasAsCasas(aCasa.eu)) return new aCasa.Recusa(403, 'A conta de quem atende todas as casas é criada e alterada pelo Gestor Geral ou pela Subgerência.');
    const senha = String(b.senha ?? '').trim() || senhaInicialDoPrototipo();
    if (!senhaAceita(senha)) return new aCasa.Recusa(400, FRASE_DA_SENHA);
    return { senhaInicial: senha,
      aviso: 'Senha redefinida e sessões encerradas. Entregue a senha à pessoa; ela é '
        + 'mostrada uma única vez. Quando der, prefira o convite: assim a senha não passa '
        + 'pela mão de quem convida.' };
  }
  if (seg[0] === 'staff' && seg.length === 2 && metodo === 'PATCH') {
    if (seg[1] === aCasa.eu.id) return new aCasa.Recusa(403, 'A sua própria conta é alterada por quem administra a equipe.');
    if ((aCasa.cargoDeTodasAsCasas(b.cargo) || aCasa.contaDeTodasAsCasas(seg[1])) && !aCasa.alcancoTodasAsCasas(aCasa.eu)) {
      return new aCasa.Recusa(403, 'A conta de quem atende todas as casas é criada e alterada pelo Gestor Geral ou pela Subgerência.');
    }
    /* A senha de antes não acompanha a conta para um cargo que quem a sabia não
       administra (identity/1683): de uma casa para todas, ou para a coordenação, que só o
       Gestor Geral cadastra. */
    const membro = aCasa.EQUIPE_CASA.find((m) => m.id === seg[1]);
    /* A profissão de quem é da equipe técnica (identity/1722): fica, como no servidor. */
    if (b.profissao !== undefined && b.profissao !== null && b.profissao !== '' && !ehProfissao(b.profissao)) {
      return new aCasa.Recusa(400, `Escolha a profissão na lista: ${PROFISSOES.map((p) => p.rotulo).join(', ')}.`);
    }
    if ((b.cargo ?? membro?.cargo) !== 'equipe_tecnica') aCasa.PROFISSAO_DE.delete(seg[1]);
    else if (b.profissao !== undefined) {
      if (b.profissao) aCasa.PROFISSAO_DE.set(seg[1], String(b.profissao)); else aCasa.PROFISSAO_DE.delete(seg[1]);
    }
    const estreita = membro && b.cargo && b.cargo !== membro.cargo && !aCasa.contaDeTodasAsCasas(seg[1])
      && (aCasa.cargoDeTodasAsCasas(b.cargo) || b.cargo === 'coordenador');
    /* E nem para outra casa (identity/1685): a senha que a casa de antes sabia não vale na nova. */
    const mudouDeCasa = membro && b.casaId && b.casaId !== aCasa.CASA.id && !aCasa.cargoDeTodasAsCasas(b.cargo ?? membro.cargo);
    /* Quem passa a atender todas as casas fica com o e-mail a confirmar (1685). */
    const promovida = membro && estreita && aCasa.cargoDeTodasAsCasas(b.cargo);
    if (promovida) aCasa.EMAIL_A_CONFIRMAR.add(membro.id);
    if (estreita || mudouDeCasa) {
      return { ok: true, senhaInicial: senhaInicialDoPrototipo(),
        ...(promovida ? { emailAConfirmar: true } : {}),
        aviso: 'A senha de antes deixou de valer e as sessões abertas foram encerradas, porque '
          + 'quem a conhecia não administra mais esta conta. Entregue esta senha nova à '
          + 'pessoa; ela é mostrada uma única vez.'
          + (promovida ? ' Confira o e-mail institucional da pessoa em Confirmar o e-mail: até lá, o esqueci minha senha e o convite não vão a ele.' : '') };
    }
    return { ok: true, aviso: 'Cadastro atualizado. No protótipo a alteração vale só nesta tela.' };
  }
  return SEGUE;
}
