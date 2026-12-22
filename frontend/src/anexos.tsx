/**
 * A PRÉVIA DOS ANEXOS — o botão de olho, em todo lugar que recebe documento.
 *
 * O dossiê já tinha isto desde a fase em que nasceu, e a razão está escrita
 * lá: *"quem escolheu o arquivo errado descobre ali, e não depois de o
 * documento de uma criança estar guardado no perfil de outra"*. A varredura da
 * fase 106 (§9) mostrou que os outros quatro lugares que recebem arquivo de
 * verdade não tinham nenhuma prévia — e um deles, a foto de identificação do
 * acolhido, **subia no instante em que o arquivo era escolhido**, sem
 * confirmação e sem ninguém ver o que tinha subido. Essa foto sai impressa na
 * folha da guarita.
 *
 * Este arquivo existe para que os cinco se pareçam. Cinco prévias escritas
 * cinco vezes divergem no primeiro ajuste, e aí a pessoa aprende um gesto numa
 * tela que não vale na outra — que é o oposto do que o plantão precisa.
 *
 * DUAS PRÉVIAS, E ELAS SÃO DIFERENTES:
 *
 *  * `PreviaEscolhida` — ANTES de enviar, e acontece **no aparelho**: o arquivo
 *    ainda não saiu de lá. É a que evita o erro;
 *  * `FolhaArquivo` — DEPOIS, abrindo o que está guardado. É a que faz o anexo
 *    ter saída (§6, "anexo que entra e não sai").
 *
 * Imagem abre como imagem; PDF abre em quadro. Nunca "documento.pdf" num
 * retângulo cinza: um nome de arquivo não diz se a foto está tremida, se a
 * página saiu cortada, ou se é a criança certa.
 */
import React, { ReactNode, useEffect, useRef, useState } from 'react';
import { Icone, SimboloDaAcolhe } from './icones';
import { FolhaCamera, temCameraDoSistema } from './camera';
import { MAXIMO_DE_ANEXOS_POR_MENSAGEM, recusaDosAnexos } from '../../backend/src/kernel/arquivos/anexos-da-mensagem.regra';

/** O que a prévia precisa saber sobre um arquivo escolhido, antes de enviar. */
export interface Escolhido {
  nome: string; tipo: string; tamanho: number; dataUrl: string;
  /** O tamanho antes da redução, quando a foto foi reduzida no aparelho. */
  original?: number;
  /** As páginas, em miniatura, do documento digitalizado pela câmera do sistema (fase 194). */
  paginas?: string[];
}

/*
 * A FOTO REDUZIDA NO APARELHO (decisão de 28/09, fase 175).
 *
 * A foto da câmera era guardada do tamanho em que foi tirada, de 2 a 5 MB, e o
 * ano simulado da fase 174 mostrou que é isso, e não o banco, o que cresce:
 * oito casas passariam de 6 GB por ano só em documentos e fotos. A Fundação
 * decidiu reduzir antes de enviar: 2000 pixels no lado maior, em JPEG de boa
 * qualidade, o que deixa a certidão legível e a foto perto de 500 KB. Reduzir
 * aqui, e não no servidor, é também o que poupa o sinal fraco do hospital.
 *
 * PDF não se toca. Imagem que já é pequena (até 2000 pixels e 600 KB) também
 * não: um PNG de tela com letra miúda perderia nitidez para ganhar nada. E se
 * o navegador não conseguir abrir a imagem, ela vai como veio.
 */
const LADO_MAXIMO = 2000;
const QUALIDADE = 0.85;
const JA_PEQUENA = 600 * 1024;
const REDUZIVEIS = ['image/jpeg', 'image/png', 'image/webp'];

function lerComoDataUrl(f: File): Promise<Escolhido> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res({ nome: f.name, tipo: f.type, tamanho: f.size, dataUrl: String(r.result) });
    r.onerror = () => rej(r.error ?? new Error('Não foi possível ler o arquivo.'));
    r.readAsDataURL(f);
  });
}

/** Desenha a imagem numa tela menor e devolve o JPEG, ou null se não couber reduzir. */
export function reduzirNaTela(fonte: CanvasImageSource, largura: number, altura: number) {
  const escala = Math.min(1, LADO_MAXIMO / Math.max(largura, altura));
  const w = Math.max(1, Math.round(largura * escala));
  const h = Math.max(1, Math.round(altura * escala));
  const tela = document.createElement('canvas');
  tela.width = w; tela.height = h;
  const ctx = tela.getContext('2d');
  if (!ctx) return null;
  /* Fundo branco: o PNG transparente viraria preto no JPEG. */
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
  ctx.drawImage(fonte, 0, 0, w, h);
  const dataUrl = tela.toDataURL('image/jpeg', QUALIDADE);
  return { dataUrl, tamanho: Math.round((dataUrl.length - 'data:image/jpeg;base64,'.length) * 0.75) };
}

async function reduzirFoto(f: File): Promise<Escolhido | null> {
  if (!REDUZIVEIS.includes(f.type) || typeof createImageBitmap !== 'function') return null;
  /* `from-image` respeita a orientação da câmera: sem ela a certidão deitada
     sairia deitada. */
  const img = await createImageBitmap(f, { imageOrientation: 'from-image' });
  try {
    if (Math.max(img.width, img.height) <= LADO_MAXIMO && f.size <= JA_PEQUENA) return null;
    const r = reduzirNaTela(img, img.width, img.height);
    if (!r || r.tamanho >= f.size) return null;
    return { nome: f.name.replace(/\.[^./]+$/, '') + '.jpg', tipo: 'image/jpeg',
             tamanho: r.tamanho, dataUrl: r.dataUrl, original: f.size };
  } finally { img.close(); }
}

/** Lê o arquivo escolhido SEM enviar: a prévia acontece no aparelho. A foto grande sai reduzida. */
/**
 * A MINIATURA da foto (fase 209): por volta de 320 px, para a lista do álbum. A
 * foto inteira só vem no toque. Devolve o base64 sem o prefixo, ou nada quando o
 * navegador não consegue desenhar (a lista usa a inteira, como antes).
 */
export async function miniaturaDe(dataUrl: string, lado = 320): Promise<string | null> {
  try {
    if (!dataUrl.startsWith('data:image/') || typeof createImageBitmap !== 'function') return null;
    const blob = await (await fetch(dataUrl)).blob();
    const img = await createImageBitmap(blob, { imageOrientation: 'from-image' });
    try {
      const escala = Math.min(1, lado / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * escala));
      const h = Math.max(1, Math.round(img.height * escala));
      const tela = document.createElement('canvas');
      tela.width = w; tela.height = h;
      const ctx = tela.getContext('2d');
      if (!ctx) return null;
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      return tela.toDataURL('image/jpeg', 0.72).split(',')[1] ?? null;
    } finally { img.close(); }
  } catch { return null; }
}

export async function lerArquivo(f: File): Promise<Escolhido> {
  try {
    const reduzida = await reduzirFoto(f);
    if (reduzida) return reduzida;
  } catch { /* a imagem que o navegador não abre vai como veio */ }
  return lerComoDataUrl(f);
}

/** O tamanho como a pessoa lê, não como a máquina guarda. */
export function tamanhoLegivel(b: number): string {
  return b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;
}

/** O conteúdo sem o cabeçalho `data:`, que é o que as rotas de envio esperam. */
export function base64De(dataUrl: string): string {
  return dataUrl.replace(/^data:[^;]+;base64,/, '');
}

/**
 * O BOTÃO DE OLHO.
 *
 * O olho vem **com palavra ao lado**, sempre. Ícone sozinho é adivinhação — e
 * quem lê a tela por leitor de voz recebe só "botão". A palavra também é o que
 * o ensaio de navegador procura: porta que só existe como desenho não é porta
 * que alguém ache às 23h.
 */
export function BotaoOlho({ rotulo, onClick, titulo }: {
  rotulo: string; onClick: () => void; titulo?: string;
}) {
  return (
    <button type="button" className="btn sm ghost olho" onClick={onClick} title={titulo}>
      <Icone nome="olhar" /> {rotulo}
    </button>
  );
}

/**
 * A PRÉVIA ANTES DE ENVIAR — no aparelho, antes de o arquivo sair dele.
 *
 * O PDF não abre aqui de propósito: num `data:` recém-lido o quadro do PDF
 * briga com o teclado do celular e come a folha inteira. Ele abre depois, na
 * `FolhaArquivo`, onde há espaço. O que aparece aqui, nesse caso, é o nome e o
 * tamanho — e a frase que diz onde a conferência de verdade acontece.
 */
export function PreviaEscolhida({ arquivo, pergunta }: {
  arquivo: Escolhido; pergunta?: ReactNode;
}) {
  const ehImagem = arquivo.dataUrl.startsWith('data:image');
  return (
    <div className="bloco previa">
      <small>Confira antes de enviar</small>
      {arquivo.paginas?.length ? (
        /* O documento digitalizado pela câmera do sistema (fase 194): as páginas
           estão no aparelho, e a conferência é delas, uma por uma. */
        <ol className="previa-paginas" aria-label={`As ${arquivo.paginas.length} páginas do documento`}>
          {arquivo.paginas.map((p, i) => (
            <li key={i}><img src={p} alt={`Página ${i + 1} de ${arquivo.paginas!.length}`} /></li>
          ))}
        </ol>
      ) : ehImagem ? (
        <img src={arquivo.dataUrl} alt={`Prévia de ${arquivo.nome}`} className="previa-img" />
      ) : (
        <p className="mutetxt" style={{ margin: 0 }}>
          {arquivo.nome} · {tamanhoLegivel(arquivo.tamanho)} — a prévia de PDF abre depois de
          guardado, no botão de olho.
        </p>
      )}
      <p className="mutetxt" style={{ marginBottom: 0 }}>
        {arquivo.nome} · {tamanhoLegivel(arquivo.tamanho)}
        {arquivo.paginas?.length ? ` · PDF com ${arquivo.paginas.length} ${arquivo.paginas.length === 1 ? 'página' : 'páginas'}` : ''}
        {arquivo.original ? ` (reduzida de ${tamanhoLegivel(arquivo.original)} para enviar)` : ''}.{' '}
        {pergunta ?? <>O sistema confere o tipo pela assinatura do arquivo;{' '}
          <b>só os seus olhos</b> confirmam que é o documento certo, e desta criança.</>}
      </p>
    </div>
  );
}

/**
 * A FOLHA DO ARQUIVO GUARDADO — o que o botão de olho abre.
 *
 * `carregar` é de quem chama: cada anexo tem a rota dele, e esta folha não
 * conhece nenhuma. `onBaixar` é opcional, e quando existe fica **depois** de a
 * pessoa ter visto: baixar antes de olhar é como o documento errado sai do
 * sistema.
 */
/**
 * O PDF dentro da tela (fase 295). Só o PDF abre num quadro: a CSP da tela deixa o
 * quadro abrir `data:` e `blob:`, e qualquer outro tipo nesse quadro seria uma página
 * solta dentro da tela. O que não é PDF nem imagem se baixa.
 */
export function QuadroDoPdf({ src, titulo, tipo, className = 'previa-quadro', style }: {
  src: string; titulo: string; tipo?: string; className?: string; style?: React.CSSProperties;
}) {
  const doEndereco = src.startsWith('data:') ? src.slice(5, src.search(/[;,]/)) : '';
  if ((tipo || doEndereco).toLowerCase() !== 'application/pdf') {
    return <p className="mutetxt">Este arquivo não abre aqui. Baixe para ver.</p>;
  }
  return <PaginasDoPdf src={src} titulo={titulo} className={className} style={style} />;
}

/**
 * As páginas do PDF desenhadas pelo sistema (fase 304): o quadro do navegador ficava em branco
 * no Android e parado na primeira página no iPhone. Se o desenho falhar, o quadro de antes volta,
 * que no computador ainda abre.
 */
function PaginasDoPdf({ src, titulo, className, style }: {
  src: string; titulo: string; className: string; style?: React.CSSProperties;
}) {
  const [estado, setEstado] = useState<{ paginas: string[]; total: number } | 'abrindo' | 'falhou'>('abrindo');
  const [andou, setAndou] = useState('');
  useEffect(() => {
    let vivo = true;
    setEstado('abrindo');
    import('./pdf-na-tela')
      .then((m) => m.paginasDoPdfNaTela(src, (f, t) => { if (vivo) setAndou(`Página ${f} de ${t}`); }))
      .then((r) => { if (vivo) setEstado(r); })
      .catch(() => { if (vivo) setEstado('falhou'); });
    return () => { vivo = false; };
  }, [src]);
  if (estado === 'falhou') return <iframe src={src} title={titulo} className={className} style={style} />;
  if (estado === 'abrindo') {
    return <div className={`${className} pdf-paginas`} style={style} role="status"><p className="mutetxt">Abrindo o PDF… {andou}</p></div>;
  }
  const fora = estado.total - estado.paginas.length;
  return (
    <div className={`${className} pdf-paginas`} style={style} aria-label={`${titulo}, ${estado.total === 1 ? '1 página' : `${estado.total} páginas`}`}>
      {estado.paginas.map((p, i) => (
        <img key={i} src={p} alt={`${titulo}, página ${i + 1} de ${estado.total}`} />
      ))}
      {fora > 0 && <p className="mutetxt">Mostrei as primeiras {estado.paginas.length} páginas. As outras {fora} estão no arquivo baixado.</p>}
    </div>
  );
}

export function FolhaArquivo({ titulo, legenda, carregar, onFechar, onBaixar }: {
  titulo: string;
  legenda?: string;
  carregar: () => Promise<{ nome: string; tipo: string; conteudo: string }>;
  onFechar: () => void;
  onBaixar?: (a: { nome: string; tipo: string; conteudo: string }) => void;
}) {
  const [arquivo, setArquivo] = useState<{ nome: string; tipo: string; conteudo: string } | null>(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    let vivo = true;
    carregar()
      .then((a) => { if (vivo) setArquivo(a); })
      .catch((e) => {
        if (vivo) setErro(e instanceof Error ? e.message : 'Não foi possível abrir o arquivo.');
      });
    return () => { vivo = false; };
  }, []);

  const url = arquivo ? `data:${arquivo.tipo};base64,${arquivo.conteudo}` : '';

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-arq"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-arq">{titulo}</h3>
        {legenda && <p className="mutetxt">{legenda}</p>}

        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        {!arquivo && !erro && <p className="mutetxt">Abrindo o arquivo…</p>}

        {arquivo && (arquivo.tipo.startsWith('image')
          ? <img src={url} alt={titulo} className="previa-img" />
          : <QuadroDoPdf src={url} titulo={titulo} tipo={arquivo.tipo} />)}

        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Fechar</button>
          {onBaixar && (
            <button className="btn grow" disabled={!arquivo}
                    onClick={() => arquivo && onBaixar(arquivo)}>
              Baixar
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ====================================================================== */

/**
 * AS FOTOS QUE A ACOLHE+AI TRAZ (fase 195).
 *
 * A pessoa fotografa no rascunho da Acolhe+AI e leva o texto para a tela; a
 * foto vai junto, mas não entra sozinha: o anexo da tela OFERECE "Usar a foto
 * da Acolhe+AI", e a pessoa confirma ali, vendo a prévia, como em todo anexo.
 */
let fotosDaAcolhe: Escolhido[] = [];
const quemOuve = new Set<() => void>();
export function oferecerFotosDaAcolhe(lista: Escolhido[]) {
  fotosDaAcolhe = lista.slice(0, 10);
  quemOuve.forEach((f) => f());
}
function usarFotoDaAcolhe(a: Escolhido) {
  fotosDaAcolhe = fotosDaAcolhe.filter((x) => x !== a);
  quemOuve.forEach((f) => f());
}
function useFotosDaAcolhe(): Escolhido[] {
  const [, mexeu] = useState(0);
  useEffect(() => {
    const f = () => mexeu((n) => n + 1);
    quemOuve.add(f);
    return () => { quemOuve.delete(f); };
  }, []);
  return fotosDaAcolhe;
}

/**
 * ESCOLHER O ANEXO: CÂMERA, DOCUMENTO, GALERIA OU ARQUIVO (fases 165 e 194).
 *
 * Pedido de 25/09, para a internação: *"quando o navegador e o dispositivo
 * permitirem, oferecer: tirar foto agora, escolher da galeria, selecionar
 * arquivo; no computador, escolher arquivo e utilizar webcam quando disponível
 * e autorizado. Nunca presumir que a câmera estará disponível. Se a permissão
 * for negada, oferecer upload normal sem quebrar a tela."*
 *
 * Desde a fase 194 a câmera é a DO SISTEMA (`camera.tsx`), igual no celular e
 * no computador: o visor ao vivo, o X e o certo de cada foto, e o modo
 * documento, que junta as páginas num PDF. A câmera do próprio aparelho (o
 * `capture` do navegador) continua como reserva, para o navegador sem câmera
 * pelo sistema ou com ela bloqueada.
 *
 * É ESTE o lugar de todo anexo do sistema: o teste
 * `todo-anexo-pela-camera.spec.ts` reprova `<input type="file">` solto numa tela.
 *
 * O ENVIO É DE QUEM CHAMA: este componente escolhe e mostra; o botão de salvar
 * da folha é a confirmação. A foto nunca sai do aparelho antes disso.
 *
 * `multiplos`: para o álbum de vivências. A galeria aceita várias de uma vez,
 * cada foto chega por `onEscolher`, e quem chama guarda a lista e a mostra.
 */
export function EscolherAnexo({ arquivo, onEscolher, aceita = 'application/pdf,image/jpeg,image/png',
                                maximoMb = 10, pergunta, id, multiplos = false, iniciarNaCamera, restam, onFicaramDeFora }: {
  arquivo: Escolhido | null;
  onEscolher: (a: Escolhido | null) => void;
  aceita?: string;
  maximoMb?: number;
  pergunta?: ReactNode;
  id: string;
  multiplos?: boolean;
  /** Já abre a câmera do sistema, neste modo (o botão de câmera da Acolhe+AI). */
  iniciarNaCamera?: 'foto' | 'documento';
  /**
   * Os anexos da mensagem (fase 233): quantos ainda cabem. Com ele, a câmera
   * tira fotos em sequência até esse número, o Digitalizar documento aparece
   * junto, e a galeria não passa do que cabe.
   */
  restam?: number;
  /* Quem fica de fora é dito por quem continua na tela: com a mensagem cheia, este seletor sai. */
  onFicaramDeFora?: (frase: string) => void;
}) {
  const [erro, setErro] = useState('');
  const [origem, setOrigem] = useState<'camera' | 'sistema' | 'documento' | 'arquivo' | null>(null);
  const [camera, setCamera] = useState<'foto' | 'documento' | null>(
    () => (iniciarNaCamera && temCameraDoSistema() ? iniciarNaCamera : null));
  const [semCamera, setSemCamera] = useState(false);
  const [ampliada, setAmpliada] = useState(false);
  const campo = useRef<Record<string, HTMLInputElement | null>>({});
  const abrir = (qual: string) => campo.current[qual]?.click();
  const dedo = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches;
  const doSistema = temCameraDoSistema() && !semCamera;
  const aceitos = aceita.split(',').map((t) => t.trim());
  const aceitaPdf = aceitos.includes('application/pdf');
  const daAcolhe = useFotosDaAcolhe().filter((a) => aceitos.includes(a.tipo));

  async function receber(f: File | undefined, de: 'camera' | 'arquivo') {
    setErro('');
    if (!f) return;
    if (f.type && !aceitos.includes(f.type)) {
      setErro(aceitaPdf ? 'Este tipo de arquivo não é aceito aqui. Envie PDF, JPG ou PNG.'
        : 'Aqui vai uma foto, em JPG ou PNG.');
      return;
    }
    /* A mesma conferência do servidor, adiantada: recusar aqui poupa o envio
       de 10 MB pelo sinal fraco do hospital. O servidor confere de novo.
       Confere-se DEPOIS de reduzir (fase 175): a foto de 12 MB que vira 500 KB
       não pode ser recusada pelo tamanho que ela não vai ter. */
    const lido = await lerArquivo(f);
    if (!cabe(lido)) return;
    setOrigem(de);
    onEscolher(lido);
  }

  function cabe(a: Escolhido) {
    if (a.tamanho <= maximoMb * 1024 * 1024) return true;
    setErro(`O arquivo tem ${tamanhoLegivel(a.tamanho)} e o limite é ${maximoMb} MB. `
      + 'Digitalize com menos páginas, ou divida o documento em partes.');
    return false;
  }

  function daCamera(a: Escolhido, de: 'sistema' | 'documento') {
    setCamera(null);
    if (!cabe(a)) return;
    setOrigem(de);
    onEscolher(a);
  }

  const daMensagem = multiplos && restam !== undefined;
  const folhaDaCamera = camera && (
    <FolhaCamera podeDocumento={aceitaPdf && (!multiplos || daMensagem)} inicial={camera}
      varias={daMensagem ? Math.max(1, restam!) : 1}
      onFotos={daMensagem ? (lista) => { setCamera(null); lista.forEach((a) => { if (cabe(a)) onEscolher(a); }); } : undefined}
      onFechar={() => setCamera(null)}
      onFoto={(a) => daCamera(a, 'sistema')}
      onDocumento={(a) => daCamera(a, 'documento')}
      onSemCamera={(frase) => { setCamera(null); setSemCamera(true); setErro(frase); }} />
  );

  if (arquivo && !multiplos) {
    const ehImagem = arquivo.dataUrl.startsWith('data:image');
    return (
      <div className="stack">
        <PreviaEscolhida arquivo={arquivo} pergunta={pergunta} />
        <div className="acoes">
          {ehImagem && (
            <button type="button" className="btn sm sec" onClick={() => setAmpliada(true)}>
              <Icone nome="olhar" /> Ampliar
            </button>
          )}
          {(origem === 'sistema' || origem === 'documento') && (
            <button type="button" className="btn sm sec"
                    onClick={() => { onEscolher(null); setCamera(origem === 'documento' ? 'documento' : 'foto'); }}>
              {origem === 'documento' ? 'Digitalizar de novo' : 'Tirar outra'}
            </button>
          )}
          {origem === 'camera' && (
            <button type="button" className="btn sm sec" onClick={() => abrir('camera')}>Tirar outra</button>
          )}
          <button type="button" className="btn sm ghost" onClick={() => { onEscolher(null); setOrigem(null); }}>
            Descartar
          </button>
        </div>
        {origem === 'camera' && (
          <input id={`${id}-camera`} ref={(el) => { campo.current.camera = el; }} className="so-leitor"
                 type="file" accept="image/*" capture="environment" tabIndex={-1} aria-hidden="true"
                 onChange={(e) => { void receber(e.target.files?.[0], 'camera'); e.target.value = ''; }} />
        )}
        {folhaDaCamera}
        {ampliada && (
          <div className="overlay" role="dialog" aria-modal="true" aria-label="Foto ampliada"
               onClick={() => setAmpliada(false)}>
            <div className="sheet modal">
              <img src={arquivo.dataUrl} alt={`Ampliação de ${arquivo.nome}`} className="previa-img ampliada" />
              <button className="btn sec block" onClick={() => setAmpliada(false)}>Fechar</button>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="stack">
      {daAcolhe.length > 0 && (
        <div className="acoes" role="group" aria-label="Fotos trazidas pela Acolhe+AI">
          {daAcolhe.map((a, i) => (
            <button key={i} type="button" className="btn sm sec"
                    onClick={() => { if (cabe(a)) { usarFotoDaAcolhe(a); setOrigem('arquivo'); onEscolher(a); } }}>
              <SimboloDaAcolhe tamanho={22} /> Usar a foto da Acolhe+AI{daAcolhe.length > 1 ? ` (${i + 1})` : ''}
            </button>
          ))}
        </div>
      )}
      <div className="acoes">
        {doSistema && (
          <button type="button" className="btn sm" onClick={() => { setErro(''); setCamera('foto'); }}>
            <Icone nome="foto" /> {daMensagem ? 'Tirar fotos' : multiplos ? 'Tirar uma foto' : 'Abrir a câmera'}
          </button>
        )}
        {doSistema && aceitaPdf && (!multiplos || daMensagem) && (
          <button type="button" className="btn sm" onClick={() => { setErro(''); setCamera('documento'); }}>
            <Icone nome="documento" /> Digitalizar documento
          </button>
        )}
        {dedo && !doSistema && (
          <button type="button" className="btn sm" onClick={() => abrir('camera')}>
            <Icone nome="foto" /> Tirar foto agora
          </button>
        )}
        {dedo && (
          <button type="button" className="btn sm sec" onClick={() => abrir('galeria')}>Escolher da galeria</button>
        )}
        <button type="button" className="btn sm sec" onClick={() => abrir('arquivo')}>Selecionar arquivo</button>
      </div>
      {/* Os campos de arquivo ficam escondidos: quem os aciona são os botões
          acima, que recebem foco de teclado e têm nome. */}
      <input id={`${id}-camera`} ref={(el) => { campo.current.camera = el; }} className="so-leitor"
             type="file" accept="image/*" capture="environment" tabIndex={-1} aria-hidden="true"
             onChange={(e) => { void receber(e.target.files?.[0], 'camera'); e.target.value = ''; }} />
      <input id={`${id}-galeria`} ref={(el) => { campo.current.galeria = el; }} className="so-leitor"
             type="file" accept="image/*" tabIndex={-1} aria-hidden="true" multiple={multiplos}
             onChange={(e) => { void receberVarios(e.target.files); e.target.value = ''; }} />
      <input id={`${id}-arquivo`} ref={(el) => { campo.current.arquivo = el; }} className="so-leitor"
             type="file" accept={aceita} tabIndex={-1} aria-hidden="true" multiple={multiplos}
             onChange={(e) => { void receberVarios(e.target.files); e.target.value = ''; }} />
      {erro && <div className="notice c-crit" role="alert">{erro}</div>}
      {folhaDaCamera}
    </div>
  );

  async function receberVarios(lista: FileList | null) {
    const todos = Array.from(lista ?? []);
    const cabem = daMensagem ? Math.max(0, restam!) : multiplos ? 20 : 1;
    for (const f of todos.slice(0, cabem)) await receber(f, 'arquivo');
    if (daMensagem && todos.length > cabem) {
      const frase = `Cabem mais ${cabem} ${cabem === 1 ? 'anexo' : 'anexos'} nesta mensagem. `
        + `${todos.length - cabem} ${todos.length - cabem === 1 ? 'ficou' : 'ficaram'} de fora: mande numa mensagem seguinte.`;
      if (onFicaramDeFora) onFicaramDeFora(frase); else setErro(frase);
    }
  }
}

/* ====================================================================== */

/**
 * OS ANEXOS DE UMA MENSAGEM (fase 233, pedido de 22/10).
 *
 * *"Podendo enviar até 10 anexos por mensagem."* A linha da ATA, o registro do
 * diário da internação, a ocorrência, o atendimento técnico e a conversa da
 * Acolhe+AI juntam fotos e documentos como no WhatsApp: a câmera tira várias
 * em sequência, o documento de várias páginas vira um PDF, a galeria escolhe
 * várias de uma vez, e cada anexo aparece em miniatura, com Ver e Tirar, antes
 * de a mensagem sair. O limite e o total por envio vêm da mesma regra que o
 * servidor confere (`anexos-da-mensagem.regra.ts`).
 *
 * `extra` desenha, embaixo de cada miniatura, o que aquele anexo pede (a
 * categoria do papel do hospital, a legenda do desenho).
 */
export function AnexosDaMensagem({ anexos, onMudar, id, aceita = 'application/pdf,image/jpeg,image/png',
                                   maximo = MAXIMO_DE_ANEXOS_POR_MENSAGEM, extra, iniciarNaCamera, rotulo, umPorEnvio = false }: {
  anexos: Escolhido[];
  onMudar: (lista: Escolhido[]) => void;
  id: string;
  aceita?: string;
  maximo?: number;
  extra?: (a: Escolhido, i: number) => ReactNode;
  iniciarNaCamera?: 'foto' | 'documento';
  rotulo?: string;
  /**
   * Os papéis da nota (fase 342): cada um vai ao servidor no seu próprio envio, então não há
   * o total por mensagem, e a conta diz só quantos são.
   */
  umPorEnvio?: boolean;
}) {
  const [vendo, setVendo] = useState<number | null>(null);
  /* A frase de quem ficou de fora mora aqui, e não no seletor: quando a escolha enche
     a mensagem, o seletor sai da tela e levaria a frase junto. */
  const [deFora, setDeFora] = useState<string | null>(null);
  /* Mensagem enviada (a lista volta vazia): a frase era daquela mensagem. */
  useEffect(() => { if (anexos.length === 0) setDeFora(null); }, [anexos.length]);
  /* A lista corrente num ref: a câmera e a galeria entregam vários seguidos,
     e cada um tem de entrar depois do anterior, não por cima dele. */
  const atual = useRef(anexos);
  atual.current = anexos;
  const total = anexos.reduce((s, a) => s + a.tamanho, 0);
  const recusa = umPorEnvio ? null : recusaDosAnexos(anexos.map((a) => a.tamanho));
  const restam = Math.max(0, maximo - anexos.length);
  const vista = vendo !== null ? anexos[vendo] : null;

  return (
    <div className="stack anexos-da-mensagem">
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
        <span className="f" id={`${id}-rotulo`}>{rotulo ?? 'Anexos'}</span>
        <small className="mutetxt" role="status" aria-live="polite">
          {umPorEnvio ? (anexos.length ? `${anexos.length} · ${tamanhoLegivel(total)}` : '')
            : `${anexos.length} de ${maximo}${anexos.length ? ` · ${tamanhoLegivel(total)}` : ''}`}
        </small>
      </div>
      {anexos.length > 0 && (
        <ul className="anexos-grade" aria-labelledby={`${id}-rotulo`}>
          {anexos.map((a, i) => (
            <li key={`${a.nome}-${i}`} className="anexo-cartao">
              {a.dataUrl.startsWith('data:image')
                ? <img src={a.dataUrl} alt={`Anexo ${i + 1}: ${a.nome}`} />
                : a.paginas?.length
                  ? <img src={a.paginas[0]} alt={`Anexo ${i + 1}: documento com ${a.paginas.length} ${a.paginas.length === 1 ? 'página' : 'páginas'}`} />
                  : <span className="anexo-pdf" aria-label={`Anexo ${i + 1}: ${a.nome}`}><Icone nome="documento" /> PDF</span>}
              <small className="anexo-nome" title={a.nome}>
                {a.nome} · {tamanhoLegivel(a.tamanho)}
                {a.paginas?.length ? ` · PDF com ${a.paginas.length} ${a.paginas.length === 1 ? 'página' : 'páginas'}` : ''}
                {a.original ? ` (reduzida de ${tamanhoLegivel(a.original)} para enviar)` : ''}
              </small>
              <div className="acoes">
                <button type="button" className="btn sm ghost" onClick={() => setVendo(i)}>
                  <Icone nome="olhar" /> Ver
                </button>
                <button type="button" className="btn sm ghost" aria-label={`Tirar o anexo ${i + 1}`}
                        onClick={() => onMudar(anexos.filter((_, j) => j !== i))}>
                  <Icone nome="fechar" /> Tirar
                </button>
              </div>
              {extra?.(a, i)}
            </li>
          ))}
        </ul>
      )}
      {recusa && <div className="notice c-crit" role="alert">{recusa}</div>}
      {deFora && <div className="notice c-warn" role="alert">{deFora}</div>}
      {restam > 0 ? (
        <EscolherAnexo id={id} arquivo={null} multiplos restam={restam} aceita={aceita}
                       iniciarNaCamera={iniciarNaCamera} onFicaramDeFora={setDeFora}
                       onEscolher={(a) => { if (a) { setDeFora(null); atual.current = [...atual.current, a]; onMudar(atual.current); } }} />
      ) : (
        <p className="mutetxt" style={{ margin: 0 }}>
          Esta mensagem já tem {maximo} anexos. O que faltar vai numa mensagem seguinte.
        </p>
      )}
      {vista && (
        <div className="overlay" role="dialog" aria-modal="true" aria-label={`Anexo ${vendo! + 1}`}
             onClick={(e) => { if (e.target === e.currentTarget) setVendo(null); }}>
          <div className="sheet modal">
            {vista.dataUrl.startsWith('data:image')
              ? <img src={vista.dataUrl} alt={`Ampliação de ${vista.nome}`} className="previa-img ampliada" />
              : vista.paginas?.length
                ? <ol className="previa-paginas">{vista.paginas.map((p, k) => <li key={k}><img src={p} alt={`Página ${k + 1}`} /></li>)}</ol>
                : <QuadroDoPdf src={vista.dataUrl} titulo={vista.nome} />}
            <p className="mutetxt">{vista.nome} · {tamanhoLegivel(vista.tamanho)}</p>
            {/* O texto do papel, para copiar para a mensagem (fase 234). */}
            {(vista.dataUrl.startsWith('data:image') || vista.paginas?.length) && (
              <LerTextoDoPapel key={vendo} paginas={async () => vista.paginas?.length ? vista.paginas : [vista.dataUrl]} />
            )}
            <button className="btn sec block" onClick={() => setVendo(null)}>Fechar</button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Os anexos de uma mensagem, no formato que as rotas de envio esperam. */
export const paraEnviar = (lista: Escolhido[]) =>
  lista.map((a) => ({ conteudo: base64De(a.dataUrl), nomeArquivo: a.nome }));


/* ====================================================================== */

/**
 * LER O TEXTO DO PAPEL (fase 234).
 *
 * A leitura roda neste aparelho (`ocr.ts`, importado só quando alguém toca no
 * botão) e erra letra e número: o texto aparece embaixo da imagem, numa caixa
 * que a pessoa corrige, e só sai dali por um botão dela (copiar, guardar como
 * texto conferido ou levar ao campo). Nada é guardado sem esse toque.
 */
export function LerTextoDoPapel({ paginas, guardado, onGuardar, onUsar, rotuloUsar = 'Pôr no campo' }: {
  /** As páginas como imagem; chamada só no toque, porque pode pedir ao servidor. */
  paginas: () => Promise<string[]>;
  guardado?: { texto: string; por?: string; em?: string; versao?: number } | null;
  onGuardar?: (texto: string, origem: 'leitura_no_aparelho' | 'digitado') => Promise<void>;
  onUsar?: (texto: string) => void;
  rotuloUsar?: string;
}) {
  const [estado, setEstado] = useState<'parado' | 'lendo' | 'pronto'>(guardado ? 'pronto' : 'parado');
  const [texto, setTexto] = useState(guardado?.texto ?? '');
  const [lido, setLido] = useState(false);
  const [andamento, setAndamento] = useState('');
  const [erro, setErro] = useState('');
  const [recado, setRecado] = useState('');
  const [guardando, setGuardando] = useState(false);
  const mudou = texto.trim() !== (guardado?.texto ?? '').trim();

  async function ler() {
    setErro(''); setRecado(''); setEstado('lendo'); setAndamento('Preparando a leitura…');
    try {
      const imagens = await paginas();
      if (!imagens.length) throw new Error('Este arquivo não tem página para ler.');
      /* A peça da leitura desce na primeira vez: sem sinal, ou com a tela de uma versão que o
         servidor já trocou, o navegador recusa em inglês (fase 393). */
      const { lerOTexto } = await import('./ocr').catch(() => {
        throw new Error('A leitura do papel não abriu neste aparelho. Confira o sinal e tente de novo; se continuar, saia e entre outra vez. Dá para digitar o texto.');
      });
      const t = await lerOTexto(imagens, (a) => setAndamento(
        `Lendo ${a.total > 1 ? `a página ${a.pagina} de ${a.total}` : 'o papel'}… ${Math.round(a.fracao * 100)}%`));
      setTexto(t); setLido(true); setEstado('pronto');
      if (!t) setRecado('A leitura não achou texto. Se o papel tem texto, tire outra foto com mais luz, ou digite.');
    } catch (e) {
      setEstado(guardado ? 'pronto' : 'parado');
      setErro(e instanceof Error ? e.message : 'A leitura não deu certo. Tente outra foto, ou digite o texto.');
    }
  }

  async function copiar() {
    try { await navigator.clipboard.writeText(texto); setRecado('Texto copiado.'); }
    catch { setRecado('Não deu para copiar daqui: selecione o texto na caixa e copie.'); }
  }

  return (
    <section className="stack ler-texto" aria-label="Texto do papel">
      {estado === 'parado' && (
        <div className="row" style={{ alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn sec" onClick={() => void ler()}>
            <Icone nome="documento" /> Ler o texto do papel
          </button>
          <small className="mutetxt">A leitura acontece neste aparelho, e nada sai dele.</small>
        </div>
      )}
      {estado === 'lendo' && <p className="mutetxt" role="status" aria-live="polite">{andamento}</p>}
      {estado === 'pronto' && (
        <>
          {guardado && !lido && (
            <small className="mutetxt">
              Texto conferido{guardado.por ? ` por ${guardado.por}` : ''}{guardado.em ? ` em ${new Date(guardado.em).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}` : ''}
              {guardado.versao && guardado.versao > 1 ? ` (versão ${guardado.versao})` : ''}.
            </small>
          )}
          <label className="f" htmlFor="ler-texto-caixa">
            {lido ? 'O texto lido, para conferir com o papel' : 'O texto do papel'}
          </label>
          {lido && (
            <p className="mutetxt" style={{ margin: 0 }}>
              Confira com o papel antes de usar: a leitura erra letra, número e data.
            </p>
          )}
          <textarea id="ler-texto-caixa" rows={8} value={texto} data-sem-ditado
                    onChange={(e) => setTexto(e.target.value)} />
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn sm sec" disabled={!texto.trim()} onClick={() => void copiar()}>
              Copiar o texto
            </button>
            {onUsar && (
              <button type="button" className="btn sm sec" disabled={!texto.trim()} onClick={() => onUsar(texto.trim())}>
                {rotuloUsar}
              </button>
            )}
            {!lido && (
              <button type="button" className="btn sm ghost" onClick={() => void ler()}>Ler de novo</button>
            )}
            {onGuardar && (
              <button type="button" className="btn sm" disabled={!texto.trim() || !mudou || guardando}
                      onClick={async () => {
                        setErro(''); setRecado(''); setGuardando(true);
                        try {
                          await onGuardar(texto.trim(), lido ? 'leitura_no_aparelho' : 'digitado');
                          setRecado('Texto conferido guardado, com o seu nome e o horário.');
                        } catch (e) {
                          setErro(e instanceof Error ? e.message : 'Não foi possível guardar o texto.');
                        } finally { setGuardando(false); }
                      }}>
                {guardado ? 'Guardar a correção' : 'Guardar o texto conferido'}
              </button>
            )}
          </div>
        </>
      )}
      {erro && <div className="notice c-crit" role="alert">{erro}</div>}
      {recado && <p className="mutetxt" role="status">{recado}</p>}
    </section>
  );
}
