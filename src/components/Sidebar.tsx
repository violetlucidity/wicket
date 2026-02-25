'use client'

import { useState } from 'react'
import type { Tag } from '@/types/database'

const TAG_COLORS = [
  '#6366f1', '#ec4899', '#f59e0b', '#10b981', '#3b82f6',
  '#ef4444', '#8b5cf6', '#14b8a6',
]

interface SidebarProps {
  tags:              Tag[]
  filter:            string
  activeTag:         string | null
  onFilterChange:    (f: string) => void
  onTagSelect:       (id: string) => void
  onNewTag:          () => void
  onShowPdfUploader: () => void
  onShowReview:      () => void
}

export default function Sidebar({
  tags, filter, activeTag,
  onFilterChange, onTagSelect, onNewTag, onShowPdfUploader, onShowReview
}: SidebarProps) {
  const [newTagName,  setNewTagName]  = useState('')
  const [newTagColor, setNewTagColor] = useState(TAG_COLORS[0])
  const [showForm,    setShowForm]    = useState(false)
  const [creating,    setCreating]    = useState(false)

  async function createTag() {
    if (!newTagName.trim()) return
    setCreating(true)
    await fetch('/api/tags', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ name: newTagName.trim(), color: newTagColor }),
    })
    setNewTagName('')
    setShowForm(false)
    setCreating(false)
    onNewTag()
  }

  const navBtn = (label: string, f: string, icon: string) => (
    <button
      key={f}
      onClick={() => onFilterChange(f)}
      className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
        filter === f && !activeTag
          ? 'bg-indigo-600 text-white'
          : 'text-gray-400 hover:text-white hover:bg-gray-800'
      }`}
    >
      <span>{icon}</span> {label}
    </button>
  )

  return (
    <aside className="w-56 shrink-0 bg-gray-900 border-r border-gray-800 flex flex-col overflow-y-auto">
      <nav className="p-3 space-y-1">
        {navBtn('All',      'all',      '📋')}
        {navBtn('Unread',   'unread',   '🔵')}
        {navBtn('Archived', 'archived', '🗄️')}

        <button
          onClick={onShowReview}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
        >
          <span>🧠</span> Review (SR)
        </button>

        <button
          onClick={onShowPdfUploader}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-400 hover:text-white hover:bg-gray-800 transition-colors"
        >
          <span>📄</span> PDF → EPUB
        </button>
      </nav>

      <div className="px-3 pt-4 pb-2">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Tags</span>
          <button
            onClick={() => setShowForm(v => !v)}
            className="text-gray-500 hover:text-white text-lg leading-none"
          >
            +
          </button>
        </div>

        {showForm && (
          <div className="mb-3 space-y-2">
            <input
              autoFocus
              value={newTagName}
              onChange={e => setNewTagName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && createTag()}
              placeholder="Tag name"
              className="w-full bg-gray-800 border border-gray-700 rounded-md px-2 py-1.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-indigo-500"
            />
            <div className="flex gap-1 flex-wrap">
              {TAG_COLORS.map(c => (
                <button
                  key={c}
                  onClick={() => setNewTagColor(c)}
                  className={`w-5 h-5 rounded-full border-2 transition-colors ${newTagColor === c ? 'border-white' : 'border-transparent'}`}
                  style={{ background: c }}
                />
              ))}
            </div>
            <button
              onClick={createTag}
              disabled={creating || !newTagName.trim()}
              className="w-full bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm py-1.5 rounded-md"
            >
              {creating ? 'Creating…' : 'Create'}
            </button>
          </div>
        )}

        <div className="space-y-0.5">
          {tags.map(tag => (
            <button
              key={tag.id}
              onClick={() => onTagSelect(tag.id)}
              className={`w-full flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm transition-colors ${
                activeTag === tag.id
                  ? 'bg-gray-700 text-white'
                  : 'text-gray-400 hover:text-white hover:bg-gray-800'
              }`}
            >
              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: tag.color }} />
              {tag.name}
            </button>
          ))}
        </div>
      </div>
    </aside>
  )
}
