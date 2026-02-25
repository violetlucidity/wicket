import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import nodemailer from 'nodemailer'
import Epub from 'epub-gen-memory'
import PDFParser from 'pdf2json'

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

async function parsePdf(buffer: Buffer): Promise<{ title: string; pages: string[] }> {
  return new Promise((resolve, reject) => {
    const parser = new PDFParser()
    parser.on('pdfParser_dataError', reject)
    parser.on('pdfParser_dataReady', (data) => {
      const pages: string[] = data.Pages.map((page: { Texts: { R: { T: string }[] }[] }) =>
        page.Texts.map(t => decodeURIComponent(t.R.map((r) => r.T).join(''))).join(' ')
      )
      resolve({ title: data.Meta?.Title ?? 'Untitled PDF', pages })
    })
    parser.parseBuffer(buffer)
  })
}

export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const formData = await req.formData()
  const file = formData.get('file') as File | null

  if (!file || file.type !== 'application/pdf') {
    return NextResponse.json({ error: 'A PDF file is required' }, { status: 400 })
  }

  const buffer = Buffer.from(await file.arrayBuffer())
  let title = 'Untitled'
  let chapters: { title: string; content: string }[] = []

  try {
    const parsed = await parsePdf(buffer)
    title = parsed.title

    // Group pages into chapters (~10 pages each)
    const chunkSize = 10
    for (let i = 0; i < parsed.pages.length; i += chunkSize) {
      const chunk = parsed.pages.slice(i, i + chunkSize)
      chapters.push({
        title:   `Pages ${i + 1}–${Math.min(i + chunkSize, parsed.pages.length)}`,
        content: `<p>${chunk.join('</p><p>')}</p>`,
      })
    }
  } catch (err) {
    return NextResponse.json({ error: `PDF parsing failed: ${String(err)}` }, { status: 500 })
  }

  if (chapters.length === 0) {
    return NextResponse.json({ error: 'No text content found in PDF' }, { status: 422 })
  }

  // Generate EPUB
  const epubBuffer = await Epub(
    { title, author: 'ReadLater PDF Converter', lang: 'en' },
    chapters
  )

  const sendToKindle = formData.get('sendToKindle') === 'true'

  if (sendToKindle) {
    const kindleEmail = process.env.KINDLE_EMAIL
    const fromEmail   = process.env.KINDLE_FROM_EMAIL

    if (!kindleEmail || !fromEmail) {
      return NextResponse.json({ error: 'Kindle email not configured' }, { status: 500 })
    }

    const transport = getTransport()
    await transport.sendMail({
      from:    fromEmail,
      to:      kindleEmail,
      subject: title,
      text:    `Your PDF "${title}" converted to EPUB`,
      attachments: [{
        filename:    `${title.replace(/[^a-z0-9]/gi, '_').slice(0, 80)}.epub`,
        content:     epubBuffer,
        contentType: 'application/epub+zip',
      }],
    })

    return NextResponse.json({ ok: true, message: 'EPUB sent to Kindle' })
  }

  // Return EPUB for direct download
  return new NextResponse(new Uint8Array(epubBuffer), {
    headers: {
      'Content-Type':        'application/epub+zip',
      'Content-Disposition': `attachment; filename="${title.replace(/[^a-z0-9]/gi, '_').slice(0, 80)}.epub"`,
    },
  })
}
