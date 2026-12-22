/**
 * VER ANTES DE BAIXAR, E BAIXAR O QUE SE VIU.
 *
 * Duas coisas que a casa pediu e que o sistema não tinha:
 *
 *  * uma PRÉ-VISUALIZAÇÃO rápida — abrir a folha, olhar, fechar. Sem isso,
 *    conferir um documento significa baixar, achar na pasta de downloads,
 *    abrir o Word, e a pessoa acaba não conferindo;
 *  * o DOWNLOAD do que cada setor precisa levar em papel: a enfermagem, a
 *    situação de saúde de um acolhido ou a grade da casa; a equipe técnica, a
 *    ATA e os registros; a coordenação e a gestão, tudo.
 *
 * A folha de baixo é a MESMA estrutura que vira o .docx (`docx.ts`): a
 * pré-visualização não é uma segunda versão do documento, é o mesmo documento
 * desenhado na tela. Duas versões divergiriam no primeiro ajuste, e a pessoa
 * conferiria uma coisa e entregaria outra.
 *
 * QUEM PODE BAIXAR não é decidido aqui: cada botão vive dentro da tela do
 * setor, e a tela já é filtrada pelo alcance do cargo. Uma lista de permissões
 * paralela seria uma segunda verdade sobre quem alcança o quê.
 */
import { useState } from 'react';
import { nomeDeArquivo } from './docx';
import { PASSOS_DA_BARRA, passosDaBarra } from '../../backend/src/kernel/documentos/folha';
import type { DocumentoWord } from './docx';

/** O que a rota de exportação devolve. */
export interface ArquivoGerado {
  nomeArquivo: string;
  conteudoBase64: string;
  aviso: string;
}

/**
 * Entrega ao navegador um arquivo qualquer vindo do servidor — anexo do
 * diário, comprovante de conquista, documento do dossiê. O tipo vem de lá,
 * porque foi lá que a assinatura do arquivo foi conferida na entrada.
 */
export function baixarArquivo(nome: string, tipo: string, base64: string) {
  const bytes = Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0));
  const url = URL.createObjectURL(new Blob([bytes], { type: tipo || 'application/octet-stream' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nome || 'documento';
  a.click();
  URL.revokeObjectURL(url);
}

/** Entrega ao navegador o arquivo que o servidor gerou. */
export function entregarArquivo(nome: string, base64: string) {
  const bytes = Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0));
  const blob = new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nome || nomeDeArquivo('documento');
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * A FINALIDADE, ANTES DO ARQUIVO.
 *
 * O servidor exige uma frase de no mínimo dez caracteres para exportar, e a
 * exigência não é burocracia: é ela que responde, meses depois, por que existe
 * uma cópia desta ATA fora do sistema. A tela pergunta antes de chamar a rota
 * para a recusa não chegar depois de a pessoa achar que baixou.
 */
function FolhaFinalidade({ titulo, onFechar, onConfirmar }: {
  titulo: string; onFechar: () => void; onConfirmar: (finalidade: string) => void;
}) {
  const [texto, setTexto] = useState('');
  const pode = texto.trim().length >= 10;
  return (
    <div className="overlay" role="dialog" aria-modal="true"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet">
        <h3>Para que você precisa desta cópia?</h3>
        <p className="mutetxt">
          {titulo}. A saída fica registrada com o seu nome, a finalidade e o horário — o
          documento sai do sistema e passa a viver no papel.
        </p>
        <textarea value={texto} onChange={(e) => setTexto(e.target.value)}
                  placeholder="Ex.: levar à audiência de 12/09; entregar à equipe da escola." />
        <div className="acoes">
          <button className="btn" disabled={!pode} onClick={() => onConfirmar(texto.trim())}>
            Gerar o documento
          </button>
          <button className="btn sec" onClick={onFechar}>Cancelar</button>
        </div>
      </div>
    </div>
  );
}

/**
 * A folha na tela: papel, e não formulário. Quem abre precisa reconhecer o
 * documento que vai sair da impressora.
 */
export function FolhaDocumento({ doc, onFechar, onBaixar, exportar, exportarPlanilha }: {
  doc: DocumentoWord; onFechar: () => void;
  /**
   * QUEM CHAMA A ROTA É A TELA, e não esta folha.
   *
   * A primeira versão recebia a rota como texto e chamava `api(rotaExport)`.
   * Compilava e funcionava — e escondia as cinco rotas de exportação do
   * `contrato-rotas.spec`, que confere as chamadas do frontend contra as
   * rotas do servidor lendo o código. Foi ele quem pegou, no mesmo dia.
   * Rota escrita por extenso, na tela que a chama: duas linhas custam menos
   * que um 404 na casa às onze da noite.
   *
   * Sem esta função o botão de baixar não aparece: uma folha que se deixa
   * baixar sem passar pelo servidor é uma cópia que saiu sem registro.
   */
  exportar?: (finalidade: string) => Promise<ArquivoGerado>;
  /**
   * Quando o download precisa passar pelo servidor — porque a exportação é um
   * ato auditado, com finalidade declarada —, a tela entrega a própria função
   * e a folha não gera o arquivo por conta própria. Gerar aqui pularia o
   * registro, e o registro é o que responde "quem tirou este documento do
   * sistema?" seis meses depois.
   */
  onBaixar?: () => void;
  /** A planilha dos mesmos quadros e gráficos (fase 236), pelo mesmo registro com finalidade. */
  exportarPlanilha?: (finalidade: string) => Promise<ArquivoGerado>;
}) {
  const [pedindo, setPedindo] = useState<false | 'word' | 'planilha'>(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-doc"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-doc">Pré-visualização · {doc.titulo}</h3>
        <p className="mutetxt" style={{ marginTop: 0 }}>
          É exatamente esta folha que sai no arquivo do Word, com o timbre da Fundação.
        </p>

        {/*
          * A pré-visualização inteira rola quando a folha é longa — e região que
          * rola precisa de foco de teclado. A folha do estatuto foi a primeira
          * a passar da altura da tela e acusar (fase 95); vale para todas.
          */}
        <PapelDoDocumento doc={doc} />

        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Fechar</button>
          {(onBaixar || exportar) && (
            <button className="btn grow" disabled={ocupado}
                    onClick={() => (onBaixar ? onBaixar() : setPedindo('word'))}>
              {ocupado ? 'Gerando…' : 'Baixar em Word'}
            </button>
          )}
          {exportarPlanilha && (
            <button className="btn sec grow" disabled={ocupado} onClick={() => setPedindo('planilha')}>
              Baixar a planilha
            </button>
          )}
        </div>
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        {aviso && <div className="notice c-ok" role="status">{aviso}</div>}
      </div>

      {pedindo && (pedindo === 'planilha' ? exportarPlanilha : exportar) && (
        <FolhaFinalidade
          titulo={doc.titulo}
          onFechar={() => setPedindo(false)}
          onConfirmar={async (finalidade) => {
            const qual = pedindo;
            setOcupado(true); setErro(''); setAviso('');
            try {
              const r = await (qual === 'planilha' ? exportarPlanilha! : exportar!)(finalidade);
              if (qual === 'planilha') baixarArquivo(r.nomeArquivo, 'text/csv', r.conteudoBase64);
              else entregarArquivo(r.nomeArquivo, r.conteudoBase64);
              /* Só fecha quando saiu (fase 393): a recusa não apaga a finalidade escrita. */
              setPedindo(false);
              setAviso(r.aviso);
            } catch (e) {
              setErro(e instanceof Error ? e.message : 'Não foi possível gerar o documento.');
            } finally {
              setOcupado(false);
            }
          }}
        />
      )}
    </div>
  );
}

/*
 * OS MONTADORES SAÍRAM DAQUI — 02/09/2026.
 *
 * Até esta data, a folha da ATA, da ocorrência, da saúde, da grade e dos
 * combinados era montada nesta tela, e o .docx era escrito no navegador.
 * Funcionava, e deixava o sistema sem resposta para a pergunta que importa
 * meses depois: **quem tirou esta cópia daqui, e para quê?** Arquivo gerado
 * no navegador não passa por auditoria nenhuma.
 *
 * Agora cada partição do servidor monta a folha do documento que é dela
 * (`ata-folha.ts`, `ocorrencia-folha.ts`, `saude-folha.ts`, `grade-folha.ts`,
 * `combinados-folha.ts`), e o kernel a transforma em .docx registrando a
 * saída. A tela pede a folha e a desenha; o download passa pelo servidor e
 * exige a finalidade escrita.
 */

/**
 * O PAPEL, sem a moldura da pré-visualização (fase 174). É o mesmo desenho que
 * a pré-visualização mostra e que sai no Word; a leitura das ATAs em sequência
 * põe vários destes um embaixo do outro.
 */
export function PapelDoDocumento({ doc }: { doc: DocumentoWord }) {
  return (
    <div className="papel" tabIndex={0} role="region" aria-label={`Folha: ${doc.titulo}`}>
      <div className="papel-timbre">
        <b>FUNDAÇÃO O PÃO DOS POBRES DE SANTO ANTÔNIO</b>
        <span>Programa de Acolhimento Institucional · Rede Acolher</span>
      </div>

      {doc.rascunho && (
        <p className="papel-rascunho">
          RASCUNHO. Documento ainda não aprovado, não deve ser entregue.
        </p>
      )}

      <h4 className="papel-titulo">{doc.titulo}</h4>
      {doc.subtitulo && <p className="papel-sub">{doc.subtitulo}</p>}

      {doc.identificacao.length > 0 && (
        <>
          <h5 className="papel-secao">1  Identificação</h5>
          {doc.identificacao.map((i) => (
            <p className="papel-ident" key={i.rotulo}>
              <b>{i.rotulo}:</b> {i.valor}
            </p>
          ))}
        </>
      )}

      {doc.secoes.map((s, n) => (
        <div key={s.titulo + n}>
          <h5 className="papel-secao">
            {(doc.identificacao.length ? n + 2 : n + 1)}  {s.titulo}
          </h5>
          {(s.paragrafos ?? []).map((p, i) => <p className="papel-par" key={i}>{p}</p>)}
          {(s.itens ?? []).length > 0 && (
            <ul className="papel-itens">
              {s.itens!.map((it, i) => <li key={i}>{it}</li>)}
            </ul>
          )}
          {s.tabela && (
            /*
             * O quadro largo rola de lado — e região que rola precisa de foco
             * de teclado, senão quem não usa o dedo nunca chega à última
             * coluna. Achado na folha da portaria (fase 92), que tem sete, e
             * valia para toda folha com quadro. A chave do cabeçalho é a
             * posição: a portaria tem duas colunas chamadas "Foto".
             */
            <div className="rolar" tabIndex={0} role="region" aria-label={`Quadro: ${s.titulo}`}>
              <table className="papel-tabela">
                <thead>
                  <tr>{s.tabela.cabecalho.map((c, j) => <th key={j}>{c}</th>)}</tr>
                </thead>
                <tbody>
                  {s.tabela.linhas.map((l, i) => (
                    <tr key={i}>{l.map((c, j) => <td key={j}>{c}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {s.grafico && s.grafico.barras.length > 0 && (
            /* O gráfico (fase 236): a mesma conta de passos do Word, e o número ao lado. */
            <ul className="papel-grafico" aria-label={`Gráfico: ${s.titulo}`}>
              {s.grafico.barras.map((b, i) => {
                const maximo = Math.max(...s.grafico!.barras.map((x) => x.valor), 0);
                return (
                  <li key={i}>
                    <span className="rotulo">{b.rotulo}</span>
                    <span className="barra" aria-hidden="true">
                      <span style={{ width: `${(passosDaBarra(b.valor, maximo) / PASSOS_DA_BARRA) * 100}%` }} />
                    </span>
                    <b className="valor">{b.valor}</b>
                  </li>
                );
              })}
            </ul>
          )}
          {s.aPreencher && (
            <>
              <p className="papel-preencher">[a preencher: {s.aPreencher}]</p>
              <div className="papel-linha" /><div className="papel-linha" />
            </>
          )}
          {(s.imagens ?? []).map((im, i) => (
            /* Na tela, a legenda: a imagem entra no arquivo em Word. */
            <p className="papel-fonte" key={`im${i}`}><i>{im.legenda}.{im.semFoto ? ` ${im.semFoto}.` : ''}</i></p>
          ))}
          {s.procedencia && <p className="papel-fonte">Procedência: {s.procedencia}</p>}
        </div>
      ))}

      {doc.ressalva && <p className="papel-fonte">{doc.ressalva}</p>}

      {doc.assinatura !== false && (
        <div className="papel-assina">
          <div className="papel-linha" />
          <b>{doc.geradoPor}</b>
          <span>{doc.cargo}</span>
        </div>
      )}
    </div>
  );
}
