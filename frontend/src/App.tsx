import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { useRoute } from './lib/router'
import { AtlasPage } from './pages/AtlasPage'
import { CountryPage } from './pages/CountryPage'
import { SoonPage } from './pages/SoonPage'

export default function App() {
  const route = useRoute()
  return (
    <>
      <Header route={route} />
      {route.page === 'atlas' && <AtlasPage />}
      {route.page === 'country' && <CountryPage key={route.code} code={route.code} />}
      {route.page === 'compare' && <SoonPage title="Compare" text="Put up to three countries side by side. Arrives in the next milestone." />}
      {route.page === 'transition' && <SoonPage title="Transition" text="How solar, wind and the rest have grown. Arrives in the next milestone." />}
      {route.page === 'missing' && <SoonPage title="Off the map" text="There is no page at this address." />}
      <Footer />
    </>
  )
}
