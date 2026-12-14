/** A ficha da criança: corrigir o cadastro, as sugestões pelo papel, o detalhe e a foto. */
import { useEffect, useState } from 'react';
import { OQueFalta } from '../../o-que-falta';
import { recusaDasDatasDoCadastro } from '../../../../backend/src/modules/people/datas-do-cadastro.regra';
import { api } from '../../api';
import { BotaoOlho, EscolherAnexo, Escolhido, base64De } from '../../anexos';
import {
CampoDoPapel,ROTULO_DO_CAMPO,camposDoPapel,nomeDiferente,
} from '../../../../backend/src/modules/people/campos-do-papel.regra';
import { dia } from '../../rotulos';
import { Icone } from '../../icones';
import { FotoAmpliada, esquecerFoto } from '../../avatar';
import { QUEM_POE_FOTO } from '../../../../backend/src/modules/people/foto.regra';
import { quantos } from '../../../../backend/src/kernel/common/quantos';
import { isValidCpf } from '../../../../backend/src/kernel/common/cpf';
import { hojeAqui } from './comum';
import type { PerfilDaCrianca } from './comum';

/**
 * A FOLHA DA CORREÇÃO DE CADASTRO (§6.2).
 *
 * Três coisas que ela faz de propósito:
 *
 *  * **mostra o que está lá agora**, dentro do campo. Corrigir é comparar, e
 *    um formulário vazio faz a pessoa digitar de novo o que já estava certo;
 *  * **o motivo é obrigatório e tem mínimo.** "Erro" não explica nada a quem
 *    ler o caso daqui a um ano — e é justamente essa pessoa que o histórico
 *    existe para servir;
 *  * **diz que nada é apagado.** O medo de corrigir é o que faz recadastrar, e
 *    recadastrar cria uma segunda criança no sistema.
 */
export function FolhaCorrigir({ perfil, onFechar, onCorrigir }: {
  perfil: PerfilDaCrianca; onFechar: () => void;
  onCorrigir: (d: { nome?: string; nomeSocial?: string | null; nascimento?: string;
                    rg?: string | null; cns?: string | null; filiacao?: string | null;
                    cpf?: string; motivo: string }) => void;
}) {
  const [nome, setNome] = useState(perfil.nomeCivil ?? perfil.nome);
  /*
   * O CPF QUE CHEGOU DEPOIS (fase 318). A criança que entrou sem CPF ficava com
   * a pendência no perfil e nenhum campo para resolvê-la. Aqui ele entra com o
   * motivo, como o resto da identificação, e só se o número fechar a conta.
   */
  const [cpf, setCpf] = useState('');
  const digitosCpf = cpf.replace(/\D/g, '');
  const cpfCerto = digitosCpf.length === 11 && isValidCpf(digitosCpf);
  const cpfAvisa = digitosCpf.length > 0 && !cpfCerto;
  const [social, setSocial] = useState(perfil.nome ?? '');
  const [nascimento, setNascimento] = useState(String(perfil.nascimento ?? '').slice(0, 10));
  /*
   * RG, CNS e filiação entram AQUI, junto do nome — e não na folha de
   * "atualizar", que não pede motivo. Documento de identidade não muda: ou
   * estava errado, ou foi emitido agora, e nos dois casos alguém vai
   * perguntar, um ano depois, por que o RG do relatório de março não é o de
   * setembro.
   */
  const [rg, setRg] = useState(perfil.rg ?? '');
  const [cns, setCns] = useState(perfil.cns ?? '');
  const [filiacao, setFiliacao] = useState(perfil.filiacao ?? '');
  const [motivo, setMotivo] = useState('');
  const pode = motivo.trim().length >= 10 && nome.trim().length >= 2 && nascimento !== '' && !recusaDasDatasDoCadastro({ nascimento }, hojeAqui()) && !cpfAvisa;
  /* O que o papel conferido sugere (fase 235): só preenche os campos marcados; quem corrige é a pessoa. */
  const preencher = (campos: Partial<Record<CampoDoPapel, string>>, papel: string) => {
    if (campos.nome) setNome(campos.nome);
    if (campos.nascimento) setNascimento(campos.nascimento);
    if (campos.rg) setRg(campos.rg);
    if (campos.cns) setCns(campos.cns);
    if (campos.filiacao) setFiliacao(campos.filiacao);
    setMotivo((m) => m.trim() ? m : `Conferido com o documento ${papel}, que está no dossiê.`);
  };

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-cor"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-cor">Corrigir o cadastro</h3>
        <div className="notice c-info">
          Nada é apagado. O que está registrado hoje continua, com o motivo da correção, o seu
          nome e o horário — e fica <b>à vista no perfil</b>, para quem cuida da criança poder
          ler sem perguntar a ninguém. Corrigir é sempre melhor do que recadastrar: recadastrar
          cria uma segunda criança e parte o histórico em dois.
        </div>

        <SugestoesDoPapel personId={perfil.id} nomeAtual={perfil.nomeCivil ?? perfil.nome} onPreencher={preencher} />

        <label className="f" htmlFor="cor-nome">Nome civil</label>
        <input id="cor-nome" value={nome} onChange={(e) => setNome(e.target.value)} />

        <label className="f" htmlFor="cor-social">
          Nome social ou de uso <small>— é o que aparece nas telas do turno</small>
        </label>
        <input id="cor-social" value={social} onChange={(e) => setSocial(e.target.value)} />

        <label className="f" htmlFor="cor-nasc">Data de nascimento</label>
        <input id="cor-nasc" type="date" value={nascimento} max={hojeAqui()}
               onChange={(e) => setNascimento(e.target.value)} />

        <label className="f" htmlFor="cor-cpf">
          CPF <small>{perfil.cpfPendente
            ? '— o cadastro está sem CPF: escreva aqui quando ele chegar'
            : '— deixe em branco para manter o que está cadastrado'}</small>
        </label>
        <input id="cor-cpf" inputMode="numeric" maxLength={18} value={cpf} autoFocus={perfil.cpfPendente}
               aria-invalid={cpfAvisa && digitosCpf.length >= 11 ? true : undefined}
               placeholder="000.000.000-00"
               onChange={(e) => {
                 const v = e.target.value; setCpf(v);
                 const d = v.replace(/\D/g, '');
                 if (perfil.cpfPendente && d.length === 11 && isValidCpf(d)) {
                   setMotivo((m) => m.trim() ? m : 'O CPF chegou depois do ingresso.');
                 }
               }} />
        {cpfAvisa && (
          <p className={digitosCpf.length >= 11 ? 'notice c-warn' : 'mutetxt'} role="status" style={{ marginTop: 4 }}>
            {digitosCpf.length < 11
              ? `Falta${11 - digitosCpf.length === 1 ? '' : 'm'} ${quantos(11 - digitosCpf.length, 'número', 'números')}.`
              : digitosCpf.length > 11
                ? `O CPF tem 11 números, e aqui há ${digitosCpf.length}.`
                : 'Este CPF não confere: algum número foi digitado trocado. Confira no documento.'}
          </p>
        )}

        <label className="f" htmlFor="cor-rg">RG</label>
        <input id="cor-rg" value={rg} onChange={(e) => setRg(e.target.value)}
               placeholder="deixe em branco se ainda não tem" />

        <label className="f" htmlFor="cor-cns">
          Cartão SUS <small>— o número do CNS</small>
        </label>
        <input id="cor-cns" value={cns} onChange={(e) => setCns(e.target.value)} />

        <label className="f" htmlFor="cor-fil">
          Filiação <small>— um nome por linha, como está na certidão</small>
        </label>
        <textarea id="cor-fil" value={filiacao} onChange={(e) => setFiliacao(e.target.value)}
                  placeholder="Ex.: Fulana de Tal&#10;Beltrano de Tal" />

        <label className="f" htmlFor="cor-mot">
          Por que está sendo corrigido <small>— pelo menos 10 caracteres</small>
        </label>
        <textarea id="cor-mot" value={motivo} onChange={(e) => setMotivo(e.target.value)}
                  placeholder="Ex.: a certidão de nascimento chegou hoje; o nome estava escrito de ouvido no ingresso de emergência." />

        <OQueFalta itens={[
          nome.trim().length < 2 && 'escrever o nome civil',
          nascimento === '' && 'pôr a data de nascimento',
          nascimento !== '' && !!recusaDasDatasDoCadastro({ nascimento }, hojeAqui())
            && 'corrigir a data de nascimento, que está no futuro ou não existe no calendário',
          cpfAvisa && 'conferir o CPF',
          motivo.trim().length < 10 && 'escrever por que está sendo corrigido, com pelo menos 10 letras',
        ]} />
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={!pode} onClick={() => onCorrigir({
            nome: nome.trim(), nomeSocial: social.trim() || null,
            nascimento,
            rg: rg.trim() || null, cns: cns.trim() || null, filiacao: filiacao.trim() || null,
            ...(cpfCerto ? { cpf: digitosCpf } : {}),
            motivo: motivo.trim(),
          })}>
            Corrigir, com este motivo
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * O QUE O PAPEL CONFERIDO SUGERE (fase 235).
 *
 * Os documentos do dossiê com texto conferido (fase 234) sugerem o nome, a data,
 * o RG, o CNS e a filiação, cada um com o trecho de onde saiu
 * (`campos-do-papel.regra.ts`). A pessoa escolhe o papel, marca o que quer e os
 * campos da folha se preenchem; corrigir continua sendo o botão dela, com o
 * motivo. Nada junta duas crianças: a sugestão vale só para esta folha.
 */
function SugestoesDoPapel({ personId, nomeAtual, onPreencher }: {
  personId: string; nomeAtual: string;
  onPreencher: (campos: Partial<Record<CampoDoPapel, string>>, papel: string) => void;
}) {
  const [papeis, setPapeis] = useState<{ id: string; titulo: string; texto: string; por: string }[] | null>(null);
  const [escolhido, setEscolhido] = useState('');
  const [marcados, setMarcados] = useState<Set<CampoDoPapel>>(new Set());
  const [feito, setFeito] = useState('');
  useEffect(() => {
    api<{ categorias: { itens: { documentos: any[] }[] }[]; avulsos: any[] }>(`/people/${personId}/dossie`)
      .then((d) => {
        const todos = [...d.categorias.flatMap((c) => c.itens.flatMap((i) => i.documentos)), ...d.avulsos]
          .filter((x, k, l) => x.texto?.texto && l.findIndex((y) => y.id === x.id) === k);
        setPapeis(todos.map((x) => ({ id: x.id, titulo: x.titulo, texto: x.texto.texto, por: x.texto.por })));
      })
      .catch(() => setPapeis([]));
  }, [personId]);
  if (!papeis?.length) return null;
  const papel = papeis.find((x) => x.id === escolhido);
  const sugestoes = papel ? camposDoPapel(papel.texto) : [];
  const nomeDoPapel = sugestoes.find((x) => x.campo === 'nome')?.valor;
  return (
    <div className="card stack sugestoes-do-papel">
      <label className="f" htmlFor="cor-papel">Preencher pelo papel conferido <small>(opcional)</small></label>
      <select id="cor-papel" value={escolhido} onChange={(e) => {
        const id = e.target.value; setEscolhido(id); setFeito('');
        const p = papeis.find((x) => x.id === id);
        setMarcados(new Set(p ? camposDoPapel(p.texto).map((x) => x.campo) : []));
      }}>
        <option value="">Escolha um documento do dossiê com texto conferido</option>
        {papeis.map((x) => <option key={x.id} value={x.id}>{x.titulo} · conferido por {x.por}</option>)}
      </select>
      {papel && !sugestoes.length && (
        <p className="mutetxt" role="status">Este papel não traz nome, data, RG, cartão SUS nem filiação que dê para sugerir.</p>
      )}
      {papel && nomeDoPapel && nomeDiferente(nomeAtual, nomeDoPapel) && (
        <div className="notice c-warn" role="alert">
          O nome deste papel é bem diferente do cadastro. Confira se o papel é desta criança antes de usar.
        </div>
      )}
      {sugestoes.length > 0 && (
        <>
          <ul className="lista" aria-label="O que o papel sugere">
            {sugestoes.map((x) => (
              <li key={x.campo}>
                <label className="row" style={{ gap: 8, alignItems: 'flex-start' }}>
                  <input type="checkbox" checked={marcados.has(x.campo)} onChange={(e) => {
                    const m = new Set(marcados); if (e.target.checked) m.add(x.campo); else m.delete(x.campo); setMarcados(m);
                  }} />
                  <span className="grow">
                    <b>{ROTULO_DO_CAMPO[x.campo]}:</b> {x.campo === 'nascimento' ? dia(x.valor) : x.valor.split('\n').join(' · ')}
                    <span className="mutetxt linhadois">no papel: {x.trecho}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <button type="button" className="btn sm sec" disabled={!marcados.size} onClick={() => {
            onPreencher(Object.fromEntries(sugestoes.filter((x) => marcados.has(x.campo)).map((x) => [x.campo, x.valor])), papel!.titulo);
            setFeito('Os campos marcados foram preenchidos. Confira cada um antes de corrigir.');
          }}>Pôr os marcados nos campos</button>
          {feito && <p className="mutetxt" role="status">{feito}</p>}
        </>
      )}
    </div>
  );
}

/**
 * A FOLHA DOS DADOS DESCRITIVOS (§6.4).
 *
 * Três decisões que ela toma:
 *
 *  * **os campos vêm preenchidos com o que está lá.** Atualizar é comparar; um
 *    formulário vazio faz a pessoa redigitar o que já estava certo — e, pior,
 *    apagar por descuido o que não pretendia tocar;
 *  * **não pede motivo**, e o aviso explica por quê: a série muda todo ano.
 *    O que fica registrado é o texto anterior, com nome e horário;
 *  * **o cuidado essencial vem primeiro e com aviso próprio.** É o único campo
 *    desta folha que alguém lê no corredor às 23h antes de agir, e reescrevê-lo
 *    por cima do que a Enfermagem orientou é o erro caro daqui.
 */
export function FolhaDetalhe({ perfil, onFechar, onSalvar }: {
  perfil: PerfilDaCrianca; onFechar: () => void;
  onSalvar: (campos: Record<string, string | null>) => void;
}) {
  const [cuidados, setCuidados] = useState(perfil.cuidadosEssenciais ?? '');
  const [escola, setEscola] = useState(perfil.escola?.nome ?? '');
  const [serie, setSerie] = useState(perfil.escola?.serie ?? '');
  const [turno, setTurno] = useState(perfil.escola?.turno ?? '');
  const [endereco, setEndereco] = useState(perfil.escola?.endereco ?? '');
  const [equipe, setEquipe] = useState(perfil.equipeReferencia ?? '');
  const [obs, setObs] = useState(perfil.observacoes ?? '');

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-det"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal">
        <h3 id="t-det">Atualizar dados do perfil</h3>
        <div className="notice c-info">
          Aqui não se pede motivo: a série muda todo ano, e a escola muda quando a criança
          muda de escola. O que <b>fica registrado</b> é o texto anterior, com o seu nome e o
          horário — e ele aparece no perfil, para quem cuida da criança poder ler.
          Nome, nome social e data de nascimento não se alteram por aqui: para isso existe
          <b> Corrigir o cadastro</b>, que pede motivo.
        </div>

        <label className="f" htmlFor="det-cui">
          Cuidados essenciais <small>— o que se precisa saber antes de agir</small>
        </label>
        <textarea id="det-cui" value={cuidados} onChange={(e) => setCuidados(e.target.value)}
                  placeholder="Ex.: usa aparelho auditivo do lado direito; avisar antes de encostar. Engasga com alimento em pedaço — comida cortada pequena." />
        <p className="mutetxt">
          Este bloco é lido no corredor, de relance, antes do banho e antes do prato.
          Acrescente ao que já está escrito em vez de substituir, quando as duas coisas
          continuarem valendo.
        </p>

        <label className="f" htmlFor="det-esc">Escola</label>
        <input id="det-esc" value={escola} onChange={(e) => setEscola(e.target.value)} />

        <label className="f" htmlFor="det-ser">Série</label>
        <input id="det-ser" value={serie} onChange={(e) => setSerie(e.target.value)} />

        <label className="f" htmlFor="det-tur">Turno da escola</label>
        <input id="det-tur" value={turno} onChange={(e) => setTurno(e.target.value)} />

        <label className="f" htmlFor="det-end">
          Endereço da escola <small>— para a logística da ida e da volta</small>
        </label>
        <input id="det-end" value={endereco} onChange={(e) => setEndereco(e.target.value)} />

        <label className="f" htmlFor="det-eq">
          Equipe de referência <small>— quem acompanha esta criança fora da casa</small>
        </label>
        <textarea id="det-eq" value={equipe} onChange={(e) => setEquipe(e.target.value)}
                  placeholder="Ex.: CRAS Restinga — técnica de referência Joana; CAPSi — psicóloga Marta, quinzenal." />

        <label className="f" htmlFor="det-obs">
          Observações <small>— da equipe técnica e da coordenação</small>
        </label>
        <textarea id="det-obs" value={obs} onChange={(e) => setObs(e.target.value)} />

        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" onClick={() => onSalvar({
            cuidadosEssenciais: cuidados.trim() || null,
            escolaNome: escola.trim() || null,
            escolaSerie: serie.trim() || null,
            escolaTurno: turno.trim() || null,
            escolaEndereco: endereco.trim() || null,
            equipeReferencia: equipe.trim() || null,
            observacoes: obs.trim() || null,
          })}>
            Salvar
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * A FOTO DE IDENTIFICAÇÃO.
 *
 * A coordenação decidiu em 03/09/2026 que ela não depende de autorização de
 * imagem: serve para a equipe reconhecer quem é quem, e se sair num documento
 * é para o Juízo, que responde pela proteção da criança tanto quanto a casa.
 *
 * Duas coisas que a tela faz de propósito:
 *
 *  * **quem não tem foto não fica com um buraco.** Aparecem as iniciais, para
 *    a linha não desalinhar e para a falta não parecer defeito;
 *  * **a foto não é botão de download.** Ela é vista aqui; quem precisar dela
 *    num documento vai ter que pedir, e aí a decisão é de quem pede.
 */
/**
 * TIRAR A FOTO (fase 274; pedido de 05/11).
 *
 * Para a foto posta por engano, ou de outra pessoa. Pede o motivo, e a foto de
 * antes continua guardada no histórico, com quem a pôs e quem a tirou: nada se
 * apaga. Serve à criança e ao familiar.
 */
export function FolhaTirarFoto({ nome, oQue, de, onFechar, onTirou }: {
  nome: string; oQue: string; de: { acolhido: string } | { contato: string };
  onFechar: () => void; onTirou: () => void;
}) {
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  async function tirar() {
    setErro(''); setOcupado(true);
    try {
      /* As duas rotas escritas por extenso: o contrato de rotas confere cada uma. */
      const body = JSON.stringify({ motivo });
      await ('acolhido' in de
        ? api(`/people/${de.acolhido}/photo/retirar`, { method: 'POST', body })
        : api(`/people/contacts/${de.contato}/photo/retirar`, { method: 'POST', body }));
      onTirou();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível tirar a foto.');
    } finally { setOcupado(false); }
  }
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-tirar-foto"
         onClick={(e) => { if (e.target === e.currentTarget) onFechar(); }}>
      <div className="sheet modal" style={{ textAlign: 'left' }}>
        <h3 id="t-tirar-foto">Tirar {oQue} de {nome}</h3>
        <p className="mutetxt">A foto sai da tela e da folha da portaria, e fica guardada no histórico com o motivo.</p>
        <label className="f">Por que tirar
          <textarea rows={3} value={motivo} onChange={(e) => setMotivo(e.target.value)}
                    placeholder="Ex.: foto de outra pessoa, posta por engano" />
        </label>
        {erro && <div className="notice c-crit" role="alert">{erro}</div>}
        <OQueFalta itens={[
          motivo.trim().length < 5 && 'escrever por que a foto sai, com pelo menos 5 letras',
        ]} />
        <div className="row rodape">
          <button className="btn sec grow" onClick={onFechar}>Cancelar</button>
          <button className="btn grow" disabled={ocupado || motivo.trim().length < 5} onClick={() => void tirar()}>
            {ocupado ? 'Tirando…' : 'Tirar a foto'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function FotoDoAcolhido({ perfil, papel, onTrocou }: {
  perfil: PerfilDaCrianca; papel: string; onTrocou: () => void;
}) {
  const [src, setSrc] = useState<string | null>(null);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);
  /* O arquivo escolhido e AINDA NÃO ENVIADO. Até a fase 106 este estado não
     existia: escolher o arquivo já o enviava, e ninguém via o que tinha subido
     — numa foto que sai impressa na folha da guarita (§8.9.2). */
  const [escolhida, setEscolhida] = useState<Escolhido | null>(null);
  /* A folha da foto abre ANTES de escolher (fase 194): é nela que estão a
     câmera do sistema, a galeria e o arquivo, e a confirmação logo abaixo. */
  const [pondoFoto, setPondoFoto] = useState(false);
  const [vendoMaior, setVendoMaior] = useState(false);
  /* Tirar a foto posta por engano (fase 274): pede o motivo, e a de antes fica
     no histórico. Pôr, trocar e tirar é da equipe técnica e da coordenação. */
  const [tirando, setTirando] = useState(false);
  const podeTrocar = QUEM_POE_FOTO.includes(papel);

  useEffect(() => {
    let vivo = true;
    if (!perfil.foto) { setSrc(null); return () => { vivo = false; }; }
    api<{ tipo: string; conteudo: string }>(`/people/${perfil.id}/photo`)
      .then((f) => { if (vivo) setSrc(`data:${f.tipo};base64,${f.conteudo}`); })
      .catch(() => { if (vivo) setSrc(null); });
    return () => { vivo = false; };
  }, [perfil.id, perfil.foto?.em]);

  const iniciais = perfil.nome.split(' ').filter(Boolean).slice(0, 2)
    .map((n) => n[0]).join('').toUpperCase();

  /** Só depois de a pessoa dizer "é esta" é que a foto sai do aparelho. */
  async function enviar(escolha: Escolhido) {
    setErro(''); setOcupado(true);
    try {
      await api(`/people/${perfil.id}/photo`, {
        method: 'POST',
        body: JSON.stringify({ conteudo: base64De(escolha.dataUrl), nomeArquivo: escolha.nome }),
      });
      setEscolhida(null);
      setPondoFoto(false);
      esquecerFoto({ acolhido: perfil.id });
      onTrocou();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível guardar a foto.');
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div style={{ flex: 'none', textAlign: 'center' }}>
      {/* Tocar no rosto abre a foto grande (fase 274), como o Ver a foto. */}
      {(src || perfil.foto)
        ? (
          <button type="button" className="retrato-que-abre" onClick={() => setVendoMaior(true)}
                  aria-label={`Ver a foto de ${perfil.nome} em tamanho grande`}>
            <span className="retrato">
              {src ? <img src={src} alt="" /> : <span>{iniciais}</span>}
            </span>
          </button>
        )
        : (
          <div className="retrato" aria-label="Sem foto">
            <span>{iniciais}</span>
          </div>
        )}

      {/* O botão nasce junto com o perfil quando ele diz que há foto, e não quando
          a foto chega (fase 256): aparecendo depois, ele empurrava para baixo a
          faixa da alergia no meio da leitura. Tocado antes, a foto abre ao chegar. */}
      {(src || perfil.foto) && (
        <div style={{ marginTop: 6 }}>
          <BotaoOlho rotulo="Ver a foto" onClick={() => setVendoMaior(true)} />
        </div>
      )}

      {/* AS FOTOS NUM LUGAR SÓ (fase 315, decisão de 12/11): Trocar e Tirar saíram de
          baixo do retrato e moram dentro do Ver a foto, para quem pode mexer. Sem foto
          não há o que ver, e o Pôr foto fica aqui. */}
      {podeTrocar && !perfil.foto && (
        <button type="button" className="btn sm ghost" style={{ marginTop: 6 }}
                onClick={() => { setErro(''); setPondoFoto(true); }}>
          {ocupado ? 'Enviando…' : 'Pôr foto'}
        </button>
      )}
      {erro && <div className="mutetxt">{erro}</div>}
      {tirando && (
        <FolhaTirarFoto nome={perfil.nome} oQue="a foto de identificação"
          de={{ acolhido: perfil.id }}
          onFechar={() => setTirando(false)}
          onTirou={() => { setTirando(false); esquecerFoto({ acolhido: perfil.id }); onTrocou(); }} />
      )}

      {/* A foto GUARDADA, em tamanho de olhar. Sem botão de baixar: ela é vista
          aqui, e quem precisar dela num documento pede — a decisão é de quem
          pede, e fica com o nome dele. */}
      {/* A foto GUARDADA, em tamanho de olhar, com o X (fase 274). Sem botão de
          baixar: ela é vista aqui, e quem precisar dela num documento pede. */}
      {vendoMaior && (
        <FotoAmpliada src={src} nome={perfil.nome} legenda="Foto de identificação"
                      onFechar={() => setVendoMaior(false)}
                      acoes={podeTrocar && perfil.foto ? (
                        <>
                          <button type="button" className="btn sm sec"
                                  onClick={() => { setVendoMaior(false); setErro(''); setPondoFoto(true); }}>
                            {ocupado ? 'Enviando…' : 'Trocar foto'}
                          </button>
                          <button type="button" className="btn sm ghost"
                                  onClick={() => { setVendoMaior(false); setErro(''); setTirando(true); }}>
                            Tirar foto
                          </button>
                        </>
                      ) : undefined} />
      )}

      {/* A CONFIRMAÇÃO. O texto pergunta as duas coisas que dão errado: é a
          foto certa, e é desta criança. */}
      {pondoFoto && (
        <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="t-foto-nova"
             onClick={(e) => { if (e.target === e.currentTarget) { setEscolhida(null); setPondoFoto(false); } }}>
          <div className="sheet modal" style={{ textAlign: 'left' }}>
            <h3 id="t-foto-nova">A foto de {perfil.nome}</h3>
            <EscolherAnexo id="foto-id" arquivo={escolhida} onEscolher={setEscolhida}
              aceita="image/jpeg,image/png" maximoMb={4}
              pergunta={<>Esta foto vai identificar a criança na tela e sai impressa na{' '}
                <b>folha da portaria</b>. É esta foto, e é <b>desta</b> criança?</>} />
            {erro && <div className="notice c-crit" role="alert">{erro}</div>}
            <OQueFalta itens={[
              !escolhida && 'escolher a foto ou tirar uma agora',
            ]} />
            <div className="row rodape">
              <button className="btn sec grow" onClick={() => { setEscolhida(null); setPondoFoto(false); }}>Cancelar</button>
              <button className="btn grow" disabled={ocupado || !escolhida}
                      onClick={() => escolhida && void enviar(escolhida)}>
                {ocupado ? 'Enviando…' : <><Icone nome="conferido" /> É esta foto</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
