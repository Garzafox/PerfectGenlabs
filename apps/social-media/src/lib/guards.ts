export const oneOf =
  <const T extends readonly string[]>(options: T) =>
  (value: string): value is T[number] =>
    options.some((option) => option === value)

export function omitUndefined<Value extends object>(value: Value): { [Key in keyof Value]?: Exclude<Value[Key], undefined> } {
  const result = {}
  for (const [key, entry] of Object.entries(value)) {
    if (entry !== undefined) Reflect.set(result, key, entry)
  }
  return result
}
