/** Public product identity. Connection settings and persisted monitoring data have independent contracts. */
export const product = {
  name: 'Observed',
  title: 'Observed · Structural Health Monitoring System',
  description:
    'Observed is a Structural Health Monitoring System (SHMS) for visualizing sensor data, reviewing structural response trends, and receiving monitoring alerts.',
  tagline: 'Sensor data. Structural insight.',
  themeColor: '#2D4E6F',
  language: 'en',
  locale: 'en_US',
  logo: '/logo-full.png',
  supportUrl: 'https://amti.co.id',
  repositoryUrl: 'https://github.com/fajar-dev/observed_v2',
  emailLogo: 'https://res.cloudinary.com/do8klrf5z/image/upload/v1795765045/logo-full_ypfg5v.png'
} as const

export function productPageTitle(title: string) {
  return `${title} · ${product.name}`
}
