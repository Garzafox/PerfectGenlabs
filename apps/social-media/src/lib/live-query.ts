export function withQueryFn<Options extends { queryFn?: unknown }>(
  options: Options,
): Options & { queryFn: NonNullable<Options['queryFn']> } {
  const { queryFn } = options
  if (!queryFn) throw new Error('The query options have no queryFn.')
  return { ...options, queryFn }
}
