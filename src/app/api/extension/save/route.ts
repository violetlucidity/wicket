import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { fetchOGMetadata } from '@/lib/og'

// This endpoint is called by the browser extension.
// Auth is via a shared secret + user token (not session cookies).
export async function POST(req: NextRequest) {
  const authHeader = req.headers.get('authorization') ?? ''
  const secret     = req.headers.get('x-extension-secret') ?? ''

  if (secret !== process.env.EXTENSION_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const token = authHeader.replace('Bearer ', '').trim()
  if (!token) return NextResponse.json({ error: 'Missing user token' }, { status: 401 })

  // Verify the user token via admin client
  const admin = createAdminClient()
  const { data: { user }, error } = await admin.auth.getUser(token)
  if (error || !user) return NextResponse.json({ error: 'Invalid token' }, { status: 401 })

  const { url, tagIds } = await req.json() as { url: string; tagIds?: string[] }
  if (!url) return NextResponse.json({ error: 'url is required' }, { status: 400 })

  const meta = await fetchOGMetadata(url)

  const { data: link, error: insertErr } = await admin
    .from('links')
    .insert({
      user_id:     user.id,
      url,
      title:       meta.title,
      description: meta.description,
      image_url:   meta.image,
      site_name:   meta.siteName,
      favicon_url: meta.favicon,
    })
    .select()
    .single()

  if (insertErr) return NextResponse.json({ error: insertErr.message }, { status: 500 })

  if (tagIds && tagIds.length > 0) {
    await admin.from('link_tags').insert(
      tagIds.map(tag_id => ({ link_id: link.id, tag_id }))
    )
  }

  return NextResponse.json({ link }, { status: 201 })
}
