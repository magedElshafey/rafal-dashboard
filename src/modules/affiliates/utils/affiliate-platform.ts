export function normalizeAffiliatePlatform(value: string, websiteLabel: string) {
  const platform = value.trim()
  return platform === websiteLabel || platform.toLowerCase() === 'website' ? 'website' : platform.toLowerCase()
}
