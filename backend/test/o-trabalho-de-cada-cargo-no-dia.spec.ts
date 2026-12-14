/**
 * O TRABALHO DE CADA CARGO NO DIA (fase 377, pedido de 13/12: "da enfermagem, tá
 * trazendo coisa da cozinha, de servir almoço; elas são de remédios"; e "aqueles
 * avisos lá em cima como alerta... vir com ele minimizado, tu clica e abre aquilo").
 *
 * Cobra quatro coisas: a Enfermagem vê em Pendentes e no Passou da hora só o remédio e
 * a saúde, e os outros cargos continuam vendo tudo; Toda a rotina continua com o dia
 * inteiro da casa para todos; a Saúde está na barra da Enfermagem, e a portaria abre a
 * barra pelo portão; e os avisos do alto nascem fechados, pela mesma caixa.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { CATEGORIA, TRABALHO_DO_CARGO, eDoTrabalhoDoCargo } from '../../frontend/src/categorias-do-dia';

const TELA = join(__dirname, '..', '..', 'frontend', 'src');
const ler = (arquivo: string) => readFileSync(join(TELA, arquivo), 'utf8');
const kindsDe = (classe: string) => CATEGORIA.find((c) => c.classe === classe)!.kinds;

describe('O trabalho de cada cargo no Dia', () => {
  it('a Enfermagem vê o remédio e a saúde, e não a refeição nem a rotina', () => {
    for (const k of [...kindsDe('cat-medicamento'), ...kindsDe('cat-saude')]) {
      expect(eDoTrabalhoDoCargo('enfermagem', k)).toBe(true);
    }
    for (const classe of ['cat-alimentacao', 'cat-rotina', 'cat-educacao', 'cat-lazer', 'cat-saida']) {
      for (const k of kindsDe(classe)) expect(eDoTrabalhoDoCargo('enfermagem', k)).toBe(false);
    }
  });

  it('quem não tem trabalho próprio escrito continua vendo o dia inteiro', () => {
    const todos = CATEGORIA.flatMap((c) => c.kinds);
    for (const papel of ['educador', 'lider_diurno', 'lider_noturno_geral', 'equipe_tecnica', 'coordenador', 'gestor_geral']) {
      expect(TRABALHO_DO_CARGO[papel]).toBeUndefined();
      for (const k of todos) expect(eDoTrabalhoDoCargo(papel, k)).toBe(true);
    }
  });

  it('o recorte vale só para Pendentes e para o Passou da hora: Toda a rotina é o dia inteiro', () => {
    const dia = ler('screens/Dia.tsx');
    const usos = dia.match(/eDoTrabalhoDoCargo\(papel, e\.kind\)/g) ?? [];
    expect(usos).toHaveLength(2);
    /* O filtro de Toda a rotina devolve a lista sem passar pelo cargo. */
    expect(dia).toMatch(/if \(filtro === 'tudo' && parte !== 'dia'\) return lista\.filter\(\(e\) => parteDoDia\(e\.at\) === parte\);\s*return lista;/);
    /* E quem vê só o seu trabalho é avisado de onde está o resto. */
    expect(dia).toMatch(/A rotina inteira da casa está em Toda a rotina/);
  });

  it('a Saúde está na barra da Enfermagem, e a portaria abre a barra pelo portão', () => {
    const app = ler('App.tsx');
    expect(app).toMatch(/me\.role === 'enfermagem' \? \[\{ aba: 'saude'/);
    /* Os encontros de alinhamento vão por último na barra de quem não tem abas do turno. */
    expect(app).toMatch(/Number\(a\.aba === 'encontros'\) - Number\(b\.aba === 'encontros'\)/);
  });

  it('os avisos do alto nascem fechados, pela mesma caixa', () => {
    const caixa = ler('aviso-que-abre.tsx');
    expect(caixa).toMatch(/aberto: inicial = false/);
    expect(caixa).toMatch(/aria-expanded=\{aberto\}/);
    const onde: Array<[string, string]> = [
      ['screens/Dia.tsx', 'passou-da-hora'],
      ['screens/Dia.tsx', 'aniversarios'],
      ['screens/Acolhidos.tsx', 'saidas-de-hoje'],
      ['screens/Acolhidos.tsx', 'com-a-familia'],
      ['screens/Ocorrencias.tsx', 'falta-o-seu-relato'],
    ];
    for (const [arquivo, chave] of onde) {
      const texto = ler(arquivo);
      const trecho = texto.slice(texto.indexOf(`chave="${chave}"`) - 20, texto.indexOf(`chave="${chave}"`) + 400);
      expect(trecho).toMatch(/<AvisoQueAbre/);
      /* Nenhum deles nasce aberto. */
      expect(trecho.split('>')[0]).not.toMatch(/\baberto\b/);
    }
  });
});
