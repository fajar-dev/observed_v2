/** Public product identity. Connection settings and persisted monitoring data have independent contracts. */
export const product = {
  name: 'Observed',
  title: 'Observed · Custom Dashboards',
  description:
    'Build custom dashboards with InfluxDB data, explore time-series metrics, and receive email alerts.',
  tagline: 'Your data, your dashboards.',
  themeColor: '#2D4E6F',
  language: 'en',
  locale: 'en_US',
  logo: '/logo-full.png',
  emailLogo: 'https://res.cloudinary.com/do8klrf5z/image/upload/v1795765045/logo-full_ypfg5v.png'
} as const

export function productPageTitle(title: string) {
  return `${title} · ${product.name}`
}
