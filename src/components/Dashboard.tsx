'use client'

import { useState, useEffect, useCallback } from 'react'
import type { User } from '@supabase/supabase-js'
import type { LinkWithTags, Tag } from '@/types/database'
import { createClient } from '@/lib/supabase/client'
import LinkCard from './links/LinkCard'
import AddLinkBar from './links/AddLinkBar'
import Sidebar from './Sidebar'
import ReaderModal from './links/ReaderModal'
import SRReviewPanel from './links/SRReviewPanel'
import PdfUploader from './links/PdfUploader'

type Filter = 'all' | 'unread' | 'archived' | 'review'

export default function Dashboard({ user }: { user: User }) {
  const [links, setLinks]       = useState<LinkWithTags[]>([])
  const [tags, setTags]         = useState<Tag[]>([])
  const [filter, setFilter]     = useState<Filter>('all')
  const [activeTag, setActiveTag] = useState<string | null>(null)
  const [query, setQuery]       = useState('')
  const [loading, setLoading]   = useState(true)
  const [readerLink, setReaderLink] = useState<LinkWithTags | null>(null)
  const [showPdfUploader, setShowPdfUploader] = useState(false)
  const fetchLinks = useCallback(async () => {
    setLoading(true)
    const params = new URLSearchParams()
    if (query)     params.set('q', query)
    else           params.set('filter', filter)
    if (activeTag) params.set('tag', activeTag)

    const res  = await fetch(`/api/links?${params}`)
    const data = await res.json()
    setLinks(data.links ?? [])
    setLoading(false)
  }, [filter, activeTag, query])

  const fetchTags = useCallback(async () => {
    const res  = await fetch('/api/tags')
    const data = await res.json()
    setTags(data.tags ?? [])
  }, [])

  useEffect(() => { fetchLinks() }, [fetchLinks])
  useEffect(() => { fetchTags() }, [fetchTags])

  // Handle ?review=linkId from SR email links
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const reviewId = params.get('review')
    if (reviewId) setFilter('review')
  }, [])

  async function handleSignOut() {
    await createClient().auth.signOut()
    window.location.href = '/login'
  }

  async function handleSave(url: string) {
    await fetch('/api/links', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ url }),
    })
    fetchLinks()
  }

  async function handleToggleRead(link: LinkWithTags) {
    await fetch(`/api/links/${link.id}`, {
      method:  'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ is_read: !link.is_read }),
    })
    setLinks(prev => prev.map(l => l.id === link.id ? { ...l, is_read: !l.is_read } : l))
  }

  async function handleArchive(link: LinkWithTags) {
    await fetch(`/api/links/${link.id}`, {
      method:  'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ is_archived: true }),
    })
    setLinks(prev => prev.filter(l => l.id !== link.id))
  }

  async function handleDelete(link: LinkWithTags) {
    await fetch(`/api/links/${link.id}`, { method: 'DELETE' })
    setLinks(prev => prev.filter(l => l.id !== link.id))
  }

  if (filter === 'review') {
    return (
      <div className="min-h-screen bg-gray-950">
        <Header email={user.email!} onSignOut={handleSignOut} />
        <div className="max-w-2xl mx-auto px-4 py-8">
          <button onClick={() => setFilter('all')} className="text-gray-400 hover:text-white text-sm mb-6 flex items-center gap-1">
            ← Back to library
          </button>
          <SRReviewPanel onDone={() => setFilter('all')} />
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-950 flex flex-col">
      <Header email={user.email!} onSignOut={handleSignOut} />

      <div className="flex flex-1 overflow-hidden">
        <Sidebar
          tags={tags}
          filter={filter}
          activeTag={activeTag}
          onFilterChange={(f) => { setFilter(f as Filter); setActiveTag(null); setQuery('') }}
          onTagSelect={(id) => { setActiveTag(id); setFilter('all'); setQuery('') }}
          onNewTag={fetchTags}
          onShowPdfUploader={() => setShowPdfUploader(true)}
          onShowReview={() => setFilter('review')}
        />

        <main className="flex-1 overflow-y-auto px-6 py-6">
          <AddLinkBar onSave={handleSave} query={query} onQueryChange={setQuery} />

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mt-6">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="bg-gray-900 rounded-xl h-48 animate-pulse border border-gray-800" />
              ))}
            </div>
          ) : links.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-gray-500">
              <span className="text-5xl mb-4">📚</span>
              <p className="text-lg">No links yet. Paste a URL above to get started.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mt-6">
              {links.map(link => (
                <LinkCard
                  key={link.id}
                  link={link}
                  tags={tags}
                  onToggleRead={handleToggleRead}
                  onArchive={handleArchive}
                  onDelete={handleDelete}
                  onOpenReader={setReaderLink}
                  onTagsChanged={fetchLinks}
                />
              ))}
            </div>
          )}
        </main>
      </div>

      {readerLink && (
        <ReaderModal
          link={readerLink}
          onClose={() => setReaderLink(null)}
        />
      )}

      {showPdfUploader && (
        <PdfUploader onClose={() => setShowPdfUploader(false)} />
      )}
    </div>
  )
}

function Header({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  return (
    <header className="bg-gray-900 border-b border-gray-800 px-6 py-4 flex items-center justify-between shrink-0">
      <h1 className="text-xl font-bold text-white">ReadLater</h1>
      <div className="flex items-center gap-4">
        <span className="text-gray-400 text-sm hidden sm:block">{email}</span>
        <button
          onClick={onSignOut}
          className="text-gray-400 hover:text-white text-sm transition-colors"
        >
          Sign out
        </button>
      </div>
    </header>
  )
}
