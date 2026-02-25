import { NextRequest, NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import nodemailer from 'nodemailer'

// This route is called by a cron job (Vercel cron, external cron, etc.)
// Protected by a shared secret in the Authorization header.

function getTransport() {
  if (process.env.RESEND_API_KEY) {
    return nodemailer.createTransport({
      host: 'smtp.resend.com',
      port: 465,
      secure: true,
      auth: { user: 'resend', pass: process.env.RESEND_API_KEY },
    })
  }
  return nodemailer.createTransport({
    host:   process.env.SMTP_HOST,
    port:   parseInt(process.env.SMTP_PORT ?? '587'),
    secure: process.env.SMTP_PORT === '465',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  })
}

export async function POST(req: NextRequest) {
  const secret = req.headers.get('x-cron-secret')
  if (secret !== process.env.EXTENSION_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const admin = createAdminClient()

  // Get all users with links due today
  const { data: dueLinks, error } = await admin
    .from('links')
    .select('*')
    .lte('sr_due_at', new Date().toISOString())
    .not('sr_due_at', 'is', null)
    .limit(500)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  type DueLink = NonNullable<typeof dueLinks>[number]

  // Group by user
  const byUser = new Map<string, DueLink[]>()
  for (const link of dueLinks ?? []) {
    const arr = byUser.get(link.user_id) ?? []
    arr.push(link)
    byUser.set(link.user_id, arr)
  }

  const transport = getTransport()
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'
  let sent = 0

  for (const [, links] of byUser) {
    // We need the user's email — auth.users is accessible via admin
    const { data: { user } } = await admin.auth.admin.getUserById(links[0].user_id)
    if (!user?.email) continue

    const linkItems = links.slice(0, 10).map(l => `
      <li style="margin-bottom:16px;">
        <a href="${appUrl}?review=${l.id}" style="font-weight:bold;color:#6366f1;">${l.title ?? l.url}</a>
        <br/><small style="color:#888;">${l.url}</small>
      </li>`).join('')

    await transport.sendMail({
      from:    process.env.EMAIL_FROM,
      to:      user.email,
      subject: `ReadLater: ${links.length} article${links.length === 1 ? '' : 's'} due for review`,
      html: `
        <div style="font-family:sans-serif;max-width:600px;margin:0 auto;">
          <h2 style="color:#6366f1;">Time to revisit some articles</h2>
          <p>You have <strong>${links.length}</strong> article${links.length === 1 ? '' : 's'} due for spaced repetition review:</p>
          <ul style="padding-left:20px;">${linkItems}</ul>
          <p><a href="${appUrl}?filter=review" style="background:#6366f1;color:white;padding:12px 24px;border-radius:8px;text-decoration:none;display:inline-block;">Review now</a></p>
          <hr style="border-color:#eee;margin-top:32px;"/>
          <p style="color:#888;font-size:12px;">ReadLater spaced repetition · <a href="${appUrl}">Open app</a></p>
        </div>`,
    })
    sent++
  }

  return NextResponse.json({ ok: true, emailsSent: sent })
}
