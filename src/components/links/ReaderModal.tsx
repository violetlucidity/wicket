'use client'

import { useState, useEffect } from 'react'
import type { LinkWithTags } from '@/types/database'

interface Props {
  link:    LinkWithTags
  onClose: () => void
}

export default function ReaderModal({ link, onClose }: Props) {
  const [html,    setHtml]    = useState<string | null>(link.reader_html)
  const [loading, setLoading] = useState(!link.reader_html)
  const [error,   setError]   = useState<string | null>(null)

  useEffect(() => {
    if (html) return
    setLoading(true)
    fetch('/api/reader', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ linkId: link.id, url: link.url }),
    })
      .then(r => r.json())
      .then(d => {
        if (d.error) setError(d.error)
        else setHtml(d.html)
      })
      .catch(err => setError(String(err)))
      .finally(() => setLoading(false))
  }, [link, html])

  function handleKindle() {
    fetch('/api/kindle', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ linkId: link.id }),
    }).then(r => r.json()).then(d => alert(d.ok ? 'Sent to Kindle!' : `Error: ${d.error}`))
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-gray-900 rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden border border-gray-700"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800 shrink-0">
          <div className="flex-1 min-w-0">
            <h2 className="text-base font-semibold text-white truncate">{link.title ?? link.url}</h2>
            <a href={link.url} target="_blank" rel="noopener noreferrer" className="text-xs text-gray-400 hover:text-indigo-300 truncate block">
              {link.url}
            </a>
          </div>
          <div className="flex items-center gap-3 ml-4 shrink-0">
            <button
              onClick={handleKindle}
              className="text-sm text-gray-400 hover:text-orange-400 transition-colors"
              title="Send to Kindle"
            >
              Send to Kindle
            </button>
            <button onClick={onClose} className="text-gray-400 hover:text-white text-xl leading-none">×</button>
          </div>
        </div>

        {/* Body */}
        <div className="overflow-y-auto flex-1 px-8 py-6">
          {loading && (
            <div className="flex items-center justify-center py-16 text-gray-400">
              <div className="animate-spin w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full mr-3" />
              Fetching article…
            </div>
          )}
          {error && (
            <div className="text-red-400 text-sm py-8 text-center">
              <p className="mb-2">Could not extract article content.</p>
              <p className="text-gray-500">{error}</p>
              <a href={link.url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block text-indigo-400 hover:underline">
                Open original page
              </a>
            </div>
          )}
          {html && !loading && (
            <div
              className="prose prose-invert prose-sm max-w-none reader-content"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          )}
        </div>
      </div>
    </div>
  )
}
