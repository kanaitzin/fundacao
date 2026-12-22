/**
 * A ENTRADA DESCE PRIMEIRO, E AS TELAS VÊM ATRÁS (fase 395, item 61(a) da pauta).
 *
 * Até aqui o código das trinta e oito telas descia de uma vez, e com sinal fraco a pessoa esperava
 * tudo para ver a entrada. Agora cada tela é uma peça: a entrada abre com a peça dela, e as
 * outras descem sozinhas atrás, enquanto a pessoa escreve a senha.
 *
 *  - TODAS descem, e não só a que se abre: a tela que ninguém abriu ainda tem de abrir também
 *    sem internet, e a página aberta há dias não pode procurar no servidor uma peça da versão
 *    de antes, que já não existe lá.
 *  - A peça que já desceu se desenha na hora, sem piscar o *Abrindo*.
 *  - A que não desceu diz por quê e oferece tentar de novo. A tela nunca fica em branco.
 *
 * Tela nova entra no `App.tsx` por aqui (`sobDemanda`), e a `a-entrada-desce-primeiro` cobra.
 */
import { useEffect, useState, type ComponentType, type ReactNode } from 'react';

type Trazer = () => Promise<void>;

/** As telas, na ordem em que o `App.tsx` as escreve: primeiro as do turno. */
const telas: Trazer[] = [];
/** O que aparece por cima de toda tela: o Registrar do alto e a Acolhe+AI. */
const discretas: Trazer[] = [];
/** Dia, Chamada, Acolhidos e Passagem: a barra do pé vem antes do que fica por cima dela. */
const ABAS_DO_TURNO = 4;

export function sobDemanda<P extends object>(
  buscar: () => Promise<ComponentType<P>>,
  /** O que fica no lugar enquanto desce. O padrão é o *Abrindo*, de tela inteira. */
  { discreta = false, noLugar = null }: { discreta?: boolean; noLugar?: ReactNode } = {},
) {
  let Pronta: ComponentType<P> | null = null;
  let pedido: Promise<void> | null = null;
  const trazer: Trazer = () => {
    pedido ??= buscar().then(
      (c) => { Pronta = c; },
      (e: unknown) => { pedido = null; throw e; },   // a próxima vez pede de novo
    );
    return pedido;
  };
  (discreta ? discretas : telas).push(trazer);

  return function TelaSobDemanda(props: P) {
    const [vez, setVez] = useState(0);
    const [falhou, setFalhou] = useState(false);
    const [, chegou] = useState(false);
    useEffect(() => {
      if (Pronta) return undefined;
      let vivo = true;
      const pedir = () => {
        setFalhou(false);
        trazer().then(() => { if (vivo) chegou(true); }, () => { if (vivo) setFalhou(true); });
      };
      pedir();
      window.addEventListener('online', pedir);
      return () => { vivo = false; window.removeEventListener('online', pedir); };
    }, [vez]);
    if (Pronta) return <Pronta {...props} />;
    if (discreta) return <>{noLugar}</>;
    if (!falhou) return <p className="abrindo-a-tela mutetxt" role="status">Abrindo…</p>;
    return (
      <div className="card stack" role="alert">
        <h2>Esta tela ainda não desceu para o aparelho</h2>
        <p>
          Pode ser a falta de internet, ou uma versão nova do sistema. O que já estava registrado
          continua guardado, e as telas que você já abriu seguem funcionando.
        </p>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <button className="btn" onClick={() => setVez((v) => v + 1)}>Tentar de novo</button>
          <button className="btn ghost" onClick={() => window.location.reload()}>Recarregar a página</button>
        </div>
      </div>
    );
  };
}

/** Quantas descem ao mesmo tempo: com mais que isso, a própria entrada disputaria o sinal. */
const JUNTAS = 4;
let descida: Promise<void> | null = null;

/** Traz todas as telas, quatro por vez, sem segurar nada na frente da pessoa. */
export function trazerAsTelas(): Promise<void> {
  descida ??= (async () => {
    const fila = [...telas.slice(0, ABAS_DO_TURNO), ...discretas, ...telas.slice(ABAS_DO_TURNO)];
    const uma = async (quantas = Infinity) => {
      for (let trazer = fila.shift(); trazer; trazer = --quantas > 0 ? fila.shift() : undefined) {
        await trazer().catch(() => { /* sem sinal: pede de novo quando voltar, ou ao abrir a tela */ });
      }
    };
    await uma(1);   // o Dia, sozinho: é a tela que quem chega ao plantão espera
    await Promise.all(Array.from({ length: JUNTAS }, () => uma()));
    descida = null;
  })();
  return descida;
}
