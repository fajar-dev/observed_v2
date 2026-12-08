const tile = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==',
  'base64'
)

/** Exercise Leaflet without accessing public tile infrastructure. */
export async function mockMapTiles(target) {
  for (const url of ['https://tile.openstreetmap.org/**', 'https://tiles.example.test/**']) {
    await target.route(url, route =>
      route.fulfill({
        contentType: 'image/png',
        body: tile
      })
    )
  }
}
