import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// Returns the current user's session access token for use in the browser extension
export async function GET() {
  const supabase = await createClient()
  const { data: { session }, error } = await supabase.auth.getSession()
  if (error || !session) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 })
  return NextResponse.json({ token: session.access_token })
}
