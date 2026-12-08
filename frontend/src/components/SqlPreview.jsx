export default function SqlPreview({ sql }) {
  if (!sql) return null
  return (
    <section className="sql-preview">
      <h3>Wykonane zapytanie</h3>
      <pre>{sql}</pre>
    </section>
  )
}
