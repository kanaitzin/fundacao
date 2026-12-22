/**
 * Os cargos que um ensaio vai medir: os que existem no seletor, ou só os pedidos em
 * ENSAIO_CARGOS. Cargo pedido que não existe reprova. Até a fase 396 ele era só ignorado, e
 * `ENSAIO_CARGOS=tecnica` (a chave é `equipe_tecnica`) terminava dizendo "nenhum achado" com
 * zero telas medidas.
 */
export function cargosDoEnsaio(existentes, pedidos, valorDe = (c) => c.valor) {
  const valores = existentes.map(valorDe);
  if (!valores.length) {
    console.error('✗ Nenhum cargo no seletor: o ensaio não mediu nada.');
    process.exit(1);
  }
  if (!pedidos?.length) return existentes;
  const semNome = pedidos.filter((p) => !valores.includes(p));
  if (semNome.length) {
    console.error(`✗ Cargo que não existe em ENSAIO_CARGOS: ${semNome.join(', ')}. Os que existem: ${valores.join(', ')}.`);
    process.exit(1);
  }
  return existentes.filter((c) => pedidos.includes(valorDe(c)));
}
