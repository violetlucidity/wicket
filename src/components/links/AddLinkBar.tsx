'use client'

import { useState } from 'react'

interface Props {
  onSave:         (url: string) => Promise<void>
  query:          string
  onQueryChange:  (q: string)   => void
}

export default function AddLinkBar({ onSave, query, onQueryChange }: Props) {
  const [url,     setUrl]     = useState('')
  const [saving,  setSaving]  = useState(false)
  const [isSearch, setIsSearch] = useState(false)

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!url.trim()) return
    setSaving(true)
    await onSave(url.trim())
    setUrl('')
    setSaving(false)
  }

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <button
          onClick={() => setIsSearch(false)}
          className={`text-sm px-3 py-1.5 rounded-md transition-colors ${!isSearch ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-white'}`}
        >
          Save URL
        </button>
        <button
          onClick={() => setIsSearch(true)}
          className={`text-sm px-3 py-1.5 rounded-md transition-colors ${isSearch ? 'bg-indigo-600 text-white' : 'text-gray-400 hover:text-white'}`}
        >
          Search
        </button>
      </div>

      {isSearch ? (
        <input
          value={query}
          onChange={e => onQueryChange(e.target.value)}
          placeholder="Search your links…"
          className="w-full bg-gray-900 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500"
        />
      ) : (
        <form onSubmit={handleSave} className="flex gap-2">
          <input
            value={url}
            onChange={e => setUrl(e.target.value)}
            placeholder="Paste a URL to save…"
            type="url"
            className="flex-1 bg-gray-900 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            disabled={saving || !url.trim()}
            className="bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white px-5 py-3 rounded-xl font-medium transition-colors"
          >
            {saving ? '…' : 'Save'}
          </button>
        </form>
      )}
    </div>
  )
}
