/**
 * OS ENCONTROS E AS VISITAS (fase 352, pedido do dono em 05/12). A regra mora aqui, sem
 * importar nada, para a tela e o servidor lerem a mesma lista. O banco repete as listas em
 * `app_registrar_encontro_ou_visita` e na política de leitura (people/1758).
 */
export const TIPOS_DE_ENCONTRO = {
  encontro_familiar: 'Encontro familiar',
  visita_familiar: 'Visita familiar',
  visita_institucional: 'Visita institucional',
} as const;
export type TipoDeEncontro = keyof typeof TIPOS_DE_ENCONTRO;

/** Onde foi, dito do jeito de cada tipo. */
export function rotuloDoLocal(tipo: string, local: string): string {
  if (tipo === 'visita_institucional') return local === 'na_casa' ? 'O órgão veio à casa' : 'A criança foi ao órgão';
  if (tipo === 'visita_familiar') return local === 'na_casa' ? 'A família veio à casa' : 'A criança foi à família';
  return local === 'na_casa' ? 'Na casa' : 'Fora da casa';
}

/** Quem escreve: quem acompanhou. */
export const ESCREVE_ENCONTRO = ['equipe_tecnica', 'coordenador', 'gestor_geral', 'lider_diurno', 'lider_noturno_geral', 'educador'];
/** Quem lê: quem cuida da criança, mais a Enfermagem. A portaria e a cozinha não. */
export const LE_ENCONTRO = [...ESCREVE_ENCONTRO, 'enfermagem'];
