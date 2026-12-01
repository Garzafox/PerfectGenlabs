export function requerir<T>(valor: T | null | undefined, que = 'valor'): T {
  if (valor === null || valor === undefined) throw new Error(`Falta ${que}`)
  return valor
}
