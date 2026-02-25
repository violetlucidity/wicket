'use client'

import { useState } from 'react'
import type { LinkWithTags, Tag } from '@/types/database'

interface Props {
  link:          LinkWithTags
  tags:          Tag[]
  onToggleRead:  (l: LinkWithTags) => void
  onArchive:     (l: LinkWithTags) => void
  onDelete:      (l: LinkWithTags) => void
  onOpenReader:  (l: LinkWithTags) => void
  onTagsChanged: () => void
}

const isYouTube = (url: string) =>
  url.includes('youtube.com') || url.includes('youtu.be')

export default function LinkCard({
  link, tags, onToggleRead, onArchive, onDelete, onOpenReader, onTagsChanged
}: Props) {
  const [showTagPicker, setShowTagPicker] = useState(false)
  const [saving,        setSaving]        = useState(false)

  const domain = (() => {
    try { return new URL(link.url).hostname.replace('www.', '') }
    catch { return link.url }
  })()

  async function handleKindle() {
    const res = await fetch('/api/kindle', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ linkId: link.id }),
    })
    const data = await res.json()
    alert(res.ok ? 'Sent to Kindle!' : `Error: ${data.error}`)
  }

  async function handleYTSummarise() {
    setSaving(true)
    const res = await fetch('/api/youtube', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ url: link.url, linkId: link.id }),
    })
    setSaving(false)
    if (res.ok) onOpenReader(link)
    else {
      const d = await res.json()
      alert(`Error: ${d.error}`)
    }
  }

  async function toggleTag(tagId: string) {
    const hasTag = link.tags.some(t => t.id === tagId)
    const newIds = hasTag
      ? link.tags.filter(t => t.id !== tagId).map(t => t.id)
      : [...link.tags.map(t => t.id), tagId]

    await fetch(`/api/links/${link.id}`, {
      method:  'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ tagIds: newIds }),
    })
    onTagsChanged()
  }

  function handleAnnaSearch() {
    const title = link.title ?? domain
    window.open(`https://annas-archive.org/search?q=${encodeURIComponent(title)}`, '_blank')
  }

  return (
    <div className={`bg-gray-900 border rounded-xl overflow-hidden flex flex-col transition-all hover:border-gray-600 ${
      link.is_read ? 'border-gray-800 opacity-75' : 'border-gray-700'
    }`}>
      {/* Image */}
      {link.image_url && (
        <div className="h-36 overflow-hidden bg-gray-800 shrink-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={link.image_url}
            alt={link.title ?? ''}
            className="w-full h-full object-cover"
            onError={e => { (e.target as HTMLImageElement).style.display = 'none' }}
          />
        </div>
      )}

      <div className="p-4 flex flex-col flex-1">
        {/* Site + read indicator */}
        <div className="flex items-center gap-2 mb-2">
          {link.favicon_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={link.favicon_url} alt="" className="w-4 h-4" onError={e => { (e.target as HTMLImageElement).style.display = 'none' }} />
          )}
          <span className="text-xs text-gray-500 truncate">{link.site_name ?? domain}</span>
          {!link.is_read && <span className="ml-auto w-2 h-2 rounded-full bg-indigo-500 shrink-0" />}
        </div>

        {/* Title */}
        <a
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-sm font-semibold text-gray-100 hover:text-indigo-300 line-clamp-2 mb-1 transition-colors"
        >
          {link.title ?? link.url}
        </a>

        {/* Description */}
        {link.description && (
          <p className="text-xs text-gray-400 line-clamp-2 mb-3">{link.description}</p>
        )}

        {/* Tags */}
        {link.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-3">
            {link.tags.map(t => (
              <span
                key={t.id}
                className="text-xs px-2 py-0.5 rounded-full text-white"
                style={{ background: t.color }}
              >
                {t.name}
              </span>
            ))}
          </div>
        )}

        <div className="mt-auto pt-2 border-t border-gray-800 flex items-center gap-2 flex-wrap">
          {/* Reader view */}
          <button
            onClick={() => onOpenReader(link)}
            className="text-xs text-gray-400 hover:text-white transition-colors"
            title="Reader view"
          >
            📖
          </button>

          {/* Mark read */}
          <button
            onClick={() => onToggleRead(link)}
            className="text-xs text-gray-400 hover:text-white transition-colors"
            title={link.is_read ? 'Mark unread' : 'Mark read'}
          >
            {link.is_read ? '✓' : '○'}
          </button>

          {/* YouTube summarise */}
          {isYouTube(link.url) && (
            <button
              onClick={handleYTSummarise}
              disabled={saving}
              className="text-xs text-gray-400 hover:text-yellow-400 transition-colors"
              title="Summarise with Claude"
            >
              {saving ? '…' : '▶ AI'}
            </button>
          )}

          {/* Send to Kindle */}
          <button
            onClick={handleKindle}
            className="text-xs text-gray-400 hover:text-orange-400 transition-colors"
            title="Send to Kindle"
          >
            📱
          </button>

          {/* Anna's Archive search */}
          <button
            onClick={handleAnnaSearch}
            className="text-xs text-gray-400 hover:text-green-400 transition-colors"
            title="Search on Anna's Archive"
          >
            🔍
          </button>

          {/* Tag picker */}
          <div className="relative">
            <button
              onClick={() => setShowTagPicker(v => !v)}
              className="text-xs text-gray-400 hover:text-white transition-colors"
              title="Manage tags"
            >
              🏷️
            </button>
            {showTagPicker && (
              <div className="absolute bottom-6 left-0 z-10 bg-gray-800 border border-gray-700 rounded-lg p-2 min-w-36 shadow-xl">
                {tags.length === 0 && (
                  <p className="text-xs text-gray-500 px-2">No tags yet</p>
                )}
                {tags.map(tag => {
                  const has = link.tags.some(t => t.id === tag.id)
                  return (
                    <button
                      key={tag.id}
                      onClick={() => toggleTag(tag.id)}
                      className="w-full flex items-center gap-2 px-2 py-1.5 rounded text-xs text-left hover:bg-gray-700 transition-colors"
                    >
                      <span className="w-2 h-2 rounded-full" style={{ background: tag.color }} />
                      <span className="text-gray-300">{tag.name}</span>
                      {has && <span className="ml-auto text-indigo-400">✓</span>}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Archive */}
          <button
            onClick={() => onArchive(link)}
            className="text-xs text-gray-400 hover:text-yellow-400 transition-colors ml-auto"
            title="Archive"
          >
            🗄️
          </button>

          {/* Delete */}
          <button
            onClick={() => { if (confirm('Delete this link?')) onDelete(link) }}
            className="text-xs text-gray-400 hover:text-red-400 transition-colors"
            title="Delete"
          >
            🗑️
          </button>
        </div>
      </div>
    </div>
  )
}
