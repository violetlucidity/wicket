'use client'

import { useState, useRef } from 'react'

export default function PdfUploader({ onClose }: { onClose: () => void }) {
  const [file,       setFile]       = useState<File | null>(null)
  const [status,     setStatus]     = useState<'idle' | 'uploading' | 'done' | 'error'>('idle')
  const [sendKindle, setSendKindle] = useState(true)
  const [message,    setMessage]    = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!file) return
    setStatus('uploading')

    const fd = new FormData()
    fd.append('file', file)
    fd.append('sendToKindle', String(sendKindle))

    const res = await fetch('/api/pdf-to-epub', { method: 'POST', body: fd })

    if (sendKindle) {
      const d = await res.json()
      if (res.ok) { setStatus('done'); setMessage('EPUB sent to your Kindle!') }
      else         { setStatus('error'); setMessage(d.error ?? 'Unknown error') }
    } else {
      if (res.ok) {
        const blob = await res.blob()
        const url  = URL.createObjectURL(blob)
        const a    = document.createElement('a')
        a.href     = url
        a.download = file.name.replace('.pdf', '.epub')
        a.click()
        URL.revokeObjectURL(url)
        setStatus('done')
        setMessage('EPUB downloaded!')
      } else {
        const d = await res.json()
        setStatus('error')
        setMessage(d.error ?? 'Unknown error')
      }
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-gray-900 rounded-2xl w-full max-w-md border border-gray-700 p-6"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-white font-semibold">PDF → EPUB Converter</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-xl">×</button>
        </div>

        {status === 'done' && (
          <div className="text-green-400 text-center py-6">
            <p className="text-3xl mb-2">✓</p>
            <p>{message}</p>
            <button onClick={onClose} className="mt-4 text-indigo-400 hover:text-indigo-300 text-sm">Close</button>
          </div>
        )}

        {status === 'error' && (
          <div className="text-red-400 text-center py-4">
            <p className="mb-2">Error: {message}</p>
            <button onClick={() => setStatus('idle')} className="text-sm text-gray-400 hover:text-white">Try again</button>
          </div>
        )}

        {(status === 'idle' || status === 'uploading') && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div
              className="border-2 border-dashed border-gray-700 rounded-xl p-8 text-center cursor-pointer hover:border-indigo-500 transition-colors"
              onClick={() => inputRef.current?.click()}
            >
              <p className="text-3xl mb-2">📄</p>
              {file ? (
                <p className="text-sm text-white">{file.name}</p>
              ) : (
                <p className="text-sm text-gray-400">Click to select a PDF file</p>
              )}
              <input
                ref={inputRef}
                type="file"
                accept="application/pdf"
                className="hidden"
                onChange={e => setFile(e.target.files?.[0] ?? null)}
              />
            </div>

            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={sendKindle}
                onChange={e => setSendKindle(e.target.checked)}
                className="w-4 h-4 accent-indigo-500"
              />
              <span className="text-sm text-gray-300">Send EPUB to my Kindle</span>
            </label>
            {!sendKindle && (
              <p className="text-xs text-gray-500">EPUB will be downloaded to your browser.</p>
            )}

            <button
              type="submit"
              disabled={!file || status === 'uploading'}
              className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white py-2.5 rounded-xl font-medium transition-colors"
            >
              {status === 'uploading' ? 'Converting…' : sendKindle ? 'Convert & Send to Kindle' : 'Convert & Download'}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
