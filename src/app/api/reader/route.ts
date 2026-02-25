import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { JSDOM } from 'jsdom'
import { Readability } from '@mozilla/readability'

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { linkId, url } = await req.json() as { linkId: string; url: string }
  if (!linkId || !url) return NextResponse.json({ error: 'linkId and url required' }, { status: 400 })

  // Check cache first
  const { data: existing } = await supabase
    .from('links')
    .select('reader_html')
    .eq('id', linkId)
    .eq('user_id', user.id)
    .single()

  if (existing?.reader_html) {
    return NextResponse.json({ html: existing.reader_html })
  }

  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; ReadLater/1.0)' },
      signal: AbortSignal.timeout(10000),
    })
    const html = await res.text()

    const dom     = new JSDOM(html, { url })
    const reader  = new Readability(dom.window.document)
    const article = reader.parse()

    if (!article) {
      return NextResponse.json({ error: 'Could not parse article' }, { status: 422 })
    }

    // Cache in DB
    await supabase
      .from('links')
      .update({ reader_html: article.content })
      .eq('id', linkId)
      .eq('user_id', user.id)

    return NextResponse.json({
      html:    article.content,
      title:   article.title,
      byline:  article.byline,
      excerpt: article.excerpt,
    })
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
