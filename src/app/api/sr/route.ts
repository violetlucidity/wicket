import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// SM-2 spaced repetition algorithm
function sm2(
  currentInterval: number,
  currentEase:     number,
  rating:          number   // 1 (forgot) – 5 (perfect)
): { interval: number; ease: number; dueAt: Date } {
  let ease     = currentEase
  let interval = currentInterval

  if (rating >= 3) {
    interval = interval === 1 ? 6 : Math.round(interval * ease)
    ease = Math.max(1.3, ease + 0.1 - (5 - rating) * (0.08 + (5 - rating) * 0.02))
  } else {
    // Failed — restart
    interval = 1
    ease = Math.max(1.3, ease - 0.2)
  }

  const dueAt = new Date()
  dueAt.setDate(dueAt.getDate() + interval)

  return { interval, ease, dueAt }
}

// POST /api/sr — submit a review rating for a link
export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { linkId, rating } = await req.json() as { linkId: string; rating: number }

  if (!linkId || typeof rating !== 'number' || rating < 1 || rating > 5) {
    return NextResponse.json({ error: 'linkId and rating (1-5) required' }, { status: 400 })
  }

  const { data: link } = await supabase
    .from('links')
    .select('sr_interval, sr_ease')
    .eq('id', linkId)
    .eq('user_id', user.id)
    .single()

  if (!link) return NextResponse.json({ error: 'Link not found' }, { status: 404 })

  const next = sm2(link.sr_interval, link.sr_ease, rating)

  await Promise.all([
    supabase.from('links').update({
      sr_interval: next.interval,
      sr_ease:     next.ease,
      sr_due_at:   next.dueAt.toISOString(),
    }).eq('id', linkId).eq('user_id', user.id),

    supabase.from('sr_reviews').insert({
      link_id:  linkId,
      user_id:  user.id,
      rating,
    }),
  ])

  return NextResponse.json({ dueAt: next.dueAt, interval: next.interval })
}

// GET /api/sr — get links due for review
export async function GET() {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data, error } = await supabase
    .from('links')
    .select('*, tags:link_tags(tag:tags(*))')
    .eq('user_id', user.id)
    .lte('sr_due_at', new Date().toISOString())
    .order('sr_due_at')
    .limit(20)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const links = (data ?? []).map(link => ({
    ...link,
    tags: ((link.tags as unknown) as { tag: unknown }[]).map(t => t.tag),
  }))

  return NextResponse.json({ links })
}
