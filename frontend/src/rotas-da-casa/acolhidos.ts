/*
 * O SERVIDOR DE MENTIRA DE UMA CASA: os acolhidos.
 *
 * Estas rotas moravam no `responder` do `mock-casa.ts` e vieram para cá na fase 384, só
 * mudando de lugar: cada bloco na mesma ordem, com as mesmas frases. O estado da casa é o
 * `aCasa` (`Casa`), que a fábrica monta; o que não for deste assunto devolve `SEGUE`, e o
 * `responder` pergunta ao arquivo seguinte, na ordem de sempre.
 */
import { cargoNoDocumento, nomeDoArquivo as nomeDaFolha } from '../../../backend/src/kernel/documentos/folha';
import { ErroApi } from '../api';
import { timbreEmBytes } from '../timbre';
import type { Casa } from '../mock-casa';
import { SEGUE } from './segue';

export function rotasAcolhidos(aCasa: Casa, rota: string, seg: string[], q: URLSearchParams,
                   b: any, metodo: string): unknown {
  // ---- acolhidos
  /*
   * O ACERVO e as duas pontas do ciclo. Fica ANTES de `/people/:id`: palavra
   * fixa antes do curinga, como no servidor — `['people','archive']` tem dois
   * segmentos, exatamente como `['people', id]`.
   */
  if (rota === '/people/archive' && metodo === 'GET') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'O acervo histórico é da equipe técnica e da coordenação.');
    }
    return {
      aviso: 'O perfil de quem saiu não é apagado — ele fica no acervo, com o histórico '
        + 'inteiro. Um retorno abre episódio NOVO no mesmo perfil, e nada do episódio '
        + 'anterior é reativado sozinho.',
      pessoas: aCasa.ACERVO.map((a) => ({
        id: a.kid.id, nome: a.kid.nome, idade: a.kid.idade,
        saiuEm: a.saiuEm, motivoDaSaida: a.motivo, episodios: a.episodios,
      })),
    };
  }

  if (seg[0] === 'people' && seg[2] === 'discharge' && metodo === 'POST') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Somente equipe técnica e coordenação registram saída.');
    }
    const k = aCasa.kid(seg[1]);
    if (!k) return new aCasa.Recusa(404, 'Acolhido não encontrado entre os ativos.');
    const motivo = String(b.motivo ?? '').trim();
    if (!motivo) return new aCasa.Recusa(400, 'Informe o motivo da saída.');
    /* Cada compromisso com uma resposta, encerrar ou manter (fase 401), como no servidor. */
    const encerrar: string[] = Array.isArray(b.encerrar) ? b.encerrar : [];
    const manter: string[] = Array.isArray(b.manter) ? b.manter : [];
    const marcados = aCasa.marcadosParaAFrente(k.id);
    if (marcados.some((m) => encerrar.includes(m.id) === manter.includes(m.id))) {
      return new aCasa.Recusa(409, 'A saída não foi registrada. Há compromisso marcado para esta criança sem decisão: '
        + 'diga, em cada um, se ele se encerra ou continua na agenda.');
    }
    aCasa.COMPROMISSOS = aCasa.COMPROMISSOS.filter((c) => c.personId !== k.id || !encerrar.includes(c.id));
    aCasa.ACERVO.unshift({ kid: k, saiuEm: new Date().toISOString(), motivo, episodios: 1 });
    return { ok: true, acervo: true,
      aviso: `${k.nome} saiu da casa. O perfil foi para o acervo com o histórico inteiro.` };
  }

  if (seg[0] === 'people' && seg[2] === 'readmit' && metodo === 'POST') {
    if (!['equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Somente equipe técnica e coordenação registram retorno.');
    }
    const i = aCasa.ACERVO.findIndex((a) => a.kid.id === seg[1]);
    if (i < 0) return new aCasa.Recusa(404, 'Perfil não encontrado no acervo.');
    const [saiu] = aCasa.ACERVO.splice(i, 1);
    // Quem nasceu no acervo (a semeadura) precisa passar a existir na casa.
    if (!aCasa.KIDS.some((k) => k.id === saiu.kid.id) && !aCasa.NOVOS.some((k) => k.id === saiu.kid.id)) {
      aCasa.NOVOS.push(saiu.kid);
    }
    return { personId: saiu.kid.id, episodio: saiu.episodios + 1,
      aviso: 'Revise medicamentos, alergias e restrições com a Enfermagem antes de reativá-los.' };
  }

  /*
   * As seis rotas da cozinha ESCRITAS POR EXTENSO, e não por prefixo.
   *
   * `startsWith('/people/kitchen-requests/folha/')` atende as três, e some do
   * `contrato-rotas.spec`, que confere se o servidor de mentira responde às
   * mesmas rotas que a tela chama. Ele lê literais — e tem razão: um prefixo
   * que atende tudo é o mesmo que não declarar nada.
   */
  if (seg[0] === 'medications' && seg[1] === 'family-stays' && seg[3] === 'to-take') {
    if (!['enfermagem', 'equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      throw new ErroApi(403, 'Sem acesso aos medicamentos da saída.');
    }
    /*
     * O QUE VAI JUNTO, DAS RECEITAS DELA (fase 228). A lista era uma Risperidona
     * fixa para toda criança que saísse. Agora são as receitas em uso com
     * horário, como no servidor (`app_medicamentos_para_levar`, 1659): cada
     * horário conta os dias da saída em que a receita vale.
     */
    const saidaDoRemedio = aCasa.CONVIVENCIAS.find((f) => f.id === seg[2]);
    if (!saidaDoRemedio) throw new ErroApi(404, 'Saída não encontrada.');
    const diaLocal = (iso: string) => new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' })
      .format(new Date(iso));
    /* Só os dias da saída em que a receita vale, do começo ao fim dela (1659). */
    const diasNaReceita = (inicio: string, fim: string | null) => {
      const de = [diaLocal(saidaDoRemedio.saiuEm), inicio.slice(0, 10)].sort()[1];
      const ate = [diaLocal(saidaDoRemedio.retornoPrevisto), (fim ?? '9999-12-31').slice(0, 10)].sort()[0];
      return Math.max(0, Math.round((Date.parse(ate) - Date.parse(de)) / 86400_000) + 1);
    };
    const itens = aCasa.ESQUEMAS
      .filter((e) => e.acolhido.id === saidaDoRemedio.personId && e.status === 'ativa' && e.horarios.length
        && diasNaReceita(e.inicio, e.fim) > 0)
      .sort((a, z) => a.medicamento.localeCompare(z.medicamento, 'pt-BR'))
      .map((e) => ({
        prescriptionId: e.id, medicamento: e.medicamento, dose: e.dose, via: e.via,
        orientacoes: null as string | null,
        horarios: [...e.horarios].sort().join(', '), doses: e.horarios.length * diasNaReceita(e.inicio, e.fim),
        emEstoque: aCasa.ESTOQUE.find((st) => st.medicamento === e.medicamento
          && (st.personId === e.acolhido.id || st.personId === null))?.quantidade ?? null,
        soEnfermagem: e.soEnfermagem,
      }));
    /*
     * A FOLHA DA SAÍDA (fase 228), a mesma do servidor: a criança e quem a
     * recebe vêm da saída escolhida. Até aqui a folha dizia sempre "Ana Paula"
     * com "Rosângela", fosse qual fosse a saída, e com outro título e outra
     * ressalva que os do sistema de verdade.
     */
    const folhaDaSaida = () => {
      const saida = saidaDoRemedio;
      const dia = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
      const soEnfermagem = itens.filter((i) => i.soEnfermagem);
      return {
        titulo: 'Medicação para o período em convivência familiar',
        subtitulo: `${aCasa.CASA.code} · ${aCasa.CASA.name}`,
        identificacao: [
          { rotulo: 'Acolhido', valor: saida.quem },
          { rotulo: 'Responsável no período', valor: saida.comQuem },
          { rotulo: 'Período', valor: `${dia(saida.saiuEm)} a ${dia(saida.retornoPrevisto)}` },
        ],
        secoes: [{
          titulo: 'Medicamentos entregues',
          tabela: {
            cabecalho: ['Medicamento', 'Dose', 'Horários', 'Quantidade', 'Orientação'],
            linhas: itens.map((i) => [i.medicamento, i.dose ?? '—', i.horarios ?? '—', String(i.doses), i.orientacoes ?? '—']),
          },
          procedencia: 'Prescrições em uso, com os horários definidos pela Enfermagem.',
        }],
        geradoPor: aCasa.eu.fullName, cargo: cargoNoDocumento(aCasa.eu.role), assinatura: true,
        ressalva: itens.length === 0
          ? 'Não há medicação em uso prescrita para o acolhido no período.'
          : 'A quantidade inclui as doses do dia do retorno. '
            + (soEnfermagem.length
              ? 'Há medicamento de administração exclusiva da Enfermagem; a Enfermagem deve '
                + 'orientar o responsável antes da saída. '
              : '')
            + 'Em caso de dúvida sobre qualquer dose, o responsável deve entrar em contato com a '
            + 'unidade antes de administrá-la.',
      };
    };
    if (seg[4] === 'folha') return folhaDaSaida();
    if (seg[4] === 'export') {
      const f = folhaDaSaida();
      return {
        nomeArquivo: nomeDaFolha(f.titulo),
        conteudoBase64: aCasa.gerarDocx(f as any, timbreEmBytes()),
        aviso: 'Folha exportada em Word. A saída fica registrada com o seu nome, a '
          + 'finalidade e o horário.',
      };
    }
    if (seg[4] === 'register') {
      if (aCasa.SAIDAS_DE_REMEDIO.has(seg[2])) {
        throw new ErroApi(409, 'A saída dos medicamentos desta ida já foi registrada. '
          + 'A folha pode ser gerada de novo sem dar baixa outra vez.');
      }
      aCasa.SAIDAS_DE_REMEDIO.set(seg[2], aCasa.eu.fullName);
      return { registrada: true };
    }
    return {
      itens,
      jaRegistrada: aCasa.SAIDAS_DE_REMEDIO.has(seg[2])
        ? { itens, registradoPor: aCasa.SAIDAS_DE_REMEDIO.get(seg[2]),
            em: new Date().toISOString() }
        : null,
    };
  }
  /* Abrir a nota fiscal (fase 108). Antes da rota de lista, que é mais larga. */
  if (seg[0] === 'medications' && seg[1] === 'purchases' && seg[3] === 'file'
      && metodo === 'GET') {
    if (!['enfermagem', 'equipe_tecnica', 'lider_diurno', 'coordenador',
          'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(404, 'Esta nota fiscal não foi encontrada, ou está fora do seu alcance.');
    }
    const c: any = aCasa.COMPRAS_MED.find((x: any) => x.id === seg[2]);
    if (!c) return new aCasa.Recusa(404, 'Esta nota fiscal não foi encontrada.');
    const papel = aCasa.papeisQueValem(c).sort((x, y) => Number(['nota', 'danfe'].includes(y.tipo)) - Number(['nota', 'danfe'].includes(x.tipo)))[0];
    return papel
      ? { arquivo: { nome: papel.nome, tipo: papel.mime, conteudo: papel.conteudo }, referencia: null, nome: papel.nome }
      : { arquivo: null, referencia: c.referencia ?? null, nome: c.nomeDoAnexo ?? 'Nota fiscal' };
  }
  return SEGUE;
}
