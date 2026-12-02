export function withDefaultQueryFn<Options extends { queryFn?: unknown }>(options: Options): Omit<Options, 'queryFn'> {
  const { queryFn: _queryFn, ...rest } = options
  return rest
}
