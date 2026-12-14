/** O que as abas do perfil e a lista dos acolhidos usam juntas: os tipos, os cargos e os pedaços de tela (fase 381). */
import { useState } from 'react';
/** O dia de hoje em Porto Alegre, AAAA-MM-DD, como o Cadastro faz. */
export const hojeAqui = () => new Intl.DateTimeFormat('en-CA',
  { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

export interface Resumo {
  id: string; nome: string; idade: number;
  /** O hospital, quando ela está internada. O motivo não vem — e não deve. */
  noHospital?: string;
  /** Se há foto de identificação (fase 198): a lista mostra o rosto. */
  temFoto?: boolean;
  alertasEssenciais: number; restricoesAlimentares: number;
}
interface Condicao {
  id: string; kind: string; description: string; rotulo: string; severity: string | null;
  essential_alert: boolean; source: string | null; review_on: string | null;
  /** O laudo e a receita ligados a este registro (fase 217). */
  documentos?: DocDoRegistro[];
}
interface Restricao {
  id: string; restriction: string; substitution: string | null; guidance: string | null;
  documentos?: DocDoRegistro[];
}
interface DocDoRegistro { id: string; titulo: string; anexadoEm: string; conferido: boolean }
interface Doc {
  id: string; category: string; title: string; issued_on: string | null; valid_until: string | null;
}
export interface Contato {
  id: string; nome: string; vinculo: string; vinculoRotulo: string;
  telefone: string | null; observacao: string | null;
  restrito: boolean; motivoDaRestricao: string | null;
  ativo: boolean; motivoDoEncerramento: string | null;
  /* A portaria (fase 92). CPF inteiro só para quem escreve no cadastro. */
  cpf?: string | null; autorizadoAVisitar?: boolean;
  /* Fase 160: o RG (inteiro só para quem escreve), o nome social, e a validade. */
  rg?: string | null; nomeSocial?: string | null;
  autorizacao?: { por: string; em: string } | null; temFoto?: boolean;
  /* QUANDO ele pode vir (1500) — o servidor manda os dias já escritos em
     português, porque quem lê isto no celular não conta números da semana. */
  visita?: { dias: number[] | null; diasEscritos: string | null;
             de: string | null; ate: string | null;
             observacao: string | null; combinado: boolean;
             validoDe?: string | null; validoAte?: string | null } | null;
  /* Quem não pode entrar (fase 356): o motivo só chega à técnica, à coordenação e à gestão. */
  naoPodeEntrar?: { ate: string | null; desde: string; por: string | null; motivo: string | null } | null;
  podeMarcarQueNaoEntra?: boolean;
}
export interface PerfilDaCrianca {
  id: string; nome: string; nomeCivil: string; idade: number; nascimento: string;
  /** O que não se aplica no cadastro (fase 330), com o porquê e quem disse. */
  naoSeAplica?: { item: string; motivo: string; por: string | null; em: string }[];
  cpfPendente: boolean; idProvisorio: string | null;
  casaAtual: { id: string; codigo: string; nome: string; desde: string } | null;
  noAcervo: boolean;
  alertasEssenciais: { tipo: string; descricao: string; gravidade: string | null }[];
  condicoesSaude: Condicao[];
  restricoesAlimentares: Restricao[];
  cuidadosEssenciais: string | null;
  escola: { nome: string | null; serie: string | null; turno: string | null; endereco: string | null } | null;
  equipeReferencia: string | null;
  /** Só vem para quem pode escrevê-las (§6.2) — o educador não as recebe. */
  observacoes?: string | null;
  /* Os campos que vieram da lista que a equipe técnica mantinha à mão. */
  rg: string | null;
  cns: string | null;
  filiacao: string | null;
  /* Pedidos no cadastro desde a fase 40, lidos por nada até a 116. */
  identificacaoComplementar: {
    genero: string | null; raca: string | null; naturalidade: string | null;
    nis: string | null; registroCivil: string | null;
  };
  /* O servidor mandava desde a fase 0 e a tela não tinha o campo (fase 116). */
  episodios: { number: number; started_at: string; ended_at: string | null;
               end_reason: string | null; status: string }[];
  foto: { rota: string; em: string } | null;
  contatos: Contato[];
  /* O que a coordenação desligou para o plantão (fase 93). */
  camposDesligados?: { code: string; rotulo: string; motivo: string; por: string; em: string }[];
  documentos: Doc[];
  documentosRestritos: number;
  memorias: { id: string; event_type: string; happened_on: string; description: string; por?: string | null }[];
}
/** Quem já esteve nesta casa e não está mais (§15.2). */
export interface NoAcervo {
  id: string; nome: string; idade: number;
  saiuEm: string | null; motivoDaSaida: string | null; episodios: number;
}
export interface Acervo { aviso: string; pessoas: NoAcervo[] }
/**
 * COMO ELA CHEGOU — a ficha de entrada (§6.1).
 *
 * `admission_record` nasceu na migração 0480, tem rota de leitura desde
 * então, e **nenhuma tela a chamava**: o que se preenchia no cadastro só
 * reaparecia dentro de um relatório gerado meses depois (fase 116).
 */
export interface Acolhimento {
  ingressoEm: string; conduzidoPor: string | null; municipioOrigem: string | null;
  acolhimentoAnterior: string | null; irmaos: string | null;
  referenciaFamiliar: string | null; chegada: string | null;
  acimaDoLimite: boolean; justificativaLimite: string | null;
  /** Só para quem abre a área restrita — pode carregar a razão da retirada. */
  motivoProvisorio?: string | null;
  cadastradoPor: string | null; cadastradoEm: string | null;
}
export interface Judicial {
  motivo: string; detalhe: string | null; medida: string; orgao: string;
  vara: string | null; processo: string | null; guia: string | null;
  guiaEm: string | null; determinadoEm: string | null; situacao: string | null;
  observacoes: string | null;
}

/**
 * Uma correção de cadastro (§6.2).
 *
 * Ela é do CASO, e não da auditoria: quem cuida da criança precisa poder ler,
 * no perfil, que o nome mudou em março e por quê — sem pedir a ninguém e sem
 * entrar numa área restrita.
 */
export interface Correcao {
  id: string; campo: string; antes: string | null; depois: string | null;
  motivo: string; por: string; quando: string;
}

/**
 * Uma alteração dos campos descritivos do perfil (§6.4, migração 0850).
 *
 * Irmã da correção, e diferente dela: aqui não há motivo escrito, porque
 * atualizar a série escolar em fevereiro é atualizar, não corrigir. O que se
 * guarda é o RASTRO — o texto que estava, o que passou a estar, quem e quando.
 */
export interface Alteracao {
  id: string; campo: string; antes: string | null; depois: string | null;
  por: string; quando: string;
}

/** Quem tem a área restrita do §13.1. O menu não oferece o que o cargo não faz. */
export const VE_JUDICIAL = ['equipe_tecnica', 'coordenador', 'gestor_geral'];
/** Quem cadastra (§6.1) — a mesma regra que o banco aplica no comando. */
export const QUEM_CADASTRA = ['equipe_tecnica', 'coordenador', 'gestor_geral'];
/** Quem cadastra esquema de medicamento: os mesmos da tela Saúde (fase 351, decisão do dono em 05/12). */
export const CADASTRA_ESQUEMA = ['enfermagem', 'coordenador', 'equipe_tecnica'];
export const REGISTRA_SAIDA = ['equipe_tecnica', 'coordenador', 'gestor_geral'];

/**
 * Motivos de saída que a casa usa. O servidor recebe TEXTO LIVRE, e é por isso
 * que estes botões apenas PREENCHEM o campo — quem registra continua podendo
 * escrever o que aconteceu com as palavras dela. Uma lista fechada aqui viraria
 * um contrato que o servidor não tem, e a primeira saída fora da lista seria
 * registrada errada só para caber num botão.
 */
export const MOTIVOS_DE_SAIDA = [
  'Reintegração familiar',
  'Colocação em família extensa',
  'Adoção',
  'Transferência para outro serviço de acolhimento',
  'Maioridade',
  'Determinação judicial',
];
/**
 * Quem RELATA um atendimento de saúde (§7.2): quem acompanhou a criança.
 * A Enfermagem tria e assina; a coordenação e a técnica também relatam quando
 * são elas que vão junto. O educador relata e não edita o histórico de saúde.
 */
export const REGISTRA_EVOLUCAO = ['educador', 'lider_diurno', 'lider_noturno_geral',
  'equipe_tecnica', 'coordenador', 'enfermagem', 'gestor_geral'];

/** Tipos de atendimento, nos códigos do servidor. */
/*
 * A LISTA DE TIPOS SAIU DAQUI (fase 140), e é conserto de um DEFEITO DE 500.
 *
 * Ela estava escrita à mão e **discordava do banco**: oferecia `vacina`, que o
 * `encounter_kind` não tem — quem registrasse uma vacina recebia *"Internal
 * server error"*, medido em 22/09/2026. E o enum tem `emergencia` e `terapia`,
 * que esta lista nunca ofereceu: dois tipos de atendimento sem como registrar.
 *
 * Agora vem de `GET /nursing/evolutions/options`, que lê o ENUM. É a §12.2 — a
 * tela não inventa a sua lista —, e é a mesma classe de defeito que a fase 130
 * consertou na Educação. A diferença é que aqui ela estava quebrando de verdade.
 */

export const CATEGORIA: Record<string, string> = {
  saude: 'Saúde', escolar: 'Escolar', pessoal: 'Pessoal',
  judicial_socioassistencial: 'Judicial e socioassistencial',
};
export const hhmm = (iso: string) => new Date(iso).toLocaleTimeString('pt-BR',
  { hour: '2-digit', minute: '2-digit', timeZone: 'America/Sao_Paulo' });

/** O rótulo que o educador lê às sete da manhã. Nunca um número. */
export const SAIDA_ROTULO: Record<string, { txt: string; tom: string }> = {
  liberada:    { txt: 'pode sair sem acompanhante', tom: 'c-ok' },
  acompanhada: { txt: 'só sai com acompanhante', tom: 'c-warn' },
  suspensa:    { txt: 'não pode sair sem acompanhante', tom: 'c-warn' },
};


/* "quarta às 18:00", e não o "qua., 18:00" do navegador, que no celular se lê
   como abreviatura solta (fase 184). */
export const horaCurta = (iso: string) => {
  const d = new Date(iso);
  const semana = d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo', weekday: 'long' })
    .replace('-feira', '');
  const hora = d.toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
  return `${semana} às ${hora}`;
};

/*
 * OS PRÓXIMOS COMPROMISSOS DELA (fase 202).
 *
 * A agenda guarda o compromisso com a criança (a consulta, a audiência, o
 * reforço) e o servidor sabe filtrar por ela desde a fase da agenda; o perfil
 * nunca perguntava. Quem abre o perfil antes de uma audiência, ou o educador
 * que vai levá-la ao dentista amanhã, precisava abrir a agenda da casa inteira
 * e procurar o nome. Some quando não há nada nos próximos trinta dias.
 */
/* O dia de hoje na instituição, como a Agenda calcula (en-CA dá AAAA-MM-DD). */
export const hojeISO = () => new Intl.DateTimeFormat('en-CA',
  { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

export type AbaDoPerfil = 'geral' | 'familia' | 'saude' | 'rotina' | 'educacao' | 'vivencias' | 'atendimentos'
  | 'judiciario' | 'documentos';

/**
 * O BLOCO QUE ABRE (fase 285, avaliação de 05/11, módulo 09: o Judiciário em blocos que se
 * abrem). O título e uma linha do que tem dentro ficam à vista; o resto abre no toque, com o
 * triângulo dos vínculos educacionais (282). Fechado não apaga nada: só tira da frente.
 */
export function BlocoQueAbre({ titulo, resumo, aberto: inicial = false, chave, children }: {
  titulo: string; resumo?: React.ReactNode; aberto?: boolean; chave: string; children: React.ReactNode;
}) {
  const [aberto, setAberto] = useState(inicial);
  return (
    <section className="passagem bloco-que-abre" data-bloco={chave}>
      <button type="button" className="bloco-cabeca vinculo-cabeca" aria-expanded={aberto}
              aria-controls={`bloco-${chave}`} onClick={() => setAberto(!aberto)}>
        <span className="vinculo-triangulo" aria-hidden="true">▸</span>
        <span className="vinculo-resumo">
          <b>{titulo}</b>
          {resumo && <span className="mutetxt">{resumo}</span>}
        </span>
      </button>
      {aberto && <div className="bloco-corpo" id={`bloco-${chave}`}>{children}</div>}
    </section>
  );
}

export function Secao({ titulo, id, children }: { titulo: string; id?: string; children: React.ReactNode }) {
  return (
    <section className="passagem" id={id}>
      <div className="eyebrow">{titulo}</div>
      <div className="card">{children}</div>
    </section>
  );
}

/**
 * A FINALIDADE, ESCRITA ANTES DE ABRIR (§26.2 #29).
 *
 * Quinze caracteres é o piso do servidor, e a folha o cobra antes de mandar —
 * mas o que faz a finalidade valer não é o tamanho: é ela ficar registrada com o
 * nome de quem abriu e **ser lida por quem auditar depois**. A folha diz isso
 * com as palavras que a pessoa vai ler, e não em letra pequena.
 *
 * A folha NÃO diz de que relato se trata, porque ela não sabe: o número de
 * ordem é tudo o que existe antes de abrir.
 */
export function FolhaFinalidade({ ordem, total, nome, onFechar, onAbrir }: {
  ordem: number; total: number; nome: string;
  onFechar: () => void;
  onAbrir: (finalidade: string) => void;
}) {
  const [texto, setTexto] = useState('');
  const pode = texto.trim().length >= 15;

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-fin"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3 id="t-fin">Abrir o relato {ordem} de {total}</h3>
        <p className="mutetxt">
          Uma narrativa pessoal sobre {nome}, em área restrita. Você não sabe ainda de que ela
          trata — e é assim de propósito.
        </p>

        <label className="f" htmlFor="fin">
          Para que você precisa ler <small>— fica registrado junto com o acesso</small>
        </label>
        <textarea id="fin" value={texto} onChange={(e) => setTexto(e.target.value)}
                  placeholder="Ex.: preparar a resposta ao ofício do Ministério Público de 18/09 sobre a situação familiar." />

        <div className="row rodape">
          <button type="button" className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button type="button" className="btn grow" disabled={!pode}
                  onClick={() => onAbrir(texto.trim())}>
            Registrar a finalidade e abrir
          </button>
        </div>
        <p className="mutetxt" style={{ marginBottom: 0 }}>
          {pode
            ? 'Ao abrir, o seu nome, o horário e esta finalidade ficam gravados.'
            : 'Escreva a finalidade (mínimo 15 caracteres). Ela é o que justifica a leitura '
              + 'para quem auditar depois.'}
        </p>
      </div>
    </div>
  );
}
