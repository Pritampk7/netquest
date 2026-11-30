import { Providers } from './providers'
import { SessionGate } from '@/lib/auth/SessionGate'
import { AppRoutes } from './router'

export default function App() {
  return (
    <Providers>
      <SessionGate>
        <AppRoutes />
      </SessionGate>
    </Providers>
  )
}
