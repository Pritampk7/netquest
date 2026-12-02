import { Suspense, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { ErrorBoundary } from './ErrorBoundary'
import { RouteFallback } from '@/ui/RouteFallback'
import {
  Gauge,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Menu,
  Network,
  Trophy,
  X,
} from 'lucide-react'
import { useAuthStore } from '@/lib/auth/authStore'
import { useLogout } from '@/lib/auth/useLogout'
import { Brand } from '@/ui/Brand'
import styles from './AppLayout.module.css'

const NAV = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/path', label: 'Learning path', icon: Network, end: false },
  { to: '/git', label: 'Config Control', icon: GitBranch, end: false },
  { to: '/skills', label: 'Skill map', icon: Gauge, end: false },
  { to: '/leaderboard', label: 'Leaderboard', icon: Trophy, end: false },
]

const CRUMBS: Record<string, string> = {
  '/': 'Overview',
  '/path': 'Learning path',
  '/git': 'Config Control',
  '/skills': 'Skill map',
  '/leaderboard': 'Leaderboard',
}

function crumbFor(pathname: string): string {
  if (pathname.startsWith('/mission/')) return 'Mission workspace'
  if (pathname.startsWith('/path/')) return 'Track'
  if (pathname.startsWith('/git/')) return 'Config Control'
  return CRUMBS[pathname] ?? 'Overview'
}

export function AppLayout() {
  const user = useAuthStore((s) => s.user)
  const logout = useLogout()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)

  const initials = user?.initials ?? 'NQ'
  const name = user?.name ?? 'Learner'

  return (
    <div className={styles.shell}>
      {menuOpen && (
        <button className={styles.scrim} aria-label="Close menu" onClick={() => setMenuOpen(false)} />
      )}
      <aside className={`${styles.rail} ${menuOpen ? styles.railOpen : ''}`}>
        <div className={styles.railTop}>
          <Brand />
          <button
            className={styles.railClose}
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
          >
            <X size={18} />
          </button>
        </div>
        <div className={styles.navLabel}>WORKSPACE</div>
        <nav className={styles.nav}>
          {NAV.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setMenuOpen(false)}
              className={({ isActive }) => `${styles.navItem} ${isActive ? styles.on : ''}`}
            >
              <Icon size={18} strokeWidth={1.9} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className={styles.railSpacer} />
        <div className={styles.user}>
          <div className={styles.ava}>{initials}</div>
          <div className={styles.userInfo}>
            <strong>{name}</strong>
            <span>Network Explorer</span>
          </div>
          <button
            className={styles.railLogout}
            aria-label="Sign out"
            title="Sign out"
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
          >
            <LogOut size={15} />
          </button>
        </div>
      </aside>

      <div className={styles.main}>
        <header className={styles.topbar}>
          <button className={styles.menuBtn} aria-label="Open menu" onClick={() => setMenuOpen(true)}>
            <Menu size={19} />
          </button>
          <div className={styles.crumb}>
            <span>Workspace</span>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="13" height="13">
              <path d="m9 6 6 6-6 6" />
            </svg>
            <strong>{crumbFor(location.pathname)}</strong>
          </div>
          <button
            className={styles.signout}
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
          >
            <LogOut size={14} />
            <span>Sign out</span>
          </button>
        </header>
        <main className={styles.view}>
          <ErrorBoundary resetKey={location.pathname}>
            <Suspense fallback={<RouteFallback />}>
              <Outlet />
            </Suspense>
          </ErrorBoundary>
        </main>
      </div>
    </div>
  )
}
