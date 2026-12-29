const paths = {
  overview: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  accounts:
    'M12 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM1 20v-2c0-6 14-6 14 0v2M16 4a4 4 0 0 1 0 7m2 3q5 1 5 5v1',
  campaigns: 'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2z M9 3v16m6-14v16',
  audit: 'M3 12a9 9 0 1 1 2.65 6.36M3 5v7h7m2-5v5l3 2',
  teacher: 'M3 3h18v14H3z M8 21l4-4 4 4 M7 8h10 M7 12h5',
  trash: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15m-9 4v7m4-7v7',
  flag: 'M5 21V4m0 1c5-5 10 4 15-1v10c-5 5-10-4-15 1',
  book: 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  outward: 'M5 19 19 5M7 5h12v12',
  shield: 'M12 2 4 5v7q0 6 8 10 8-4 8-10V5z M9 12l2 2 4-4',
  sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  moon: 'M21 13A9 9 0 0 1 11 3 9 9 0 1 0 21 13Z',
  logout: 'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5',
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  refresh: 'M21 10A9 9 0 1 0 20 16 M21 4v6h-6',
  plus: 'M4 12h16M12 4v16',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
  flask: 'M9 3h6m-5 0v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3M8 14h8',
}

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  )
}

export function QueryState({
  query,
}: {
  query: { error: Error | null; isPending: boolean; refetch: () => unknown }
}) {
  if (query.error)
    return (
      <p className="sa-line" role="alert">
        {query.error.message}{' '}
        <button onClick={() => void query.refetch()}>Try again</button>
      </p>
    )
  if (query.isPending) return <p role="status">Loading…</p>
  return null
}

export function Pager({
  offset,
  total,
  change,
}: {
  offset: number
  total: number
  change: (offset: number) => void
}) {
  if (!offset && total <= 20) return null
  return (
    <div className="sa-line sa-pager">
      <button
        disabled={!offset}
        onClick={() => change(Math.max(0, offset - 20))}
      >
        Previous
      </button>
      <span>
        Page {Math.floor(offset / 20) + 1} · {total} results
      </span>
      <button
        disabled={offset + 20 >= total}
        onClick={() => change(offset + 20)}
      >
        Next
      </button>
    </div>
  )
}
