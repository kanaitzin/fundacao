/**
 * O REGISTRAR, SEM CARREGAR O PERFIL JUNTO (fase 395).
 *
 * O `registrar-de-fora.tsx` abre as folhas do perfil, e o perfil é a maior parte do sistema. Tela
 * que mostra o botão importa daqui: importar de lá dá uma volta (o Dia usa a Saúde, que usa o
 * Registrar, que usa o perfil, que usa o Dia) e junta as quatro numa peça só.
 */
import { sobDemanda } from './tela-sob-demanda';

export const Registrar = sobDemanda(
  () => import('./registrar-de-fora').then((m) => m.Registrar), { discreta: true });
