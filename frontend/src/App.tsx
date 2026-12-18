import { lazy, Suspense } from 'react'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { useRoute } from './lib/router'
import { AtlasPage } from './pages/AtlasPage'
import { CountryPage } from './pages/CountryPage'
import { SoonPage } from './pages/SoonPage'

// The chart pages pull in the charting library; load it only when one is opened,
// so the atlas appears fast.
const ComparePage = lazy(() => import('./pages/ComparePage').then((m) => ({ default: m.ComparePage })))
const TransitionPage = lazy(() => import('./pages/TransitionPage').then((m) => ({ default: m.TransitionPage })))

export default function App() {
  const route = useRoute()
  return (
    <>
      <Header route={route} />
      {route.page === 'atlas' && <AtlasPage />}
      {route.page === 'country' && <CountryPage key={route.code} code={route.code} />}
      <Suspense fallback={<main id="main" tabIndex={-1} className="page" aria-busy="true" />}>
        {route.page === 'compare' && <ComparePage />}
        {route.page === 'transition' && <TransitionPage />}
      </Suspense>
      {route.page === 'missing' && <SoonPage title="Off the map" text="There is no page at this address." />}
      <Footer />
    </>
  )
}
