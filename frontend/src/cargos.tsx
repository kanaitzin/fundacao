/**
 * A COR DE CADA CARGO, E O CÍRCULO DE INICIAIS (fase 151).
 *
 * Decisão da Fundação em 23/09, entre três caminhos: a cor que diferencia
 * pessoas na tela é **por CARGO**, e não por indivíduo.
 *
 * ELA CONVIVE COM DUAS OUTRAS COISAS COLORIDAS, e é por isso que este arquivo
 * é longo — as três respondem a perguntas diferentes, e o dia em que duas
 * responderem à mesma, a cor deixa de informar e passa a decorar:
 *
 *  1. **A COR DE ESTADO** (vermelho crítico, âmbar em atenção, verde feito) diz
 *     *"isto ainda precisa de alguém?"*. Ela é a mais importante da casa e não
 *     se toca. **Por isso o cargo NÃO usa a família dela**: um círculo âmbar ao
 *     lado de um nome seria lido como "esta pessoa está em atenção", e é
 *     exatamente o que a §6 proíbe — cor comunica estado operacional, nunca
 *     julgamento sobre a pessoa. Os tons daqui são fundos CHEIOS e escuros, com
 *     letra branca; os de estado são pílulas claras com letra colorida. Formas
 *     diferentes, para não se confundirem de relance no corredor.
 *  2. **A COR DE AUTOR** (`tomDoAutor`, fase 123) diz *"qual colega escreveu
 *     esta linha?"* na ATA e na escala, e a coordenação a escolhe por pessoa
 *     para que dois educadores do mesmo plantão não caiam no mesmo tom. Ela
 *     continua onde estava. **O cargo não a substitui**: trocá-la por cargo
 *     pintaria os dois educadores da mesma cor, que é o defeito que ela existe
 *     para consertar.
 *  3. **A COR DE CARGO**, aqui, diz *"de que setor é esta pessoa?"* — e é a
 *     pergunta da escala, do painel do plantão e da barra: quem olha quer saber
 *     se há técnica no turno, não qual das duas técnicas.
 *
 * E A COR NUNCA ANDA SOZINHA. O círculo carrega as iniciais, e o nome do cargo
 * vai no rótulo acessível — quem não distingue os tons, quem imprime em preto e
 * branco e quem usa leitor de tela recebem a mesma informação.
 */
import { rotuloDoCargo } from './rotulos';

/**
 * OS NOVE CARGOS, em fundo cheio com letra branca.
 *
 * Refeitas na fase 403 (escolhido pelo dono em 23/12): cada cargo na família que a equipe já
 * conhece, em tom mais vivo. Três eram, ao hex, a letra de uma pílula de estado (o educador a
 * de concluída, o Líder Diurno a de atenção, a coordenação a de informação), contra a regra
 * escrita aqui em cima. Hoje nenhuma chega perto.
 *
 * Saíram de uma conta, e não do olho, e o `as-cores-dos-cargos.spec.ts` a refaz: letra branca
 * com 5:1 ou mais (a AA pede 4,5), distância mínima de 7 (OKLab × 100) para cada cor de
 * estado, 9 entre dois cargos, e 5 entre dois cargos para quem não distingue o vermelho do
 * verde. Cor nova passa pela mesma conta.
 */
export const COR_DO_CARGO: Record<string, string> = {
  coordenador:         '#0528A6',   /* azul     — a casa responde por ela */
  lider_diurno:        '#7A2A00',   /* terra    — o turno do dia */
  lider_noturno_geral: '#4833BB',   /* índigo   — o turno da noite */
  equipe_tecnica:      '#A21CDC',   /* violeta  */
  educador:            '#006151',   /* verde    — quem está com a criança */
  enfermagem:          '#00789A',   /* turquesa */
  cozinha:             '#B51C79',   /* vinho    */
  portaria:            '#607800',   /* oliva    — o portão (fase 160) */
  gestor_geral:        '#304162',   /* ardósia  — institucional, sem cor de casa */
  admin_tecnico:       '#52525B',   /* cinza    — conta técnica */
};

/** Cargo desconhecido não inventa cor: fica na tinta de apoio, e o nome diz. */
export const corDoCargo = (cargo?: string | null) =>
  (cargo && COR_DO_CARGO[cargo]) || 'var(--slate-solid)';

/**
 * AS INICIAIS DE UM NOME.
 *
 * Primeira e última palavra — "Marina Costa" vira MC. Duas regras que vieram do
 * dado de verdade: o que está entre parênteses sai (a semente tem "Carla
 * Coordenadora (fictícia)", e "C(" não é inicial de ninguém), e as preposições
 * saem também, senão "Ana de Souza" viraria "AS" por acaso e "Ana Souza" o
 * mesmo — o que já é comum o bastante sem ajuda.
 */
const LIGACOES = new Set(['de', 'da', 'do', 'das', 'dos', 'e']);

export function iniciais(nome?: string | null): string {
  const partes = String(nome ?? '')
    .replace(/\([^)]*\)/g, ' ')
    .split(/\s+/)
    .map((p) => p.replace(/[^\p{L}]/gu, ''))
    .filter((p) => p && !LIGACOES.has(p.toLowerCase()));
  if (!partes.length) return '—';
  const primeira = partes[0][0] ?? '';
  const ultima = partes.length > 1 ? partes[partes.length - 1][0] ?? '' : '';
  return (primeira + ultima).toUpperCase();
}

/**
 * O CÍRCULO — iniciais na cor do cargo.
 *
 * `titulo` é o que o leitor de tela anuncia e o que aparece ao passar o mouse:
 * o nome inteiro e o cargo por extenso. O círculo é decoração de uma
 * informação que já está escrita, e some sem prejuízo para quem não o vê.
 */
export function Cargo({ nome, cargo, tamanho, profissao }: {
  nome?: string | null; cargo?: string | null; tamanho?: 'sm' | 'md'; profissao?: string | null;
}) {
  const rotulo = cargo ? rotuloDoCargo(cargo, profissao) : 'cargo não informado';
  return (
    <span className={`cargo-chip${tamanho === 'sm' ? ' sm' : ''}`}
          style={{ background: corDoCargo(cargo) }}
          title={`${nome ?? ''} · ${rotulo}`.trim()}
          aria-label={`${nome ?? ''} · ${rotulo}`.trim()}
          role="img">
      {iniciais(nome)}
    </span>
  );
}

/**
 * A ETIQUETA DO CARGO, ao lado do nome (pedido de 14/11: *para diferenciar o cargo do
 * nome da pessoa, com cores, como tínhamos combinado*).
 *
 * O nome fica na letra de sempre, e o cargo vai num retângulo de cantos arredondados,
 * cheio na cor do cargo e com letra branca: a mesma cor do círculo de iniciais, nunca a
 * família de estado. A forma é outra que a da pílula de estado (que é clara, com letra
 * colorida), para não se lerem uma pela outra. Quem é da equipe técnica aparece pela
 * profissão (Assistente social, Psicóloga); a cor continua a do cargo.
 */
export function EtiquetaDoCargo({ cargo, profissao, todasAsCasas }: {
  cargo?: string | null; profissao?: string | null; todasAsCasas?: boolean;
}) {
  if (!cargo) return null;
  return (
    <span className="cargo-etiqueta" style={{ background: corDoCargo(cargo) }}>
      {rotuloDoCargo(cargo, profissao, todasAsCasas)}
    </span>
  );
}
