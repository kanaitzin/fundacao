/**
 * AS RESPOSTAS QUE LEEM, SEM MODELO (fase 333, pedido do dono em 02/12: *faz tudo o que
 * apontou*; o caminho está em `docs/historico/a-acolhe-e-o-que-nao-procuramos-02-12.md`).
 *
 * O 1.0 começa sem o modelo de IA, e sem ele a Acolhe+AI só levava à tela: *tem dose
 * atrasada?* abria a Saúde, sem resposta. Aqui ficam as perguntas de todo dia que ela
 * responde lendo o sistema, sem modelo e sem custo:
 *
 *  - pelas MESMAS rotas que as telas já usam, e com a sessão de quem pergunta: o que o
 *    cargo não lê, ela não lê (a regra 5, por construção, como as ferramentas da 192);
 *  - numa frase fixa, que diz o que o registro diz, sem interpretar nem concluir, com o
 *    nome da criança escrito e o link da tela onde está o resto;
 *  - sem comparar crianças nem contar por criança: as listas saem na ordem do registro.
 *
 * Este arquivo não importa nada e não chama a rede: diz que pergunta é, que rotas ler e
 * como escrever a resposta com o que voltou. Quem lê é o `acolhe.tsx`, pelo `api()`. A
 * suíte `a-acolhe-le-o-sistema` passa as respostas do servidor de verdade por aqui, para o
 * nome de um campo nunca mudar de um lado só (a lição da Transferência, fase 331).
 */

export type PerguntaQueLe =
  | 'quem_na_casa' | 'quem_fora' | 'doses' | 'pendente' | 'plantao' | 'compromissos' | 'alergias';

export interface CriancaQueLe { id: string; nome: string }

const sem = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Pedido de criar ou registrar não é pergunta: vai para o formulário, como sempre. */
const QUER_REGISTRAR = /\b(marcar|marca|criar|cria|cadastrar|cadastra|registrar|registra|lancar|lanca|anotar|anota|incluir|inclui|acrescentar|acrescenta|agendar|agenda uma|preencher|mudar|muda|trocar|troca|corrigir|corrige|tirar|tira)\b/;

const PERGUNTAS: [PerguntaQueLe, RegExp][] = [
  ['doses', /\b(dose|doses|remedio|remedios|medicacao|medicacoes|medicamento|medicamentos)\b.{0,40}\b(atrasad\w*|pendent\w*|agora|proxima hora|faltando|passou|passaram|sem confirma\w*|para dar|pra dar)\b|\btem (alguma |algum )?(dose|remedio|medicacao)\b.{0,20}\b(atrasad\w*|pendent\w*|para dar|pra dar|agora)\b|\bquem (toma|tem que tomar|precisa tomar|vai tomar) (remedio|medicacao|dose)\b/],
  ['quem_fora', /\bquem (esta|ta|estao|tao) (fora|com a familia|no hospital|internad\w*)\b|\bquem saiu\b|\bquem nao esta (na|em) casa\b|\bquem (esta|ta) fora de casa\b/],
  ['quem_na_casa', /\bquem (esta|ta|estao|tao) (aqui )?(na|em) casa\b|\bquantas (criancas|meninas|meninos|acolhidas)\b|\bquantos (acolhidos|meninos)\b|\bquem (esta|ta) aqui hoje\b|\bquem mora (aqui|na casa)\b/],
  ['plantao', /\bquem (esta|ta|estao|tao) (de plantao|na escala|trabalhando)\b|\bquem (trabalha|vem|entra|fica) (hoje|agora|a noite|de noite|no plantao)\b|\bquem e o lider (do plantao|do turno|de hoje|de agora)\b|\bquem (e|esta) (no|do) plantao\b/],
  ['pendente', /\bo que (esta|ta|ficou|ainda esta|ainda ta) pendente\b|\bo que (ainda )?(falta|resta) (fazer|no turno|no plantao|hoje)\b|\bpendencias? (do|deste|desse|de hoje|no) ?(turno|plantao|dia)?\b|\btem (algo|alguma coisa) pendente\b/],
  ['alergias', /\b(alergi\w*|alergic\w*|restricao alimentar|restricoes|restricao|nao pode comer|nao come)\b/],
  ['compromissos', /\b(compromisso\w*|consulta\w*|audiencia\w*|dentista|medico|terapia|fono|psicolog\w*)\b/],
];

/** Precisa de uma criança nomeada para responder. */
export const PRECISA_DA_CRIANCA: ReadonlySet<PerguntaQueLe> = new Set(['compromissos', 'alergias']);

/**
 * Que pergunta é, ou nada. Só pergunta de fato: pedido de registrar (*cadastrar a alergia da
 * Alice*, *marcar consulta*) segue o caminho de sempre, que abre o formulário.
 */
export function perguntaQueLe(texto: string): PerguntaQueLe | null {
  const t = sem(texto);
  if (QUER_REGISTRAR.test(t)) return null;
  for (const [tipo, re] of PERGUNTAS) {
    if (!re.test(t)) continue;
    /* A criança e o assunto bastam só em pergunta: "a Alice tem alergia?", "quando é a
       consulta do Bruno?". Frase de relato ("a Alice foi ao dentista") não é pergunta. */
    if (PRECISA_DA_CRIANCA.has(tipo)
        && !(/\?/.test(texto) || /^(o que|qual|quais|quando|tem|que|sera)\b/.test(t)
             || /\b(tem|tera|vai ter)\b.{0,30}\b(alergi|consulta|compromisso|audiencia|dentista|restric)/.test(t))) continue;
    return tipo;
  }
  return null;
}

/** A criança nomeada, entre as da casa aberta (o primeiro nome basta). */
export function criancaDaPergunta(texto: string, lista: CriancaQueLe[]): CriancaQueLe[] {
  const palavras = new Set(sem(texto).split(/[^a-z0-9]+/).filter(Boolean));
  const achadas = lista.map((c) => {
    const partes = sem(c.nome).split(/[^a-z0-9]+/).filter((w) => w.length >= 3);
    return partes.length && palavras.has(partes[0]) ? { c, pontos: partes.filter((w) => palavras.has(w)).length } : null;
  }).filter((x): x is { c: CriancaQueLe; pontos: number } => !!x);
  const melhor = Math.max(0, ...achadas.map((x) => x.pontos));
  return achadas.filter((x) => x.pontos === melhor).map((x) => x.c);
}

export interface ContextoQueLe {
  casaId: string;
  /** AAAA-MM-DD na instituição. */
  hoje: string;
  /** A data do plantão de agora: antes das 08h, o noturno começou ontem. */
  diaDoPlantao: string;
  turnoDeAgora: 'diurno' | 'noturno';
  agora: number;
  crianca?: CriancaQueLe;
}

const somaDias = (iso: string, n: number) => {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** As rotas GET que a resposta lê, as mesmas das telas. */
export function rotasDaPergunta(p: PerguntaQueLe, c: ContextoQueLe): string[] {
  switch (p) {
    case 'quem_na_casa':
    case 'quem_fora':
      return [`/people?houseId=${c.casaId}`, `/people/family-stays?houseId=${c.casaId}`];
    case 'doses': return [`/medications?houseId=${c.casaId}`];
    case 'pendente': return [`/timeline?houseId=${c.casaId}`];
    case 'plantao': return [`/escala?houseId=${c.casaId}&de=${c.diaDoPlantao}&ate=${c.diaDoPlantao}`];
    case 'compromissos': return c.crianca
      ? [`/activities/agenda?houseId=${c.casaId}&de=${c.hoje}&ate=${somaDias(c.hoje, 30)}&personId=${c.crianca.id}`] : [];
    case 'alergias': return c.crianca ? [`/people/${c.crianca.id}`] : [];
  }
}

/**
 * As telas onde está o resto, na ordem de preferência: o link vai à primeira que o cargo
 * abre (a educadora não tem a Saúde, e dá a dose pelo Dia). Sem nenhuma, a Acolhe+AI não
 * responde por aqui, e o caminho de sempre diz onde fica.
 */
export const TELAS_DA_PERGUNTA: Record<PerguntaQueLe, { chave: string; titulo: string }[]> = {
  quem_na_casa: [{ chave: 'acolhidos', titulo: 'Abrir os Acolhidos' }],
  quem_fora: [{ chave: 'acolhidos', titulo: 'Abrir os Acolhidos' }],
  doses: [{ chave: 'saude', titulo: 'Abrir a Saúde' }, { chave: 'dia', titulo: 'Abrir O Dia da Casa' }],
  pendente: [{ chave: 'dia', titulo: 'Abrir O Dia da Casa' }],
  plantao: [{ chave: 'escala', titulo: 'Abrir a escala' }],
  compromissos: [{ chave: 'agenda', titulo: 'Abrir a Agenda' }, { chave: 'acolhidos', titulo: 'Abrir os Acolhidos' }],
  alergias: [{ chave: 'acolhidos', titulo: 'Abrir os Acolhidos' }],
};

/** Junta nomes numa frase: "Alice", "Alice e Bruno", "Alice, Bruno e Lara". */
export function juntar(nomes: string[], entre = ', '): string {
  if (nomes.length <= 1) return nomes[0] ?? '';
  return `${nomes.slice(0, -1).join(entre)}${entre === ', ' ? ' e ' : '; e '}${nomes[nomes.length - 1]}`;
}

const horaDe = (iso: string) => new Intl.DateTimeFormat('pt-BR',
  { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
const diaDe = (iso: string) => {
  const [, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}`;
};

/** O que voltou de cada rota: o corpo, ou a recusa (o status). */
export type Lido = { ok: true; corpo: any } | { ok: false; status: number };

/** O que já terminou na linha do dia: o Dia da Casa lê a mesma lista. */
export const FINALIZADOS_DO_DIA: ReadonlySet<string> = new Set([
  'Concluída no horário', 'Concluída com atraso', 'Reagendada', 'Cancelada externamente',
  'Recusada pelo acolhido', 'Não realizada — saúde', 'Não realizada — ausência profissional',
  'Não realizada — transporte', 'Não realizada — decisão institucional', 'Não aplicável',
]);

/**
 * A frase, com o que as rotas devolveram. Escreve como colega, sem lista nem travessão:
 * diz o que está registrado e onde está o resto.
 */
export function respostaQueLe(p: PerguntaQueLe, lidos: Lido[], c: ContextoQueLe): string {
  /* A lista das crianças é o que importa na pergunta de quem está na casa; a das saídas com
     a família só completa. Nas outras, qualquer recusa responde pela recusa. */
  const essenciais = p === 'quem_na_casa' || p === 'quem_fora' ? lidos.slice(0, 1) : lidos;
  const recusa = essenciais.find((l) => !l.ok) as { ok: false; status: number } | undefined;
  if (recusa || !lidos.length) {
    return recusa && (recusa.status === 403 || recusa.status === 404)
      ? 'Isso o seu cargo não abre por aqui. Quem lê é a equipe da casa que cuida desse registro.'
      : 'Não consegui ler isso agora. Tente de novo daqui a pouco, ou abra a tela.';
  }
  const corpo = (i: number) => (lidos[i] && lidos[i].ok ? (lidos[i] as { corpo: any }).corpo : null);

  if (p === 'quem_na_casa' || p === 'quem_fora') {
    const lista: { nome: string; noHospital?: string }[] = Array.isArray(corpo(0)) ? corpo(0) : [];
    const fora: { quem: string; comQuem: string; saiuEm: string; retornoPrevisto: string }[] =
      Array.isArray(corpo(1)) ? corpo(1) : [];
    const noHospital = lista.filter((x) => x.noHospital);
    const comAFamilia = fora.map((f) => `${f.quem}, com ${f.comQuem}, volta ${diaDe(f.retornoPrevisto)}`);
    const foraDaCasa = [
      ...noHospital.map((x) => `${x.nome}, no ${x.noHospital}`),
      ...comAFamilia,
    ];
    if (p === 'quem_fora') {
      if (!foraDaCasa.length) return 'Pelo registro, nenhuma criança está internada nem com a família agora. A saída pelo portão, para a escola ou um passeio, está na Portaria.';
      return `Pelo registro, ${foraDaCasa.length === 1 ? 'está fora da casa' : 'estão fora da casa'} ${juntar(foraDaCasa)}. A saída pelo portão, para a escola ou um passeio, está na Portaria.`;
    }
    const foraNomes = new Set([...noHospital.map((x) => x.nome), ...fora.map((f) => f.quem)]);
    const naCasa = lista.filter((x) => !foraNomes.has(x.nome)).map((x) => x.nome);
    if (!lista.length) return 'Pelo registro, a casa não tem nenhuma criança acolhida agora.';
    const frase = `A casa tem ${lista.length} ${lista.length === 1 ? 'criança acolhida' : 'crianças acolhidas'}`;
    const aqui = naCasa.length ? `. Na casa estão ${juntar(naCasa)}` : '';
    const longe = foraDaCasa.length ? `. Fora da casa, ${juntar(foraDaCasa)}` : '';
    return `${frase}${aqui}${longe}. A saída pelo portão, para a escola ou um passeio, não entra nesta conta.`;
  }

  if (p === 'doses') {
    const doses: { horario: string; acolhido: { nome: string }; medicamento: string; dose: string; pendente: boolean }[] =
      Array.isArray(corpo(0)) ? corpo(0) : [];
    const umaHora = c.agora + 60 * 60 * 1000;
    const passaram = doses.filter((d) => d.pendente && new Date(d.horario).getTime() < c.agora);
    const vem = doses.filter((d) => d.pendente && new Date(d.horario).getTime() >= c.agora
      && new Date(d.horario).getTime() <= umaHora);
    const descreve = (d: typeof doses[number]) => `${d.medicamento}${d.dose ? ` ${d.dose}` : ''} de ${d.acolhido.nome} às ${horaDe(d.horario)}`;
    const partes: string[] = [];
    if (passaram.length) partes.push(`${passaram.length === 1 ? 'Passou da hora sem confirmação' : 'Passaram da hora sem confirmação'}: ${juntar(passaram.map(descreve), '; ')}`);
    if (vem.length) partes.push(`${passaram.length ? 'E na' : 'Na'} próxima hora ${vem.length === 1 ? 'vem' : 'vêm'}: ${juntar(vem.map(descreve), '; ')}`);
    if (!partes.length) return 'Pelo registro de hoje, nenhuma dose passou da hora sem confirmação, e nenhuma está marcada para a próxima hora.';
    return `${partes.join('. ')}. Antes de dar, confira a dose e a alergia na tela.`;
  }

  if (p === 'pendente') {
    const eventos: { at: string; title: string; personName: string | null; feito?: boolean; state: string }[] =
      Array.isArray(corpo(0)?.eventos) ? corpo(0).eventos : [];
    const pendentes = eventos.filter((e) => !e.feito && !FINALIZADOS_DO_DIA.has(e.state))
      .sort((a, b) => a.at.localeCompare(b.at));
    if (!pendentes.length) return 'Pelo registro de hoje, nada está pendente na casa agora.';
    const passou = pendentes.filter((e) => new Date(e.at).getTime() < c.agora);
    const lista = passou.length ? passou : pendentes;
    const mostra = lista.slice(0, 5)
      .map((e) => `${e.title}${e.personName ? ` de ${e.personName}` : ''} às ${horaDe(e.at)}`);
    const resto = lista.length - mostra.length;
    const comeco = passou.length
      ? (passou.length === 1 ? 'Um registro de hoje passou da hora e ainda espera alguém'
        : `${passou.length} registros de hoje passaram da hora e ainda esperam alguém`)
      : (pendentes.length === 1 ? 'Um registro de hoje ainda espera alguém'
        : `${pendentes.length} registros de hoje ainda esperam alguém`);
    return `${comeco}: ${juntar(mostra, '; ')}${resto > 0 ? `, e mais ${resto} em Pendentes, no Dia` : ''}.`;
  }

  if (p === 'plantao') {
    const dia: { diurno: { quem: string; cargo: string | null }[]; noturno: { quem: string; cargo: string | null }[] } | undefined =
      corpo(0)?.dias?.[0];
    const quem = (dia?.[c.turnoDeAgora] ?? []).map((x) => x.quem);
    const turno = c.turnoDeAgora === 'diurno' ? 'diurno' : 'noturno';
    if (!quem.length) return `A escala não tem ninguém lançado no plantão ${turno} de agora. Quem monta a escala é a coordenação, a técnica e o Líder Diurno.`;
    return `No plantão ${turno} de agora, a escala tem ${juntar(quem)}.`;
  }

  if (p === 'compromissos') {
    const nome = c.crianca?.nome ?? 'a criança';
    const lista: { em: string; hora: string; titulo: string; local: string | null; desmarcada?: boolean; coletivo?: boolean }[] =
      Array.isArray(corpo(0)) ? corpo(0).filter((x: any) => !x.coletivo && !x.desmarcada) : [];
    if (!lista.length) return `Nos próximos trinta dias, a agenda não tem compromisso marcado para ${nome}.`;
    const proximos = lista.slice(0, 3).map((x) => `${x.titulo} em ${diaDe(x.em)}${x.hora ? ` às ${x.hora.slice(0, 5)}` : ''}${x.local ? `, em ${x.local}` : ''}`);
    const resto = lista.length - proximos.length;
    return `Os próximos compromissos de ${nome} na agenda: ${juntar(proximos)}${resto > 0 ? `, e mais ${resto} nos próximos trinta dias` : ''}.`;
  }

  /* alergias */
  const perfil = corpo(0) ?? {};
  const nome = perfil.nome ?? c.crianca?.nome ?? 'a criança';
  const condicoes: { rotulo: string; description: string; kind: string }[] = Array.isArray(perfil.condicoesSaude) ? perfil.condicoesSaude : [];
  /* A descrição às vezes já começa pelo nome ("Alergia a amendoim"): não repete. */
  const semOComeco = (d: string, re: RegExp) => d.replace(re, '').trim();
  const alergias = condicoes.filter((x) => x.kind === 'alergia').map((x) => semOComeco(x.description, /^alergi\w*\s+(a|ao|à|aos|às)?\s*/i));
  const intolerancias = condicoes.filter((x) => x.kind === 'intolerancia').map((x) => semOComeco(x.description, /^intoler\S*\s+(a|ao|à|aos|às)?\s*/i));
  const restricoes: { restriction: string }[] = Array.isArray(perfil.restricoesAlimentares) ? perfil.restricoesAlimentares : [];
  const tem: string[] = [];
  if (alergias.length) tem.push(`alergia a ${juntar(alergias)}`);
  if (intolerancias.length) tem.push(`intolerância a ${juntar(intolerancias)}`);
  if (restricoes.length) tem.push(`a restrição alimentar ${juntar(restricoes.map((r) => r.restriction))}`);
  const comeco = tem.length
    ? `No perfil de ${nome} está registrado ${juntar(tem)}`
    : `No perfil de ${nome} não há alergia, intolerância nem restrição alimentar registrada`;
  return `${comeco}. Na dúvida, confira com a Enfermagem antes de dar remédio ou comida nova.`;
}
