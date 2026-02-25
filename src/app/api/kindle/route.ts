import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import nodemailer from 'nodemailer'

// Determine transport: Resend SMTP or raw SMTP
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
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  })
}

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { linkId } = await req.json() as { linkId: string }
  if (!linkId) return NextResponse.json({ error: 'linkId required' }, { status: 400 })

  const { data: link, error: linkErr } = await supabase
    .from('links')
    .select('*')
    .eq('id', linkId)
    .eq('user_id', user.id)
    .single()

  if (linkErr || !link) return NextResponse.json({ error: 'Link not found' }, { status: 404 })

  if (!link.reader_html) {
    return NextResponse.json({ error: 'Fetch the reader view first before sending to Kindle' }, { status: 422 })
  }

  const title    = link.title ?? link.url
  const kindleEmail = process.env.KINDLE_EMAIL
  const fromEmail   = process.env.KINDLE_FROM_EMAIL

  if (!kindleEmail || !fromEmail) {
    return NextResponse.json({ error: 'Kindle email not configured' }, { status: 500 })
  }

  // Wrap in minimal HTML that Kindle can render
  const htmlBody = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>${title}</title></head>
<body>
<h1>${title}</h1>
<p><a href="${link.url}">${link.url}</a></p>
<hr/>
${link.reader_html}
</body>
</html>`

  const transport = getTransport()

  await transport.sendMail({
    from:    fromEmail,
    to:      kindleEmail,
    subject: title,
    html:    htmlBody,
    // Attach as .html so Kindle's Personal Document Service converts it
    attachments: [{
      filename:    `${title.replace(/[^a-z0-9]/gi, '_').slice(0, 80)}.html`,
      content:     htmlBody,
      contentType: 'text/html',
    }],
  })

  return NextResponse.json({ ok: true })
}
