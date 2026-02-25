import * as cheerio from 'cheerio'

export interface OGMetadata {
  title:       string | null
  description: string | null
  image:       string | null
  siteName:    string | null
  favicon:     string | null
}

export async function fetchOGMetadata(url: string): Promise<OGMetadata> {
  const meta: OGMetadata = { title: null, description: null, image: null, siteName: null, favicon: null }

  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'ReadLater/1.0 (+https://github.com/readlater)' },
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) return meta

    const contentType = res.headers.get('content-type') ?? ''
    if (!contentType.includes('text/html')) return meta

    const html = await res.text()
    const $    = cheerio.load(html)

    const og  = (prop: string) => $(`meta[property="og:${prop}"]`).attr('content') ?? null
    const tw  = (name: string) => $(`meta[name="twitter:${name}"]`).attr('content') ?? null
    const std = (name: string) => $(`meta[name="${name}"]`).attr('content') ?? null

    meta.title       = og('title') ?? tw('title') ?? ($('title').text().trim() || null)
    meta.description = og('description') ?? tw('description') ?? std('description') ?? null
    meta.image       = og('image')       ?? tw('image:src') ?? tw('image') ?? null
    meta.siteName    = og('site_name')   ?? null

    // Favicon — prefer apple-touch-icon, then shortcut icon, then /favicon.ico
    const origin = new URL(url).origin
    const faviconHref =
      $('link[rel="apple-touch-icon"]').attr('href') ??
      $('link[rel~="icon"]').first().attr('href') ??
      '/favicon.ico'

    meta.favicon = faviconHref.startsWith('http')
      ? faviconHref
      : `${origin}${faviconHref.startsWith('/') ? '' : '/'}${faviconHref}`

    // Resolve relative image URLs
    if (meta.image && !meta.image.startsWith('http')) {
      meta.image = `${origin}${meta.image.startsWith('/') ? '' : '/'}${meta.image}`
    }
  } catch {
    // Network or parse errors — return whatever we have
  }

  return meta
}
