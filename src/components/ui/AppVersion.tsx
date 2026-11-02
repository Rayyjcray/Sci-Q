import './AppVersion.css'

export function AppVersion({
  placement = 'floating',
}: {
  placement?: 'floating' | 'dashboard'
}) {
  return (
    <span
      className={`app-version app-version--${placement}`}
      aria-label={`Sci-Q version ${__APP_VERSION__}`}
    >
      v{__APP_VERSION__}
    </span>
  )
}
