import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// PATCH /api/links/[id] — update read state, archive, tags, etc.
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params
  const body = await req.json()
  const { is_read, is_archived, tagIds } = body

  const updates: Record<string, unknown> = {}
  if (typeof is_read !== 'undefined') {
    updates.is_read = is_read
    updates.read_at = is_read ? new Date().toISOString() : null
  }
  if (typeof is_archived !== 'undefined') updates.is_archived = is_archived

  if (Object.keys(updates).length > 0) {
    const { error } = await supabase
      .from('links')
      .update(updates)
      .eq('id', id)
      .eq('user_id', user.id)
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  }

  // Replace tags if provided
  if (Array.isArray(tagIds)) {
    await supabase.from('link_tags').delete().eq('link_id', id)
    if (tagIds.length > 0) {
      await supabase.from('link_tags').insert(
        tagIds.map(tag_id => ({ link_id: id, tag_id }))
      )
    }
  }

  return NextResponse.json({ ok: true })
}

// DELETE /api/links/[id]
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { id } = await params

  const { error } = await supabase
    .from('links')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
