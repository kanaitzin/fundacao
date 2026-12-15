/*
 * O SERVIDOR DE MENTIRA DE UMA CASA: a saúde, com as rotas do servidor.
 *
 * Estas rotas moravam no `responder` do `mock-casa.ts` e vieram para cá na fase 384, só
 * mudando de lugar: cada bloco na mesma ordem, com as mesmas frases. O estado da casa é o
 * `aCasa` (`Casa`), que a fábrica monta; o que não for deste assunto devolve `SEGUE`, e o
 * `responder` pergunta ao arquivo seguinte, na ordem de sempre.
 */
import { valorDoItem } from '../../../backend/src/kernel/common/dinheiro.regra';
import { isoNaInstituicao } from '../../../backend/src/kernel/common/tempo';
import { cargoNoDocumento, nomeDoArquivo as nomeDaFolha } from '../../../backend/src/kernel/documentos/folha';
import { LEEM_O_SIGILO, MARCAM_O_SIGILO, TIRAM_O_SIGILO } from '../../../backend/src/modules/nursing/sigilo-de-saude.regra';
import { timbreEmBytes } from '../timbre';
import type { Casa } from '../mock-casa';
import { SEGUE } from './segue';

export function rotasSaude(aCasa: Casa, rota: string, seg: string[], q: URLSearchParams,
                   b: any, metodo: string): unknown {
  // ---- saúde: as rotas do SERVIDOR, com os formatos do servidor
  //
  // Este bloco falava `/health/*`, que não existe no backend. O protótipo
  // funcionava e o aplicativo teria falhado inteiro. Agora responde
  // `/nursing/*` e `/medications/*`, com os mesmos campos, os mesmos códigos
  // de estado e as mesmas recusas — é o que impede protótipo e aplicativo de
  // divergirem de novo.

  /**
   * `GET /medications/prn?houseId=` — o "se necessário" (1390).
   *
   * Duas metades da mesma pergunta, como no servidor: o que se PODE dar, com a
   * condição escrita na frente de quem decide de madrugada; e o que JÁ foi dado
   * hoje, com o motivo e o nome de quem deu.
   */
  if (rota === '/medications/prn' || rota.startsWith('/medications/prn?')) {
    const pid = q.get('personId');
    const disponiveis = aCasa.ESQUEMAS
      .filter((e) => e.tipo === 'quando_necessario' && e.status === 'ativa' && e.assinadaPor
        && (!pid || e.acolhido.id === pid)
        /* Quem está no hospital ou em casa com a família não recebe dose da
           casa — a mesma regra da grade (0890 e 1010). */
        && !aCasa.estaInternado(e.acolhido.id))
      .map((e) => ({
        prescricaoId: e.id,
        acolhido: e.acolhido,
        medicamento: e.medicamento, dose: e.dose, via: e.via,
        condicao: e.condicaoUso,
        soEnfermagem: e.soEnfermagem, motivoSoEnfermagem: e.motivoSoEnfermagem,
        vezesHoje: aCasa.DOSES.filter((d) => d.medicamento === e.medicamento
          && d.personId === e.acolhido.id && d.motivoQuandoNecessario).length,
      }));
    const dadasHoje = aCasa.DOSES
      .filter((d) => d.motivoQuandoNecessario && (!pid || d.personId === pid))
      .map((d) => ({
        doseId: d.id,
        prescricaoId: aCasa.ESQUEMAS.find((e) => e.medicamento === d.medicamento)?.id ?? '',
        acolhido: aCasa.kid(d.personId)?.nome ?? '—',
        medicamento: d.medicamento, dose: d.dose,
        hora: aCasa.hhmmDe(d.administradaEm ?? d.horario),
        motivo: d.motivoQuandoNecessario,
        desfecho: d.desfechoQuandoNecessario ?? null,
        quemDeu: d.confirmadaPor,
      }))
      .sort((x, y) => y.hora.localeCompare(x.hora));
    return { disponiveis, dadasHoje };
  }

  /**
   * `POST /medications/prescriptions/:id/prn` — a dose nasce DESTE ato (1390).
   *
   * As recusas são as do servidor, e é isso que impede o protótipo de ensinar o
   * contrário: motivo de dez caracteres, orientação válida, e a exceção por
   * medicamento (0930) valendo aqui igual — "quando necessário" não é atalho.
   */
  if (seg[0] === 'medications' && seg[1] === 'prescriptions' && seg[3] === 'prn'
      && metodo === 'POST') {
    if (!['enfermagem', 'educador', 'lider_diurno'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Quem confirma a dose é quem a administrou: a Enfermagem ou o educador de plantão.');
    }
    const e = aCasa.ESQUEMAS.find((x) => x.id === seg[2]);
    if (!e) return new aCasa.Recusa(404, 'Esquema não encontrado.');
    if (e.tipo !== 'quando_necessario') {
      return new aCasa.Recusa(400, 'Este esquema tem horário. A dose dele se confirma na grade do dia.');
    }
    if (e.status !== 'ativa' || !e.assinadaPor) {
      return new aCasa.Recusa(400, 'Este esquema não está com orientação válida: ele foi suspenso ou '
        + 'ainda não foi assinado pela Enfermagem.');
    }
    const motivo = String(b.motivo ?? '').trim();
    if (motivo.length < 10) {
      return new aCasa.Recusa(400, 'Escreva por que foi preciso dar agora (mínimo 10 caracteres). '
        + '"Febre" sozinho não diz à Enfermagem se aquilo deve virar prescrição.');
    }
    if (e.soEnfermagem && aCasa.eu.role !== 'enfermagem') {
      return new aCasa.Recusa(403, `${e.medicamento} está marcado como exclusivo da Enfermagem: `
        + `${e.motivoSoEnfermagem ?? 'sem motivo registrado'}. Acione a Enfermagem e registre a `
        + 'dose com ela.');
    }
    const quando = b.quando ? new Date(String(b.quando)) : new Date();
    if (quando.getTime() > Date.now() + 5 * 60000) {
      return new aCasa.Recusa(400, 'A hora está no futuro: dose que "será dada" não é dose dada.');
    }
    const id = aCasa.uid();
    aCasa.DOSES = [...aCasa.DOSES, {
      id, personId: e.acolhido.id, horario: quando.toISOString(),
      medicamento: e.medicamento, dose: e.dose, via: e.via, tipo: 'quando_necessario',
      condicaoUso: e.condicaoUso,
      /* Dose sem hora marcada não pode atrasar (1390). */
      estado: 'administrado_no_horario', rotulo: aCasa.ESTADO_DOSE['administrado_no_horario'],
      pendente: false, confirmadaPor: aCasa.eu.fullName, administradaEm: quando.toISOString(),
      observacao: String(b.nota ?? '').trim() || null,
      motivoQuandoNecessario: motivo, desfechoQuandoNecessario: null,
    }];
    return { id,
      aviso: 'Registrado com o seu nome e o horário. O que aconteceu depois pode ser escrito '
        + 'quando se souber. Não há prazo, e ninguém vai cobrar.' };
  }

  /** `POST /medications/doses/:id/prn-outcome` — escrito depois, e uma vez (1390). */
  if (seg[0] === 'medications' && seg[1] === 'doses' && seg[3] === 'prn-outcome'
      && metodo === 'POST') {
    const d = aCasa.DOSES.find((x) => x.id === seg[2]);
    if (!d) return new aCasa.Recusa(404, 'Dose não encontrada.');
    if (!d.motivoQuandoNecessario) {
      return new aCasa.Recusa(400, 'Esta dose não é "quando necessário". O desfecho é o que se '
        + 'observou depois de dar um remédio que dependia da condição do momento.');
    }
    if (d.desfechoQuandoNecessario) {
      return new aCasa.Recusa(409, 'O desfecho desta dose já foi registrado, e não se reescreve. Se '
        + 'houve outra observação depois, ela precisa de lugar próprio. Fale com a coordenação.');
    }
    const t = String(b.desfecho ?? '').trim();
    if (t.length < 10) {
      return new aCasa.Recusa(400, 'Escreva o que aconteceu depois (mínimo 10 caracteres). "Melhorou" '
        + 'sozinho não diz à Enfermagem em quanto tempo, nem se voltou.');
    }
    d.desfechoQuandoNecessario = t;
    return { ok: true, aviso: 'Desfecho registrado com o seu nome.' };
  }

  /** `POST /medications/doses/:id/confirm` — uma dose, uma confirmação (§11.2). */
  if (seg[0] === 'medications' && seg[1] === 'doses' && seg[3] === 'confirm' && metodo === 'POST') {
    const d = aCasa.DOSES.find((x) => x.id === seg[2]);
    if (!d) return new aCasa.Recusa(404, 'Dose não encontrada.');
    if (!d.pendente) {
      return new aCasa.Recusa(409, 'Esta dose já foi confirmada por outro profissional.');
    }
    const estado = String(b.estado ?? '');
    if (!aCasa.ESTADO_DOSE[estado] || estado === 'aguardando_confirmacao') {
      return new aCasa.Recusa(400, 'Estado inválido para confirmação.');
    }
    if (aCasa.EXIGEM_NOTA.has(estado) && !String(b.nota ?? '').trim()) {
      return new aCasa.Recusa(400, `"${aCasa.ESTADO_DOSE[estado]}" exige observação: descreva o fato de `
        + 'forma objetiva.');
    }
    /* A EXCEÇÃO POR MEDICAMENTO (0930), com a mesma recusa do servidor: o
       educador lê POR QUE aquele frasco não é com ele. Sem isto no servidor de
       mentira, a demonstração deixaria o educador confirmar a insulina — e
       ensinaria o contrário do que o sistema faz. */
    const esqDaDose = aCasa.ESQUEMAS.find((e) => e.medicamento === d.medicamento);
    if (esqDaDose?.soEnfermagem && aCasa.eu.role !== 'enfermagem') {
      return new aCasa.Recusa(403, `${d.medicamento} está marcado como exclusivo da Enfermagem: `
        + `${esqDaDose.motivoSoEnfermagem ?? 'sem motivo registrado'}. Acione a Enfermagem e `
        + 'registre a dose com ela.');
    }
    d.pendente = false;
    d.estado = estado;
    d.confirmadaPor = aCasa.eu.fullName;
    d.administradaEm = new Date().toISOString();
    /* A dose fora do horário diz as duas horas, como o servidor (§10 item 8). */
    d.rotulo = estado === 'administrado_com_atraso'
      ? aCasa.rotuloForaDoHorario(d.horario, d.administradaEm) : aCasa.ESTADO_DOSE[estado];
    d.observacao = String(b.nota ?? '').trim() || null;
    /* A linha do Dia acompanha a dose (fase 273), pelo id que ela carrega. */
    for (const ev of aCasa.LINHA.filter((e) => e.id === `medication:${d.id}` || e.id === `dose:${d.id}`)) {
      ev.state = d.rotulo; ev.severity = 'normal'; ev.actions = [];
    }
    /*
     * A BAIXA NO ARMÁRIO, como o `app_confirm_dose` (fase 204). O protótipo
     * confirmava a dose e o armário ficava igual: a Enfermagem que dava a dose
     * e abria o Estoque via o mesmo número, e a regra do saldo verdadeiro
     * (pode ficar negativo, decisão de 26/09) nunca aparecia na demonstração.
     * UMA linha só: a nominal da criança, se houver; senão a comum da casa.
     */
    if (estado.startsWith('administrado')) {
      const nominal = aCasa.ESTOQUE.find((x) => x.medicamento === d.medicamento && x.personId === d.personId);
      const item = nominal ?? aCasa.ESTOQUE.find((x) => x.medicamento === d.medicamento && x.personId == null);
      if (item) { item.quantidade -= 1; item.atualizadoEm = d.administradaEm; }
    }
    return { ok: true, estado, rotulo: aCasa.ESTADO_DOSE[estado] };
  }

  /**
   * `POST /medications/prescriptions` — nasce RASCUNHO (§11.1).
   *
   * A receita entregue numa consulta não altera a grade sozinha: alguém
   * confere e assume, com nome e horário. E "quando necessário" exige a
   * condição de uso escrita pelo profissional — o sistema não decide quando
   * dar.
   */
  if (rota === '/medications/prescriptions' && metodo === 'POST') {
    /* Cadastra o rascunho; quem ativa é só a Enfermagem (1664, decisão de 25/10). */
    if (!['enfermagem', 'coordenador', 'equipe_tecnica'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403,
        'Quem cadastra esquema de medicamento é a Enfermagem, a coordenação ou a equipe técnica.');
    }
    if (b.tipo === 'quando_necessario' && !String(b.condicaoUso ?? '').trim()) {
      return new aCasa.Recusa(400, 'Medicamento "quando necessário" exige a condição de uso escrita '
        + 'pelo profissional.');
    }
    const id = aCasa.uid();
    aCasa.RASCUNHOS.set(id, { medicamento: String(b.medicamento ?? ''), dose: String(b.dose ?? ''),
      via: String(b.via ?? 'oral'), tipo: String(b.tipo ?? 'uso_continuo'),
      personId: String(b.personId ?? ''), horarios: (b.horarios as string[]) ?? [],
      condicaoUso: (b.condicaoUso as string) ?? null,
      prescritaEm: (b.prescritaEm as string) ?? null });
    if (aCasa.eu.role === 'enfermagem') {
      return { id, status: 'rascunho',
        aviso: 'Esquema registrado como rascunho. Ele começa a gerar dose quando você conferir e ativar, '
          + 'e o seu nome fica ao lado de cada dose.' };
    }
    const k = aCasa.kid(String(b.personId ?? ''));
    const titulo = `Esquema de remédio${k ? ` de ${k.nome}` : ''} para conferir`;
    aCasa.AVISOS.unshift({ id: aCasa.uid(), titulo,
      texto: `${titulo}. Ficou como rascunho, com a receita, e só gera dose depois que a Enfermagem `
        + 'conferir e ativar, na Saúde.',
      prioridade: 'normal', entidade: 'prescription', entidadeId: id,
      lida: false, ciente: false, em: new Date().toISOString() });
    return { id, status: 'rascunho',
      aviso: 'Ficou como rascunho e a Enfermagem foi avisada: ela confere a receita e ativa. Até lá não '
        + 'gera dose. A dose de hoje, dê conforme a receita e escreva na ATA.' };
  }

  /**
   * `GET /medications/prescriptions` — os esquemas da casa.
   *
   * Palavra fixa, e ANTES dos ramos `prescriptions/:id/*`. Antes desta rota, o
   * rascunho ficava gravado e invisível, e não havia de onde suspender.
   */
  if (rota === '/medications/prescriptions' && metodo === 'GET') {
    const ROTULO: Record<string, string> = {
      rascunho: 'Rascunho — fora da grade', ativa: 'Na grade', suspensa: 'Suspenso',
    };
    const daPessoa = (id: string) => aCasa.KIDS.find((k) => k.id === id)?.nome ?? '(fora do seu alcance)';
    const esquemas = [
      ...[...aCasa.RASCUNHOS.entries()].map(([id, r]) => ({
        id, medicamento: r.medicamento, dose: r.dose, via: r.via, tipo: r.tipo,
        status: 'rascunho', rotulo: ROTULO.rascunho,
        acolhido: { id: r.personId, nome: daPessoa(r.personId) },
        condicaoUso: r.condicaoUso, prescritor: null,
        inicio: aCasa.HOJE, fim: null, horarios: r.horarios,
        assinadaPor: null, assinadaEm: null, motivoDaSuspensao: null,
        soEnfermagem: false, motivoSoEnfermagem: null,
      })),
      ...aCasa.ESQUEMAS,
    ];
    return { esquemas,
      aviso: 'Rascunho NÃO está na grade: ele só começa a gerar dose quando alguém confere e '
        + 'ativa. Suspender é o contrário — tira da grade a partir de hoje, e o que já foi '
        + 'confirmado continua registrado.' };
  }
  /*
   * O PROTOCOLO (§11.3) e a pendência institucional 33.4.1.
   *
   * Enquanto a instituição não decide quem administra em cada período, vale o
   * padrão mais protetivo: somente Enfermagem. A demonstração mostra a casa
   * com o diurno DEFINIDO e o noturno ainda em aberto — que é a situação real
   * da maioria das casas, e é o que a tela precisa saber dizer.
   */
  if (rota === '/medications/protocol' && metodo === 'GET') {
    return { periodos: aCasa.PROTOCOLO, historico: true,
      respostaDaFundacao:
        'A Enfermagem atende das 9h às 17h; fora disso, quem administra é o educador de '
        + 'plantão, conforme a bula do acolhido. O que existe agora é a exceção por '
        + 'MEDICAMENTO — o que só a Enfermagem dá —, marcada no próprio esquema, com motivo '
        + 'escrito.' };
  }
  /* Cada decisão, com o que valia antes (migração 0860). Lê quem alcança a
     casa: a educadora tem o direito de saber quando a regra mudou. */
  if (rota === '/medications/protocol-history' && metodo === 'GET') {
    return aCasa.DECISOES_PROTOCOLO;
  }
  if (rota === '/medications/authorizations' && metodo === 'GET') {
    return aCasa.AUTORIZACOES.map((a) => ({ ...a,
      vigente: (a.ate == null || a.ate >= aCasa.HOJE) }));
  }
  /*
   * A EXCEÇÃO POR MEDICAMENTO (0930).
   *
   * Substituiu o protocolo por período e a autorização nominal, que decidiam
   * quem podia dar remédio em cada turno. A Fundação respondeu em 08/09/2026:
   * a Enfermagem atende das 9h às 17h e o educador de plantão dá o resto.
   */
  if (seg[0] === 'medications' && seg[1] === 'prescriptions' && seg[3] === 'nurse-only'
      && metodo === 'POST') {
    if (!['enfermagem', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Somente a Enfermagem, a coordenação ou a gestão marcam um '
        + 'medicamento como exclusivo da Enfermagem.');
    }
    const e = aCasa.ESQUEMAS.find((x) => x.id === seg[2]);
    if (!e) return new aCasa.Recusa(404, 'Esquema não encontrado.');
    const motivoE = String(b.motivo ?? '').trim();
    if (motivoE.length < 15) {
      return new aCasa.Recusa(400, 'Escreva por que este medicamento exige a Enfermagem. Quem ler '
        + 'daqui a seis meses precisa entender a decisão.');
    }
    const querMarcar = b.soEnfermagem === true;
    if (e.soEnfermagem === querMarcar) {
      return { ok: true, mudou: false,
        aviso: 'Este esquema já estava assim. Nada foi registrado — marcar duas vezes o mesmo '
          + 'estado não é decisão.' };
    }
    aCasa.EXCECOES_MEDICAMENTO.unshift({ id: aCasa.uid(), prescriptionId: e.id,
      antes: e.soEnfermagem, depois: querMarcar, motivo: motivoE,
      por: aCasa.eu.fullName, quando: new Date().toISOString() });
    e.soEnfermagem = querMarcar;
    e.motivoSoEnfermagem = querMarcar ? motivoE : null;
    return { ok: true, mudou: true,
      aviso: querMarcar
        ? 'Marcado: só a Enfermagem administra este medicamento. O educador que tentar '
          + 'confirmar lê o motivo que você escreveu.'
        : 'Desmarcado: o educador de plantão volta a poder dar este medicamento. O que valia '
          + 'antes continua registrado.' };
  }
  if (seg[0] === 'medications' && seg[1] === 'prescriptions' && seg[3] === 'nurse-only-history'
      && metodo === 'GET') {
    return aCasa.EXCECOES_MEDICAMENTO.filter((x) => x.prescriptionId === seg[2]);
  }
  /* SUSPENDER — só o que está na grade, e a orientação é obrigatória. */
  if (seg[0] === 'medications' && seg[1] === 'prescriptions' && seg[3] === 'suspend'
      && metodo === 'POST') {
    if (!['enfermagem', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Somente a Enfermagem suspende um esquema.');
    }
    const e = aCasa.ESQUEMAS.find((x) => x.id === seg[2]);
    if (!e) return new aCasa.Recusa(404, 'Prescrição não encontrada.');
    if (e.status !== 'ativa') {
      return new aCasa.Recusa(400, e.status === 'suspensa'
        ? 'Este esquema já está suspenso.'
        : `Só se suspende um esquema ativo. Este está como "${e.status}".`);
    }
    if (String(b.motivo ?? '').trim().length < 3) {
      return new aCasa.Recusa(400, 'Informe a orientação que motivou a suspensão.');
    }
    e.status = 'suspensa'; e.rotulo = 'Suspenso';
    e.motivoDaSuspensao = String(b.motivo).trim();
    e.suspensaEm = new Date().toISOString();
    // A MESMA regra do servidor, e é uma regra de três partes:
    //
    //  * a dose que AINDA NÃO chegou a hora sai da grade — com estado próprio
    //    e a orientação escrita ao lado. Nada é apagado;
    //  * a dose já confirmada fica exatamente como está: suspender não apaga o
    //    que a criança tomou;
    //  * e a dose que passou da hora e ninguém confirmou CONTINUA pendente. Ela
    //    não foi suspensa — ficou sem resposta, e alguém ainda deve essa
    //    resposta. Suspender hoje não é caneta para apagar a manhã.
    const agora = new Date().toISOString();
    let retiradas = 0;
    for (const d of aCasa.DOSES) {
      if (d.medicamento !== e.medicamento || !d.pendente || d.horario <= agora) continue;
      d.pendente = false;
      d.estado = 'suspenso_conforme_orientacao';
      d.rotulo = 'Suspenso conforme orientação';
      d.observacao = `Esquema suspenso: ${e.motivoDaSuspensao}`;
      retiradas += 1;
    }
    return { ok: true, status: 'suspensa', dosesRetiradasDaGrade: retiradas,
      aviso: retiradas > 0
        ? `${retiradas === 1 ? '1 dose ainda por vir saiu' : `${retiradas} doses ainda por vir saíram`} da grade de hoje, com a orientação `
          + 'escrita ao lado. O que já foi confirmado continua registrado.'
        : 'Não havia dose por vir hoje. O que já foi confirmado continua registrado.' };
  }

  /** `POST /medications/prescriptions/:id/sign` — é a assinatura que faz valer. */
  if (seg[0] === 'medications' && seg[1] === 'prescriptions' && seg[3] === 'sign' && metodo === 'POST') {
    if (aCasa.eu.role !== 'enfermagem') {
      return new aCasa.Recusa(403,
        'Quem ativa o esquema é a Enfermagem. O rascunho fica na lista e ela confere a receita.');
    }
    const r = aCasa.RASCUNHOS.get(seg[2]);
    if (!r) return new aCasa.Recusa(404, 'Prescrição não encontrada ou já assinada.');
    aCasa.RASCUNHOS.delete(seg[2]);
    // Assinada: as doses do dia entram na grade da casa.
    for (const h of (r.horarios.length ? r.horarios : ['08:00'])) {
      aCasa.DOSES.push({ id: aCasa.uid(), personId: r.personId,
        horario: aCasa.emHoras(Number(h.split(':')[0]), Number(h.split(':')[1] ?? 0)),
        medicamento: r.medicamento, dose: r.dose, via: r.via, tipo: r.tipo,
        condicaoUso: r.condicaoUso,
        estado: 'aguardando_confirmacao', rotulo: 'Aguardando confirmação',
        pendente: true, confirmadaPor: null, administradaEm: null, observacao: null });
    }
    aCasa.ESQUEMAS.unshift({ id: seg[2], medicamento: r.medicamento, dose: r.dose, via: r.via,
      tipo: r.tipo, status: 'ativa', rotulo: 'Na grade',
      acolhido: { id: r.personId, nome: aCasa.KIDS.find((k) => k.id === r.personId)?.nome ?? '—' },
      condicaoUso: r.condicaoUso, prescritor: null,
      /* A data do papel atravessa o rascunho até o esquema (fase 140): perdê-la
         na assinatura seria pedir a informação e jogá-la fora. */
      prescritaEm: r.prescritaEm ?? null,
      inicio: aCasa.HOJE, fim: null,
      horarios: r.horarios, assinadaPor: aCasa.eu.fullName, assinadaEm: new Date().toISOString(),
      motivoDaSuspensao: null, soEnfermagem: false, motivoSoEnfermagem: null });
    return { ok: true, status: 'ativa',
      aviso: `Esquema ativado por você. ${r.medicamento} entrou na grade da casa — a partir `
        + 'de agora existe dose para alguém confirmar, uma a uma.' };
  }

  /** `GET /medications/stock?houseId=` — o armário, sem mínimo calculado. */
  if (rota === '/medications/stock' && metodo === 'GET') {
    const hoje = new Date(isoNaInstituicao(aCasa.HOJE)).getTime();
    return aCasa.ESTOQUE.map((i) => {
      const dias = i.validade
        ? Math.ceil((new Date(isoNaInstituicao(i.validade)).getTime() - hoje) / 86_400_000) : null;
      return {
        id: i.id, medicamento: i.medicamento, quantidade: i.quantidade, unidade: i.unidade,
        individual: i.personId != null,
        acolhido: i.personId ? (aCasa.kid(i.personId)?.nome ?? '(fora do seu alcance)') : null,
        validade: i.validade, diasParaVencer: dias,
        validadeProxima: dias !== null && dias <= 30,
        estoqueBaixo: i.estoqueBaixo, atualizadoEm: i.atualizadoEm,
        saldoNegativo: i.quantidade < 0,
        aviso: i.quantidade < 0
          ? 'Saiu mais do que havia registrado — conferir o armário e fazer a contagem.' : null,
      };
    });
  }

  /**
   * `POST /medications/stock` — as DUAS ações (§8.4).
   *
   * `entrada` soma o que chegou; `contagem` substitui pelo que foi conferido,
   * exige motivo e grava a diferença. O protótipo recusa nos mesmos pontos em
   * que o banco recusa: é o que faz a demonstração valer como conversa com a
   * equipe, e não como propaganda.
   */
  if (rota === '/medications/stock' && metodo === 'POST') {
    if (!['enfermagem', 'equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Sem permissão para movimentar estoque.');
    }
    const tipo = String(b.tipo ?? '');
    if (tipo !== 'entrada' && tipo !== 'contagem') {
      return new aCasa.Recusa(400, 'Informe tipo: "entrada" (chegou remédio, soma) ou "contagem" '
        + '(conferência do armário, substitui).');
    }
    const q = Number(b.quantidade);
    if (!Number.isFinite(q) || q < 0) return new aCasa.Recusa(400, 'Quantidade inválida.');
    if (tipo === 'entrada' && q === 0) return new aCasa.Recusa(400, 'Entrada de zero não é entrada.');
    const motivo = String(b.motivo ?? '').trim();
    if (tipo === 'contagem' && motivo.length < 3) {
      return new aCasa.Recusa(400, 'A contagem exige motivo: o que foi conferido, e por quê.');
    }
    const origem = tipo === 'entrada' && b.origem ? String(b.origem) : null;
    if (origem && !aCasa.ORIGENS_MOCK[origem]) {
      return new aCasa.Recusa(400, `De onde veio o remédio: ${Object.values(aCasa.ORIGENS_MOCK).join(', ')}.`);
    }
    const nome = String(b.medicamento ?? '');
    const pid = (b.personId as string | undefined) ?? null;
    let item = aCasa.ESTOQUE.find((x) => x.medicamento === nome && x.personId === pid);
    if (!item) {
      item = { id: aCasa.uid(), medicamento: nome, quantidade: 0, unidade: String(b.unidade ?? 'unidade'),
               personId: pid, validade: (b.validade as string | undefined) ?? null,
               estoqueBaixo: false, atualizadoEm: new Date().toISOString() };
      aCasa.ESTOQUE.push(item);
    }
    const anterior = item.quantidade;
    item.quantidade = tipo === 'entrada' ? anterior + q : q;
    // Validade: na entrada fica a MAIS PRÓXIMA; na contagem, o que foi conferido.
    const nova = (b.validade as string | undefined) ?? null;
    if (nova) {
      item.validade = tipo === 'entrada' && item.validade
        ? (item.validade < nova ? item.validade : nova) : nova;
    }
    item.atualizadoEm = new Date().toISOString();
    const diferenca = tipo === 'entrada' ? q : item.quantidade - anterior;
    /* E A DIFERENÇA FICA MESMO NO HISTÓRICO. A frase abaixo dizia isso desde
       sempre, e não havia histórico: o servidor de mentira prometia melhor do
       que entregava, que é a outra metade do §6.14. */
    aCasa.MOVIMENTOS[item.id] = [
      { id: aCasa.uid(), tipo: tipo === 'entrada' ? 'entrada' : 'ajuste',
        quantidade: diferenca, motivo: motivo || null,
        quando: new Date().toISOString(), por: aCasa.eu.fullName,
        origem: origem ? aCasa.ORIGENS_MOCK[origem] : null,
        lote: tipo === 'entrada' ? (String(b.lote ?? '').trim() || null) : null,
        validadeDoLote: tipo === 'entrada' ? ((b.validade as string | undefined) ?? null) : null },
      ...(aCasa.MOVIMENTOS[item.id] ?? []),
    ];
    return {
      id: item.id, ok: true, tipo, anterior, quantidade: item.quantidade, diferenca,
      aviso: tipo === 'entrada'
        ? `Entrada registrada: ${anterior} + ${q} = ${item.quantidade} ${item.unidade}(s).`
        : `Contagem registrada: de ${anterior} para ${item.quantidade} ${item.unidade}(s). `
          + 'A diferença ficou no histórico, com o motivo e o seu nome.',
    };
  }

  /**
   * `GET /medications/stock/:id/movements` — a história, e não o saldo.
   *
   * Cronológico e SEM contagem por pessoa: cada linha tem autor, e somar
   * movimento por educador é medir gente.
   */
  if (seg[0] === 'medications' && seg[1] === 'stock' && seg[3] === 'movements'
      && metodo === 'GET') {
    const item = aCasa.ESTOQUE.find((x) => x.id === seg[2]);
    if (!item) {
      return new aCasa.Recusa(404,
        'Este item do armário não foi encontrado, ou está fora do seu alcance.');
    }
    const linhas = aCasa.MOVIMENTOS[item.id] ?? [];
    return {
      medicamento: item.medicamento, unidade: item.unidade,
      quantidadeAgora: item.quantidade,
      cortado: linhas.length >= 200,
      linhas: linhas.slice(0, 200),
    };
  }

  /** `POST /medications/stock/:id/saida` — descarte, perda e devolução (fase 161). */
  if (seg[0] === 'medications' && seg[1] === 'stock' && seg[3] === 'saida' && metodo === 'POST') {
    if (!['enfermagem', 'equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Sem permissão para movimentar estoque.');
    }
    const tipo = String(b.tipo ?? '');
    if (!aCasa.SAIDAS_MOCK[tipo]) {
      return new aCasa.Recusa(400, `Diga que saída é: ${Object.values(aCasa.SAIDAS_MOCK).join('; ')}.`);
    }
    const qtd = Number(b.quantidade);
    if (!Number.isFinite(qtd) || qtd <= 0) return new aCasa.Recusa(400, 'A quantidade que saiu é maior que zero.');
    const motivo = String(b.motivo ?? '').trim();
    if (motivo.length < 10) {
      return new aCasa.Recusa(400, 'Escreva o motivo (pelo menos 10 caracteres): é ele que a prestação de contas lê.');
    }
    const item = aCasa.ESTOQUE.find((x) => x.id === seg[2]);
    if (!item) return new aCasa.Recusa(404, 'Item do estoque não encontrado, ou fora do seu alcance.');
    if (item.quantidade < qtd) {
      return new aCasa.Recusa(400, `O armário registra ${item.quantidade} e a saída é de ${qtd}. `
        + 'Faça a contagem antes. Ela corrige o saldo com o motivo.');
    }
    item.quantidade -= qtd; item.atualizadoEm = new Date().toISOString();
    aCasa.MOVIMENTOS[item.id] = [{ id: aCasa.uid(), tipo, quantidade: -qtd, motivo, quando: new Date().toISOString(),
                             por: aCasa.eu.fullName }, ...(aCasa.MOVIMENTOS[item.id] ?? [])];
    return { ok: true, quantidade: item.quantidade,
             aviso: `${aCasa.SAIDAS_MOCK[tipo].split(' (')[0]} registrada, com o motivo. O armário fica com ${item.quantidade}.` };
  }

  /** `GET /medications/metrics` — da CASA, por remédio em ordem alfabética (fase 161). */
  if (rota === '/medications/metrics' && metodo === 'GET') {
    if (!['enfermagem', 'equipe_tecnica', 'lider_diurno', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'As métricas do armário são da Enfermagem, da técnica, do líder e da coordenação.');
    }
    return aCasa.metricasDoArmario();
  }
  if ((rota === '/medications/stock/report/export' || rota === '/medications/purchases/export')
      && metodo === 'POST') {
    if (!['enfermagem', 'equipe_tecnica', 'lider_diurno', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Os relatórios do armário são da Enfermagem, da técnica, do líder e da coordenação.');
    }
    if (String(b.finalidade ?? '').trim().length < 10) {
      return new aCasa.Recusa(400, 'Descreva a finalidade da exportação (mínimo 10 caracteres).');
    }
    const m = aCasa.metricasDoArmario();
    const armario = rota.includes('stock');
    const f = armario ? {
      titulo: 'Relatório do armário de medicamentos', subtitulo: `${aCasa.CASA.code} · ${aCasa.CASA.name}`,
      identificacao: [
        { rotulo: 'Doses administradas', valor: String(m.doses.administradas) },
        { rotulo: 'Itens a conferir (saldo negativo)', valor: String(m.armario.negativos) },
      ],
      secoes: [{ titulo: 'Movimentação por medicamento', tabela: {
        cabecalho: ['Medicamento', 'Entrada', 'Administrado', 'Descarte', 'Perda', 'Devolução', 'Levado pelo acolhido'],
        linhas: m.porRemedio.map((r) => [r.remedio, String(r.entrada), String(r.consumo), String(r.descarte),
          String(r.perda), String(r.devolucao), String(r.saidaComAcolhido)]) } }],
      geradoPor: aCasa.eu.fullName, cargo: cargoNoDocumento(aCasa.eu.role), assinatura: true,
      ressalva: 'Números referentes à unidade no período, sem identificação de acolhido ou de '
        + 'profissional. Itens com saldo negativo indicam medicação administrada sem entrada '
        + 'correspondente e devem ser conferidos no armário.',
    } : (() => {
      /* As mesmas linhas e contas do servidor (`exportarCompras`, fase 341): o período, o gasto
         das notas com valor, as notas sem valor, a soma dos itens e o valor de cada item. */
      const ateW = String(b.ate || aCasa.HOJE);
      const deW = String(b.de || `${ateW.slice(0, 7)}-01`);
      const br = (d: string) => d.split('-').reverse().join('/');
      const doPeriodo = aCasa.COMPRAS_MED.filter((c) => c.em >= deW && c.em <= ateW);
      const retiradas = doPeriodo.filter((c) => c.retirada);
      const notas = doPeriodo.filter((c) => !c.retirada).map((c) => {
        const comValor = (c.itensDaNota ?? []).filter((i) => i.valorUnitarioCentavos != null);
        const soma = comValor.length
          ? comValor.reduce((n, i) => n + valorDoItem(i.quantidade, i.valorUnitarioCentavos!), 0) : null;
        return { ...c, soma, diferente: soma != null && c.totalCentavos != null && soma !== c.totalCentavos };
      });
      const gasto = notas.reduce((n, c) => n + (c.totalCentavos ?? 0), 0);
      const semValor = notas.filter((c) => c.totalCentavos == null).length;
      const diferentes = notas.filter((c) => c.diferente).length;
      const semAnexo = notas.filter((c) => !c.temAnexo).length;
      return {
        titulo: 'Notas de compra de medicamentos', subtitulo: `${aCasa.CASA.code} · ${aCasa.CASA.name}`,
        identificacao: [
          { rotulo: 'Período', valor: `${br(deW)} a ${br(ateW)}` },
          { rotulo: 'Notas', valor: String(notas.length) },
          ...(retiradas.length ? [{ rotulo: 'Notas retiradas, fora do gasto', valor: String(retiradas.length) }] : []),
          { rotulo: semValor ? 'Gasto das notas com valor' : 'Gasto no período', valor: aCasa.reaisMock(gasto) },
          ...(semValor ? [{ rotulo: 'Notas sem valor lançado', valor: String(semValor) }] : []),
          ...(diferentes ? [{ rotulo: 'Notas com a soma dos itens diferente do total', valor: String(diferentes) }] : []),
          ...(semAnexo ? [{ rotulo: 'Notas sem documento anexado', valor: String(semAnexo) }] : []),
        ],
        secoes: [
          { titulo: 'Notas fiscais', tabela: {
            cabecalho: ['Data', 'Fornecedor', 'CNPJ', 'Número', 'Total', 'Soma dos itens', 'Lançada por'],
            linhas: notas.map((c) => [br(c.em), c.fornecedor ?? '—', c.cnpj ?? '—', c.nota ?? '—',
              c.totalCentavos != null ? aCasa.reaisMock(c.totalCentavos) : 'sem valor lançado',
              c.soma != null ? `${aCasa.reaisMock(c.soma)}${c.diferente ? ' (diferente do total)' : ''}` : '—',
              c.compradoPor ?? '—']) } },
          { titulo: 'Itens das notas', tabela: {
            cabecalho: ['Nota', 'Medicamento', 'Qtd.', 'Valor unit.', 'Valor do item', 'Lote', 'Validade'],
            linhas: notas.flatMap((c) => (c.itensDaNota ?? []).map((i) => [c.nota ?? '—', i.medicamento,
              `${Number(i.quantidade).toLocaleString('pt-BR')} ${i.unidade}`,
              i.valorUnitarioCentavos != null ? aCasa.reaisMock(i.valorUnitarioCentavos) : '—',
              i.valorUnitarioCentavos != null ? aCasa.reaisMock(valorDoItem(i.quantidade, i.valorUnitarioCentavos)) : '—',
              i.lote ?? '—', i.validade ? br(i.validade) : '—'])) } },
          ...(retiradas.length ? [{ titulo: 'Notas retiradas', tabela: {
            cabecalho: ['Data', 'Fornecedor', 'Número', 'Total', 'Retirada por', 'Motivo'],
            linhas: retiradas.map((c) => [br(c.em), c.fornecedor ?? '—', c.nota ?? '—',
              c.totalCentavos != null ? aCasa.reaisMock(c.totalCentavos) : 'sem valor lançado',
              `${c.retirada!.por}, ${br(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(c.retirada!.em)))}`,
              c.retirada!.motivo]) } }] : []),
        ],
        geradoPor: aCasa.eu.fullName, cargo: cargoNoDocumento(aCasa.eu.role), assinatura: true,
        ressalva: semValor
          ? 'Valores referentes às compras da unidade no período. O gasto soma apenas as notas com valor lançado.'
          : 'Valores referentes às compras da unidade no período.',
      };
    })();
    return { nomeArquivo: nomeDaFolha(f.titulo), conteudoBase64: aCasa.gerarDocx(f as any, timbreEmBytes()),
             aviso: 'Documento gerado em Word, com timbre. Exportação registrada com o seu nome, a finalidade '
               + 'e o horário. (No protótipo a imagem da nota não entra no arquivo.)' };
  }

  /** `POST /medications/stock/:id/flag-low` — estoque baixo é sinalizado à mão (§11.6). */
  if (seg[0] === 'medications' && seg[1] === 'stock' && seg[3] === 'flag-low' && metodo === 'POST') {
    const item = aCasa.ESTOQUE.find((x) => x.id === seg[2]);
    if (!item) return new aCasa.Recusa(404, 'Não encontrado.');
    if (!['enfermagem', 'equipe_tecnica', 'coordenador'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Somente Enfermagem ou equipe técnica sinalizam estoque baixo.');
    }
    item.estoqueBaixo = b.baixo !== false;
    return { ok: true, estoqueBaixo: item.estoqueBaixo };
  }

  /** `GET /nursing/panel?houseId=&date=` — todos os acolhidos, inclusive sem medicação. */
  if (rota === '/nursing/panel' && metodo === 'GET') {
    const data = String(q.get('date') ?? aCasa.HOJE);
    const acolhidos = aCasa.todosKids().map((k) => {
      const doses = aCasa.DOSES.filter((d) => d.personId === k.id);
      const pendentes = doses.filter((d) => d.pendente);
      const triagens = aCasa.TRIAGENS.filter((t) => t.personId === k.id && !t.assinada);
      return {
        acolhidoId: k.id, nome: k.nome, nomeCivil: k.civil, idade: k.idade,
        // Dois formatos, de propósito, como no servidor: o PAINEL devolve a
        // descrição crua ("Amendoim e derivados") e a tela põe o rótulo; a
        // GRADE devolve já rotulada, porque ao lado de uma dose o nome sozinho
        // se lê como o que dar. Aqui os dados nascem rotulados, então o painel
        // tira o prefixo — era o que produzia "Alergia a Alergia a Amendoim".
        alergias: aCasa.alergiasDe(k).join(', ') || null,
        restricoes: aCasa.restricoesDe(k).map((r) => r.restriction).join(' · ') || null,
        condicoes: [...(k.alerta && k.alerta.tipo === 'condicao' ? [k.alerta.descricao] : []),
          ...(k.condicoesExtras ?? []).filter((c: any) => c.kind === 'condicao').map((c: any) => String(c.description))]
          .join(' · ') || null,
        dosesPrevistas: doses.length,
        proximaDose: pendentes[0]?.horario ?? null,
        ultimaDose: doses.find((d) => !d.pendente)?.administradaEm ?? null,
        dosesPendentes: pendentes.length,
        evolucoesAguardandoTriagem: triagens.length,
        // Antes eram três valores escritos na mão, porque não havia atendimento
        // nenhum no protótipo de onde tirá-los. Agora saem da mesma lista que o
        // histórico lê — e o retorno do Bruno aparece no painel e na folha
        // dizendo a mesma coisa.
        internacaoEmAndamento: aCasa.ATENDIMENTOS.some(
          (a) => a.personId === k.id && a.tipo === 'internacao' && a.status === 'em_andamento'),
        retornoPendente: aCasa.ATENDIMENTOS
          .filter((a) => a.personId === k.id && a.status === 'retorno_pendente' && a.retornoEm)
          .map((a) => a.retornoEm!)
          .sort()[0] ?? null,
        receitaVencendo: null,
        semMedicacaoPrevista: doses.length === 0,
      };
    });
    return {
      data,
      hoje: aCasa.HOJE,
      receitaVencendoAncoradaEm: aCasa.HOJE,
      revendoOutroDia: data !== aCasa.HOJE,
      total: acolhidos.length,
      resumo: {
        comMedicacao: acolhidos.filter((a) => !a.semMedicacaoPrevista).length,
        semMedicacao: acolhidos.filter((a) => a.semMedicacaoPrevista).length,
        dosesPendentes: acolhidos.reduce((n, a) => n + a.dosesPendentes, 0),
        triagensPendentes: aCasa.TRIAGENS.filter((t) => !t.assinada).length,
        internacoes: 0,
      },
      acolhidos,
      aviso: 'Indicadores operacionais. Não constituem diagnóstico nem prioridade clínica automática.',
    };
  }

  /** `GET /nursing/triage?houseId=` — a fila do que ainda não foi assinado. */
  if (rota === '/nursing/triage' && metodo === 'GET') {
    const leTriagem = LEEM_O_SIGILO.includes(aCasa.eu.role);
    return aCasa.TRIAGENS.filter((t) => !t.assinada).map((t) => {
      const horas = Math.floor((Date.now() - new Date(t.enviadaEm).getTime()) / 3_600_000);
      /* O sigiloso, para quem não lê, só diz que existe (fase 297, como o servidor). */
      if (t.sigiloso && !leTriagem) {
        return {
          id: t.id, acolhidoId: t.personId, acolhido: aCasa.kid(t.personId)?.nome ?? '—',
          casa: 'AI3 · Casa 03', tipo: t.tipoSemDetalhe ?? 'Atendimento', quando: t.enviadaEm,
          acompanhante: t.enviadaPor,
          status: t.pedidoComplemento ? 'complemento_solicitado' : 'aguardando_triagem',
          horasNaFila: horas, foraDoPrazo: horas > 24, sigiloso: true,
        };
      }
      return {
        id: t.id, acolhidoId: t.personId, acolhido: aCasa.kid(t.personId)?.nome ?? '—',
        casa: 'AI3 · Casa 03', tipo: t.tipo, quando: t.enviadaEm,
        local: null, especialidade: null, acompanhante: t.enviadaPor,
        quemLevou: t.quemLevou ?? null,
        comportamentoAoChegar: t.comportamentoAoChegar ?? null,
        comportamentoAoSair: t.comportamentoAoSair ?? null,
        estadoRetorno: t.resumo, receita: t.receita ?? null,
        orientacoes: t.orientacoes ?? null, restricoes: null,
        prazoRetorno: null, offline: false,
        status: t.pedidoComplemento ? 'complemento_solicitado' : 'aguardando_triagem',
        pedidoComplemento: t.pedidoComplemento,
        horasNaFila: horas,
        // Prazo é acompanhamento, não punição.
        foraDoPrazo: horas > 24,
        sigiloso: !!t.sigiloso,
      };
    });
  }

  /**
   * `POST /nursing/evolutions` — quem acompanhou relata; a Enfermagem tria.
   *
   * A fila de triagem existia e não era alimentada por tela nenhuma: a criança
   * ia ao médico e o sistema não ficava sabendo.
   */
  /**
   * `GET /nursing/evolutions/options` — o tipo sai do ENUM, e as quatro opções do
   * papel (fase 140).
   *
   * **A lista aqui é a do `encounter_kind`, palavra por palavra.** A tela tinha a
   * própria e oferecia `vacina`, que o enum não tem: no servidor de verdade isso
   * era 500, e aqui o servidor de mentira nem sabia da rota. Se estas duas listas
   * divergirem de novo, o `contrato-rotas` e o teste do enum reprovam.
   */
  if ((rota === '/nursing/evolutions/options' || rota.startsWith('/nursing/evolutions/options?')) && metodo === 'GET') {
    /* Os retornos marcados da criança (1665), como o servidor. */
    const daCrianca = q.get('personId');
    const TIPO_AT: Record<string, string> = { consulta: 'Consulta', exame: 'Exame', urgencia: 'Urgência',
      emergencia: 'Emergência', internacao: 'Internação', retorno: 'Retorno', terapia: 'Terapia' };
    const retornosMarcados = !daCrianca ? undefined : aCasa.ATENDIMENTOS
      .filter((a) => a.personId === daCrianca && a.status === 'retorno_pendente' && a.retornoEm)
      .sort((x, y) => x.retornoEm!.localeCompare(y.retornoEm!))
      .map((a) => ({ id: a.id, retornoEm: a.retornoEm!, quando: a.quando,
        /* O retorno de uma consulta sigilosa não diz a especialidade nem o lugar (fase 287). */
        rotulo: a.sigiloso && !LEEM_O_SIGILO.includes(aCasa.eu.role) ? 'Retorno de um registro sigiloso'
          : [TIPO_AT[a.tipo] ?? a.tipo, a.especialidade, a.local].filter(Boolean).join(' · ') }));
    return {
      ...(retornosMarcados ? { retornosMarcados } : {}),
      tipos: [
        { cod: 'consulta', label: 'Consulta' },
        { cod: 'exame', label: 'Exame' },
        { cod: 'urgencia', label: 'Urgência' },
        { cod: 'emergencia', label: 'Emergência' },
        { cod: 'internacao', label: 'Internação' },
        { cod: 'retorno', label: 'Retorno' },
        { cod: 'terapia', label: 'Terapia' },
      ],
      comportamentos: [
        { cod: 'tranquila', label: 'Tranquila' },
        { cod: 'ansiosa_temerosa_chorosa', label: 'Ansiosa, temerosa ou chorosa' },
        { cod: 'agressiva', label: 'Agressiva' },
        { cod: 'apatica', label: 'Apática' },
      ],
      aviso: 'Como a criança estava ao chegar e ao sair é observação de dois momentos, para a '
        + 'Enfermagem comparar. Não é avaliação da criança, e não é contada em painel nenhum.',
    };
  }

  if (rota === '/nursing/evolutions' && metodo === 'POST') {
    if (!String(b.quandoAconteceu ?? '')) {
      return new aCasa.Recusa(400, 'Informe o horário real do atendimento.');
    }
    if (String(b.estadoRetorno ?? '').trim().length < 5) {
      return new aCasa.Recusa(400, 'Descreva o estado observado no retorno.');
    }
    /* O retorno que esta consulta cumpre (1665): da mesma criança e ainda pendente. */
    const cumpre = b.retornoDe ? aCasa.ATENDIMENTOS.find((a) => a.id === b.retornoDe
      && a.personId === String(b.personId ?? '') && a.status === 'retorno_pendente') : undefined;
    if (b.retornoDe && !cumpre) {
      return new aCasa.Recusa(400,
        'Esse retorno já foi registrado ou não é desta criança. Abra a folha de novo para ver os retornos marcados.');
    }
    const k = aCasa.kid(String(b.personId ?? ''));
    /* O retorno de um registro sigiloso nasce sigiloso (fase 297, como o gatilho da 1692). */
    if (cumpre?.sigiloso) b.sigiloso = true;
    const novoAt = { id: aCasa.uid(), personId: String(b.personId ?? ''), tipo: String(b.tipo ?? 'consulta'),
      quando: String(b.quandoAconteceu), local: (b.local as string) || null,
      especialidade: (b.especialidade as string) || null, profissional: null, motivo: null,
      desfecho: (b.orientacoes as string) || null,
      status: b.prazoRetorno ? 'retorno_pendente' : 'concluido', retornoEm: (b.prazoRetorno as string) || null,
      retornoFeito: false, sigiloso: b.sigiloso === true, autor: aCasa.eu.fullName, autorId: aCasa.eu.id };
    aCasa.ATENDIMENTOS.unshift(novoAt);
    if (cumpre) { cumpre.status = 'concluido'; cumpre.retornoFeito = true; }
    const TIPO: Record<string, string> = {
      consulta: 'Consulta', exame: 'Exame', urgencia: 'Urgência ou emergência',
      internacao: 'Internação', retorno: 'Retorno', vacina: 'Vacina',
    };
    aCasa.TRIAGENS = [{
      id: aCasa.uid(), personId: String(b.personId ?? ''),
      tipo: `${TIPO[String(b.tipo)] ?? 'Atendimento'}${b.especialidade ? ` de ${b.especialidade}` : ''}`,
      tipoSemDetalhe: TIPO[String(b.tipo)] ?? 'Atendimento',
      enviadaPor: aCasa.eu.fullName, enviadaEm: String(b.quandoAconteceu),
      /* Nas duas direções (regra 14): o que a tela manda, o mock guarda. */
      quemLevou: String(b.acompanhanteNome ?? '').trim() || null,
      /* Os dois momentos do papel (fase 140). */
      comportamentoAoChegar: (b.comportamentoAoChegar as string) || null,
      comportamentoAoSair: (b.comportamentoAoSair as string) || null,
      resumo: String(b.estadoRetorno),
      receita: (b.receita as string) ?? null,
      orientacoes: (b.orientacoes as string) ?? null,
      assinada: false, assinadaPor: null, complemento: null, pedidoComplemento: null,
      sigiloso: b.sigiloso === true, atId: novoAt.id, autorId: aCasa.eu.id,
    }, ...aCasa.TRIAGENS];
    if (b.sigiloso === true) {
      aCasa.SIGILO_SAUDE.push({ atId: novoAt.id, evId: aCasa.TRIAGENS[0].id, sigiloso: true, motivo: null,
                          por: aCasa.eu.fullName, em: new Date().toISOString() });
    }
    aCasa.AVISOS.unshift({ id: aCasa.uid(), titulo: 'Evolução de Saúde aguardando triagem',
      texto: `Atendimento de ${k?.nome ?? 'acolhido'} registrado por ${aCasa.eu.fullName}.`,
      prioridade: 'normal', entidade: 'health_evolution', entidadeId: 't0',
      lida: false, ciente: false, em: new Date().toISOString() });
    return { ok: true,
      aviso: 'Evolução registrada e enviada para a triagem da Enfermagem. Receita nova só '
        + 'altera a grade de medicamentos depois que a Enfermagem conferir e assinar.' };
  }

  /** `POST /nursing/evolutions/:id/triage` — assinar, ou devolver pedindo complemento. */
  if (seg[0] === 'nursing' && seg[1] === 'evolutions' && seg[3] === 'triage' && metodo === 'POST') {
    const t = aCasa.TRIAGENS.find((x) => x.id === seg[2]);
    if (!t) return new aCasa.Recusa(404, 'Evolução não encontrada.');
    if (!['enfermagem', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Somente a Enfermagem tria e assina Evoluções de Saúde. '
        + 'A coordenação acompanha e cobra a pendência.');
    }
    if (t.assinada) return new aCasa.Recusa(400, 'Esta evolução já foi triada e assinada.');
    if (b.acao === 'pedir_complemento') {
      if (!String(b.pedido ?? '').trim()) {
        return new aCasa.Recusa(400, 'Descreva o que falta para o acompanhante complementar.');
      }
      t.pedidoComplemento = String(b.pedido);
      return { ok: true, status: 'complemento_solicitado',
               aviso: 'Devolvida ao acompanhante com o pedido registrado.' };
    }
    t.assinada = true; t.assinadaPor = aCasa.eu.fullName;
    t.complemento = String(b.complemento ?? '').trim() || null;
    return { ok: true, status: 'assinada',
             aviso: 'Evolução conferida e assinada. Agora a grade de medicamentos pode ser '
               + 'atualizada, se for o caso.' };
  }

  /**
   * `GET /nursing/history/:personId` — a linha única do §7.3.
   *
   * Existia no servidor desde a fase 4 e nunca teve tela. Os rótulos vêm daqui
   * porque no servidor vêm de lá: a tela não mantém uma lista paralela.
   */
  /* Marcar ou tirar o sigilo de um registro de saúde (fase 287). */
  if (seg[0] === 'nursing' && seg[1] === 'health-records' && seg[3] === 'confidential' && metodo === 'POST') {
    const at = b.qual === 'consulta' ? aCasa.ATENDIMENTOS.find((a) => a.id === seg[2]) : undefined;
    const ev = b.qual === 'atendimento' ? aCasa.TRIAGENS.find((t) => t.id === seg[2]) : undefined;
    if (!at && !ev) return new aCasa.Recusa(404, 'Registro de saúde não encontrado, ou fora do seu alcance.');
    const parAt = at ?? aCasa.ATENDIMENTOS.find((a) => a.id === ev?.atId);
    const parEv = ev ?? aCasa.TRIAGENS.find((t) => t.atId === at?.id);
    const atual = !!(at?.sigiloso ?? ev?.sigiloso);
    const autorId = at?.autorId ?? ev?.autorId;
    const motivo = String(b.motivo ?? '').trim();
    if (b.sigiloso === true) {
      if (atual) return new aCasa.Recusa(400, 'Este registro já é sigiloso.');
      if (!(MARCAM_O_SIGILO.includes(aCasa.eu.role) || autorId === aCasa.eu.id)) {
        return new aCasa.Recusa(403, 'Marca como sigiloso quem registrou, a Enfermagem, a técnica ou a coordenação.');
      }
    } else {
      if (!atual) return new aCasa.Recusa(400, 'Este registro não é sigiloso.');
      if (!TIRAM_O_SIGILO.includes(aCasa.eu.role)) {
        return new aCasa.Recusa(403, 'Quem tira o sigilo é a equipe técnica ou a coordenação, com o motivo.');
      }
      if (motivo.length < 5) return new aCasa.Recusa(400, 'Escreva o motivo de tirar o sigilo.');
    }
    if (parAt) parAt.sigiloso = b.sigiloso === true;
    if (parEv) parEv.sigiloso = b.sigiloso === true;
    aCasa.SIGILO_SAUDE.push({ atId: parAt?.id ?? null, evId: parEv?.id ?? null, sigiloso: b.sigiloso === true,
                        motivo: motivo || null, por: aCasa.eu.fullName, em: new Date().toISOString() });
    return { ok: true, aviso: b.sigiloso === true
      ? 'Registro marcado como sigiloso. O conteúdo fica para a Enfermagem, a técnica e a coordenação.'
      : 'O sigilo saiu deste registro, com o seu nome e o motivo.' };
  }
  if (seg[0] === 'nursing' && seg[1] === 'history' && seg.length === 3 && metodo === 'GET') {
    const pid = seg[2];
    const TIPO: Record<string, string> = {
      consulta: 'Consulta', exame: 'Exame', urgencia: 'Urgência', emergencia: 'Emergência',
      internacao: 'Internação', retorno: 'Retorno', terapia: 'Terapia',
    };
    const EST_AT: Record<string, string> = {
      em_andamento: 'Em andamento', concluido: 'Concluído', retorno_pendente: 'Retorno marcado',
    };
    const EST_EV: Record<string, string> = {
      aguardando_triagem: 'Aguardando triagem da Enfermagem',
      complemento_solicitado: 'Devolvida para complemento',
      assinada: 'Conferida e assinada',
    };
    const EST_DOSE: Record<string, string> = {
      aguardando_confirmacao: 'Aguardando confirmação',
      administrado_no_horario: 'Administrado no horário',
      administrado_com_atraso: 'Dada fora do horário previsto',
      recusado: 'Recusado pelo acolhido', nao_administrado: 'Não administrado',
      indisponivel: 'Medicamento indisponível',
      suspenso_conforme_orientacao: 'Suspenso conforme orientação',
      acolhido_ausente: 'Acolhido ausente', incidente: 'Incidente registrado',
    };
    /* O sigilo por registro (fase 287), com a regra do servidor. */
    const le = LEEM_O_SIGILO.includes(aCasa.eu.role);
    const doSigilo = (campo: 'atId' | 'evId', id: string) => le
      ? aCasa.SIGILO_SAUDE.filter((m) => m[campo] === id).map(({ sigiloso, motivo, por, em }) => ({ sigiloso, motivo, por, em }))
      : [];
    const sigiloDe = (sig: boolean, autorId?: string) => ({
      sigiloso: sig,
      podeMarcar: !sig && (MARCAM_O_SIGILO.includes(aCasa.eu.role) || autorId === aCasa.eu.id),
      podeTirar: sig && TIRAM_O_SIGILO.includes(aCasa.eu.role),
    });
    const atendimentos = aCasa.ATENDIMENTOS
      .filter((a) => a.personId === pid)
      .sort((a, x) => (a.quando < x.quando ? 1 : -1))
      .map((a) => a.sigiloso && !le ? {
        id: a.id, tipo: a.tipo, tipoRotulo: TIPO[a.tipo] ?? a.tipo, quando: a.quando, por: a.autor ?? null,
        local: null, especialidade: null, profissional: null, motivo: null, desfecho: null,
        status: null, statusRotulo: null, retornoEm: null, retornoVencido: false,
        conteudoOculto: true, historicoDoSigilo: [], ...sigiloDe(true, a.autorId),
      } : ({
        por: a.autor ?? null, historicoDoSigilo: doSigilo('atId', a.id), ...sigiloDe(!!a.sigiloso, a.autorId),
        id: a.id, tipo: a.tipo, tipoRotulo: TIPO[a.tipo] ?? a.tipo, quando: a.quando,
        local: a.local, especialidade: a.especialidade, profissional: a.profissional,
        motivo: a.motivo, desfecho: a.desfecho,
        status: a.status, statusRotulo: a.retornoFeito ? 'Retorno feito' : (EST_AT[a.status] ?? a.status),
        retornoEm: a.retornoEm,
        // A data que já passou não é histórico: é pendência, e vem escrita.
        retornoVencido: a.status === 'retorno_pendente'
          && a.retornoEm != null && a.retornoEm < aCasa.HOJE,
      }));
    const evolucoes = aCasa.TRIAGENS.filter((t) => t.personId === pid).map((t) => t.sigiloso && !le ? {
      id: t.id, tipoRotulo: t.tipoSemDetalhe ?? 'Atendimento', quando: t.enviadaEm, acompanhante: t.enviadaPor,
      estadoRetorno: null, orientacoes: null, quemLevou: null, comportamentoAoChegar: null,
      comportamentoAoSair: null, status: null, statusRotulo: null, complementoEnfermagem: null,
      conteudoOculto: true, historicoDoSigilo: [], ...sigiloDe(true, t.autorId),
    } : ({
      historicoDoSigilo: doSigilo('evId', t.id), ...sigiloDe(!!t.sigiloso, t.autorId),
      id: t.id, tipoRotulo: t.tipo, quando: t.enviadaEm,
      estadoRetorno: t.resumo, orientacoes: null, acompanhante: t.enviadaPor,
      quemLevou: t.quemLevou ?? null,
      comportamentoAoChegar: t.comportamentoAoChegar ?? null,
      comportamentoAoSair: t.comportamentoAoSair ?? null,
      status: t.assinada ? 'assinada'
        : t.pedidoComplemento ? 'complemento_solicitado' : 'aguardando_triagem',
      statusRotulo: EST_EV[t.assinada ? 'assinada'
        : t.pedidoComplemento ? 'complemento_solicitado' : 'aguardando_triagem'],
      complementoEnfermagem: t.complemento,
    }));
    const administracoes = aCasa.DOSES.filter((d) => d.personId === pid && !d.pendente).map((d) => ({
      previsto: d.horario, estado: d.estado, estadoRotulo: EST_DOSE[d.estado] ?? d.rotulo,
      realizado: d.administradaEm, medicamento: d.medicamento, dose: d.dose,
      por: d.confirmadaPor, observacao: d.observacao,
    }));
    return {
      atendimentos, evolucoes, administracoes,
      pendencias: {
        retornosVencidos: atendimentos.filter((a) => a.retornoVencido).length,
        retornosMarcados: atendimentos.filter(
          (a) => a.status === 'retorno_pendente' && !a.retornoVencido).length,
        internacaoEmAndamento: atendimentos.some(
          (a) => a.tipo === 'internacao' && a.status === 'em_andamento'),
        evolucoesAguardandoTriagem: evolucoes.filter((e) => e.status !== 'assinada').length,
      },
      aviso: 'O histórico é a linha única do acolhido: atendimento, evolução de quem '
        + 'acompanhou e dose administrada, na ordem em que aconteceram. Ele não resume, '
        + 'não conclui e não ordena por gravidade — quem lê é quem interpreta.',
    };
  }

  /** `GET /nursing/summary/:personId/issues` — o que já saiu, e para quê. */
  if (seg[0] === 'nursing' && seg[1] === 'summary' && seg[3] === 'issues' && metodo === 'GET') {
    return aCasa.RESUMOS.filter((r) => r.personId === seg[2])
      .sort((a, b2) => (a.em < b2.em ? 1 : -1))
      .map((r) => ({
        id: r.id, finalidade: r.finalidade, geradoEm: r.em,
        baixadoEm: r.baixadoEm ?? null, versaoOffline: r.offline ?? false, por: r.por,
      }));
  }

  /** `POST /nursing/summary/issues/:id/download` — quem retirou o papel, e quando. */
  if (seg[0] === 'nursing' && seg[1] === 'summary' && seg[2] === 'issues'
      && seg[4] === 'download' && metodo === 'POST') {
    const r = aCasa.RESUMOS.find((x) => x.id === seg[3]);
    if (!r) return new aCasa.Recusa(404, 'Emissão não encontrada.');
    r.baixadoEm = new Date().toISOString();
    return { ok: true };
  }

  /** `POST /nursing/summary/:personId` — emissão com finalidade registrada (§7.4). */
  if (seg[0] === 'nursing' && seg[1] === 'summary' && seg.length === 3 && metodo === 'POST') {
    if (!['enfermagem', 'equipe_tecnica', 'coordenador', 'gestor_geral'].includes(aCasa.eu.role)) {
      return new aCasa.Recusa(403, 'Seu cargo não emite Resumo de Saúde.');
    }
    if (!aCasa.FINALIDADES_RESUMO.includes(String(b.finalidade ?? ''))) {
      return new aCasa.Recusa(400, `Informe a finalidade da emissão: ${aCasa.FINALIDADES_RESUMO.join(', ')}.`);
    }
    aCasa.RESUMOS.push({ id: aCasa.uid(), personId: seg[2], finalidade: String(b.finalidade),
      por: aCasa.eu.fullName, em: new Date().toISOString() });
    return { ok: true, aviso: 'Resumo de Saúde gerado com o mínimo necessário: identificação, '
      + 'alergias, restrições, condições relevantes, medicamentos ativos e atendimentos '
      + 'recentes. Sem dados bancários, conteúdo judicial nem narrativas. A finalidade e o '
      + 'download ficaram registrados com o seu nome.' };
  }
  return SEGUE;
}
