export default function ErrorBox({ error }) {
  if (!error) return null
  return (
    <div className="error-box">
      <strong>Błąd {error.status ?? ''}</strong>
      <pre>{error.message}</pre>
    </div>
  )
}
