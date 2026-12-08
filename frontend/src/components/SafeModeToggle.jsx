import { useSafeMode } from '../context/SafeModeContext.jsx'

export default function SafeModeToggle() {
  const { safeMode, toggle } = useSafeMode()

  return (
    <label className="toggle" title="Przełącza backend między zapytaniami parametryzowanymi a sklejaniem stringów">
      <span>Tryb bezpieczny</span>
      <input type="checkbox" role="switch" checked={safeMode} onChange={toggle} />
      <span className="toggle-track">
        <span className="toggle-thumb" />
      </span>
      <strong>{safeMode ? 'ON 🛡' : 'OFF ⚠'}</strong>
    </label>
  )
}
