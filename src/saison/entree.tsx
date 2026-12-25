import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { retenirProvenance } from '../plan/provenance'
import { PageSaison } from './PageSaison'
import '../styles/page-saison.css'

/**
 * LA PAGE PUBLIQUE — épique 25, AD-25.
 *
 * ⚠ RIEN DE `src/db/` N'ENTRE ICI. Ni base, ni compte, ni synchronisation : la page
 * pèse un vingtième de l'application et s'ouvre sur une barre de réseau.
 * `banc-rendu/paquet.mjs` relit le paquet construit et le refuse sinon.
 */
try { retenirProvenance(localStorage, location.search) } catch { /* stockage refusé */ }

createRoot(document.getElementById('saison')!).render(<StrictMode><PageSaison /></StrictMode>)

// Une fois ouverte, elle se rouvre sans réseau. Son service worker ne connaît que
// `/saison` : il n'installe pas l'application chez quelqu'un qui n'a rien demandé.
if (import.meta.env.PROD && 'serviceWorker' in navigator)
  void navigator.serviceWorker.register('/saison-sw.js', { scope: '/saison' }).catch(() => {})
