type IconName =
  | 'arrow'
  | 'cross'
  | 'play'
  | 'sun'
  | 'moon'
  | 'gear'
  | 'coin'
  | 'gem'
  | 'hero'
  | 'inventory'
  | 'journey'
  | 'ranks'
  | 'lock'
  | 'shop'
  | 'potion'
  | 'blade'

export function DashboardIcon({ name }: { name: IconName }) {
  return (
    <svg className="lobby-icon" aria-hidden="true">
      <use href={`/dashboard/icons.svg#${name}`} />
    </svg>
  )
}
