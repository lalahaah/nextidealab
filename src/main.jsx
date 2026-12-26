import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import { HelmetProvider } from 'react-helmet-async'
import './index.css'

// /links 는 메인 앱(관리자 화면, 에디터 등)을 내려받지 않도록 분리 로딩한다.
const isLinksPage = window.location.pathname.replace(/\/+$/, '') === '/links'
const Page = lazy(() => isLinksPage
  ? import('./presentation/views/LinksView.jsx')
  : import('./App.jsx'))

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <HelmetProvider>
      <Suspense fallback={<div className="min-h-screen bg-slate-950" />}>
        <Page />
      </Suspense>
    </HelmetProvider>
  </StrictMode>,
)
