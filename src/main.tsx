import { createRoot } from 'react-dom/client'
import type { ComponentType } from 'react'
import { registerPwa } from './pwa/register'

// Extension slot: later contracts add src/app/Root.tsx without editing this file.
const slot = import.meta.glob<{ default: ComponentType }>('./app/Root.tsx', { eager: true })
const Scaffold = () => <main><h1>Bloom</h1></main>
const Root: ComponentType = Object.values(slot)[0]?.default ?? Scaffold

createRoot(document.getElementById('root')!).render(<Root />)

registerPwa()
