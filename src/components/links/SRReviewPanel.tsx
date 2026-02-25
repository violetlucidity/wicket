'use client'

import { useState, useEffect } from 'react'
import type { LinkWithTags } from '@/types/database'
import ReaderModal from './ReaderModal'

const RATING_LABELS: Record<number, string> = {
  1: 'Forgot',
  2: 'Hard',
  3: 'Ok',
  4: 'Good',
  5: 'Easy',
}

export default function SRReviewPanel({ onDone }: { onDone: () => void }) {
  const [queue,    setQueue]    = useState<LinkWithTags[]>([])
  const [current,  setCurrent]  = useState(0)
  const [loading,  setLoading]  = useState(true)
  const [reading,  setReading]  = useState<LinkWithTags | null>(null)
  const [rating,   setRating]   = useState(false)

  useEffect(() => {
    fetch('/api/sr')
      .then(r => r.json())
      .then(d => setQueue(d.links ?? []))
      .finally(() => setLoading(false))
  }, [])

  async function handleRate(score: number) {
    if (rating) return
    setRating(true)
    const link = queue[current]
    await fetch('/api/sr', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ linkId: link.id, rating: score }),
    })
    setRating(false)

    if (current + 1 >= queue.length) onDone()
    else setCurrent(c => c + 1)
  }

  if (loading) {
    return <div className="text-gray-400 text-center py-16">Loading review queue…</div>
  }

  if (queue.length === 0) {
    return (
      <div className="text-center py-16">
        <p className="text-2xl mb-2">🎉</p>
        <p className="text-white font-medium mb-1">No reviews due!</p>
        <p className="text-gray-400 text-sm">Check back later or save more links.</p>
        <button onClick={onDone} className="mt-6 text-indigo-400 hover:text-indigo-300 text-sm">
          ← Back to library
        </button>
      </div>
    )
  }

  const link = queue[current]

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-white font-semibold">Spaced Repetition Review</h2>
        <span className="text-gray-400 text-sm">{current + 1} / {queue.length}</span>
      </div>

      {/* Progress bar */}
      <div className="w-full bg-gray-800 rounded-full h-1.5 mb-6">
        <div
          className="bg-indigo-500 h-1.5 rounded-full transition-all"
          style={{ width: `${((current) / queue.length) * 100}%` }}
        />
      </div>

      <div className="bg-gray-900 border border-gray-700 rounded-xl p-6">
        {link.image_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={link.image_url} alt="" className="w-full h-40 object-cover rounded-lg mb-4" />
        )}

        <p className="text-xs text-gray-500 mb-1">{link.site_name ?? new URL(link.url).hostname}</p>
        <h3 className="text-white font-semibold text-lg mb-2">{link.title ?? link.url}</h3>
        {link.description && (
          <p className="text-gray-400 text-sm mb-4">{link.description}</p>
        )}

        <div className="flex gap-2 mb-4 flex-wrap">
          <a href={link.url} target="_blank" rel="noopener noreferrer" className="text-xs text-indigo-400 hover:underline">
            Open original ↗
          </a>
          <button onClick={() => setReading(link)} className="text-xs text-indigo-400 hover:underline">
            Reader view
          </button>
        </div>

        <p className="text-gray-400 text-sm mb-3">How well did you remember this?</p>
        <div className="grid grid-cols-5 gap-2">
          {[1, 2, 3, 4, 5].map(score => (
            <button
              key={score}
              onClick={() => handleRate(score)}
              disabled={rating}
              className={`py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 ${
                score <= 2 ? 'bg-red-900 hover:bg-red-700 text-red-200' :
                score === 3 ? 'bg-yellow-900 hover:bg-yellow-700 text-yellow-200' :
                'bg-green-900 hover:bg-green-700 text-green-200'
              }`}
            >
              <span className="block text-lg">{score}</span>
              <span className="text-xs opacity-70">{RATING_LABELS[score]}</span>
            </button>
          ))}
        </div>
      </div>

      {reading && <ReaderModal link={reading} onClose={() => setReading(null)} />}
    </div>
  )
}
