import { useState } from 'react'

export default function ReferenceCard({ reference }) {
  const [expanded, setExpanded] = useState(false)

  if (!reference) return null

  return (
    <div className="mt-3 border border-ink-200 rounded-lg bg-white overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full px-3 py-2 flex items-center justify-between hover:bg-ink-50 transition text-sm"
      >
        <span className="font-medium text-ink-700">
          📖 {reference.title || '典籍引用'}
          {reference.dynasty && <span className="text-gray-400 ml-2 font-normal">({reference.dynasty})</span>}
        </span>
        <svg
          className={`w-4 h-4 text-gray-400 transition-transform ${expanded ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      {expanded && (
        <div className="px-3 pb-3 text-sm text-gray-700 border-t border-ink-100 pt-2">
          {reference.content && (
            <p className="leading-relaxed whitespace-pre-wrap">{reference.content}</p>
          )}
          {reference.source_url && (
            <a
              href={reference.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-ink-600 hover:text-ink-800 text-xs mt-1 inline-block"
            >
              查看原文 &rarr;
            </a>
          )}
        </div>
      )}
    </div>
  )
}
