import { Link } from '../components/Header'

export function SoonPage({ title, text }: { title: string; text: string }) {
  return (
    <main id="main" tabIndex={-1} className="page soon">
      <h1>{title}</h1>
      <p>{text}</p>
      <Link to="/">Back to the atlas</Link>
    </main>
  )
}
