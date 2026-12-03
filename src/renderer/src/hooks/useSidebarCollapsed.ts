import { useCallback, useEffect, useState } from 'react'

const MAIL_PATH = '/mail'

/** The mail page wants the width for its panes, so it starts collapsed and keeps its own setting */
const modeOf = (pathname: string) =>
  pathname === MAIL_PATH || pathname.startsWith(`${MAIL_PATH}/`) ? 'mail' : 'app'
const DEFAULT_COLLAPSED = { mail: true, app: false }
const storageKey = (mode: 'mail' | 'app') => `sidebar.collapsed.${mode}`
/** Below this width the menu starts as icons, so lists and tables keep their columns */
const NARROW_QUERY = '(max-width: 1199px)'

function readCollapsed(mode: 'mail' | 'app'): boolean {
  try {
    const stored = localStorage.getItem(storageKey(mode))
    return stored === null ? DEFAULT_COLLAPSED[mode] : stored === 'true'
  } catch {
    return DEFAULT_COLLAPSED[mode]
  }
}

/**
 * Whether the app sidebar shows only its icons, remembered across restarts, once for the mail
 * page and once for the rest. Ctrl+B toggles it, except while typing (bold in an editor). In a
 * narrow window it starts collapsed and a toggle there lasts until the window is wide again.
 */
export function useSidebarCollapsed(pathname: string) {
  const mode = modeOf(pathname)
  const [collapsed, setCollapsed] = useState(() => ({
    mail: readCollapsed('mail'),
    app: readCollapsed('app')
  }))
  const [narrow, setNarrow] = useState(() => window.matchMedia(NARROW_QUERY).matches)
  const [narrowOpen, setNarrowOpen] = useState(false)
  useEffect(() => {
    const query = window.matchMedia(NARROW_QUERY)
    const onChange = () => {
      setNarrow(query.matches)
      if (!query.matches) setNarrowOpen(false)
    }
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  const toggle = useCallback(() => {
    if (narrow) {
      setNarrowOpen((open) => !open)
      return
    }
    setCollapsed((current) => {
      const next = !current[mode]
      try {
        localStorage.setItem(storageKey(mode), String(next))
      } catch {
        // Only a convenience; the setting just isn't kept
      }
      return { ...current, [mode]: next }
    })
  }, [mode, narrow])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!event.ctrlKey || event.altKey || event.shiftKey || event.metaKey) return
      if (event.key.toLowerCase() !== 'b') return
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, [contenteditable]')) return
      event.preventDefault()
      toggle()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggle])

  return [narrow ? !narrowOpen : collapsed[mode], toggle] as const
}
