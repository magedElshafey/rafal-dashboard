export function countryQueryKey<T extends string>(domain: T, code?: string) {
  return code ? ([domain, 'country', code] as const) : ([domain] as const)
}
