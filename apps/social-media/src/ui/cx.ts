export const cx = (...names: Array<string | false | undefined>): string => names.filter(Boolean).join(' ')
