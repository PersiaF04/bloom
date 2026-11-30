import { Button } from '../ui/Button'
import { Panel } from '../ui/Panel'

export interface ErrorScreenProps {
  kind: 'notfound' | 'storage'
  detail?: string
  onRetry?: () => void
  onHome?: () => void
}

const COPY = {
  notfound: { title: 'Page not found', body: 'That page does not exist. Head back to your timer.' },
  storage: {
    title: 'Your garden could not be loaded',
    body: 'Bloom could not read saved sessions in this browser. Check that storage is allowed, then try again.',
  },
}

export function ErrorScreen({ kind, detail, onRetry, onHome }: ErrorScreenProps) {
  const c = COPY[kind]
  return (
    <main className="mx-auto max-w-xl p-6">
      <Panel tone="meadow" className="p-6 flex flex-col gap-4" role="alert">
        <h1 className="text-2xl font-semibold">{c.title}</h1>
        <p>{c.body}</p>
        {detail && <p className="text-sm opacity-70">{detail}</p>}
        {kind === 'storage' ? <Button onClick={onRetry}>Try again</Button> : <Button onClick={onHome}>Back to timer</Button>}
      </Panel>
    </main>
  )
}
