import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { fetchOGMetadata } from '@/lib/og'

// GET /api/links — list links with optional filters
export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const filter   = searchParams.get('filter') ?? 'all'   // all | unread | archived
  const tagId    = searchParams.get('tag')
  const query    = searchParams.get('q')
  const limit    = parseInt(searchParams.get('limit') ?? '50')
  const offset   = parseInt(searchParams.get('offset') ?? '0')

  // Full-text search path
  if (query) {
    const { data, error } = await supabase.rpc('search_links', {
      p_user_id: user.id,
      p_query:   query,
      p_limit:   limit,
      p_offset:  offset,
    })
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json({ links: data })
  }

  // Base query
  let q = supabase
    .from('links')
    .select(`*, tags:link_tags(tag:tags(*))`)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1)

  if (filter === 'unread')   q = q.eq('is_read', false).eq('is_archived', false)
  if (filter === 'archived') q = q.eq('is_archived', true)
  if (filter === 'all')      q = q.eq('is_archived', false)

  if (tagId) {
    const { data: taggedLinks } = await supabase
      .from('link_tags')
      .select('link_id')
      .eq('tag_id', tagId)
    const ids = (taggedLinks ?? []).map(t => t.link_id)
    q = q.in('id', ids.length ? ids : ['00000000-0000-0000-0000-000000000000'])
  }

  const { data, error } = await q
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Flatten tag join structure
  const links = (data ?? []).map(link => ({
    ...link,
    tags: ((link.tags as unknown) as { tag: unknown }[]).map(t => t.tag),
  }))

  return NextResponse.json({ links })
}

// POST /api/links — save a new link
export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const body = await req.json()
  const { url, tagIds } = body as { url: string; tagIds?: string[] }

  if (!url) return NextResponse.json({ error: 'url is required' }, { status: 400 })

  // Fetch OG metadata
  const meta = await fetchOGMetadata(url)

  const { data: link, error } = await supabase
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

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Attach tags
  if (tagIds && tagIds.length > 0) {
    await supabase.from('link_tags').insert(
      tagIds.map(tag_id => ({ link_id: link.id, tag_id }))
    )
  }

  return NextResponse.json({ link }, { status: 201 })
}
