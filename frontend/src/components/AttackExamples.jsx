import { useState } from 'react'
import { ATTACKS } from '../data/attacks.js'

export default function AttackExamples() {
  const [copied, setCopied] = useState(null)

  const copy = async (payload) => {
    await navigator.clipboard.writeText(payload)
    setCopied(payload)
    setTimeout(() => setCopied((current) => (current === payload ? null : current)), 1500)
  }

  return (
    <footer className="attacks container">
      <h2>Przykładowe ataki</h2>
      <p className="muted">
        Wyłącz tryb bezpieczny, wklej payload, a potem powtórz to samo przy włączonym trybie.
      </p>
      <table className="attacks-table">
        <thead>
          <tr>
            <th>Gdzie</th>
            <th>Payload</th>
            <th>Efekt (tryb podatny)</th>
          </tr>
        </thead>
        <tbody>
          {ATTACKS.map(({ where, payload, effect }) => (
            <tr key={payload}>
              <td>{where}</td>
              <td>
                <div className="payload">
                  <code>{payload}</code>
                  <button type="button" className="copy-button" onClick={() => copy(payload)}>
                    {copied === payload ? 'Skopiowano' : 'Kopiuj'}
                  </button>
                </div>
              </td>
              <td>{effect}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </footer>
  )
}
