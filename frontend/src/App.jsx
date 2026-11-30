import { useEffect, useState } from 'react'
import {
  Activity, ArrowLeft, ArrowRight, Award, BookOpen, Check, CheckCircle2,
  ChevronDown, ChevronRight, CircleHelp, Clock3, Code2, Flame, Gauge,
  GraduationCap, LayoutDashboard, LockKeyhole, LogOut, Menu, Network, Play,
  Rocket, RotateCcw, Server, ShieldCheck, Sparkles, Terminal, Trophy,
  X, Zap,
} from 'lucide-react'
import { getAuthMe, getCsrf, getDashboard, getMission, login, logout, register, submitMission } from './api'

const levelMeta = {
  beginner: { label: 'Beginner', color: 'mint', icon: SproutIcon, tagline: 'Build your foundations' },
  intermediate: { label: 'Intermediate', color: 'blue', icon: Activity, tagline: 'Automate real devices' },
  advanced: { label: 'Advanced', color: 'violet', icon: Rocket, tagline: 'Engineer at scale' },
}

function SproutIcon(props) {
  return <Sparkles {...props} />
}

function App() {
  const [dashboard, setDashboard] = useState(null)
  const [loading, setLoading] = useState(true)
  const [authLoading, setAuthLoading] = useState(true)
  const [authenticated, setAuthenticated] = useState(false)
  const [user, setUser] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [activeNav, setActiveNav] = useState('overview')
  const [selectedMission, setSelectedMission] = useState(null)
  const [selectedTrack, setSelectedTrack] = useState(null)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const refreshDashboard = async () => {
    try {
      const data = await getDashboard()
      setDashboard(data)
      setUser(data.user || user)
      setLoadError('')
    } catch (error) {
      setLoadError(error.message || 'Could not connect to the learning API.')
      if (error.message?.toLowerCase().includes('log in')) setAuthenticated(false)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    const bootstrap = async () => {
      try {
        await getCsrf()
        const session = await getAuthMe()
        if (!active) return
        setAuthenticated(Boolean(session.authenticated))
        setUser(session.user || null)
        if (session.authenticated) {
          await refreshDashboard()
        } else {
          setLoading(false)
        }
      } catch (error) {
        if (active) {
          setLoadError(error.message || 'Could not connect to the learning API.')
          setLoading(false)
        }
      } finally {
        if (active) setAuthLoading(false)
      }
    }
    bootstrap()
    return () => { active = false }
  }, [])

  const handleAuthSuccess = async (response) => {
    setAuthenticated(true)
    setUser(response.user)
    setLoadError('')
    setLoading(true)
    await refreshDashboard()
  }

  const handleLogout = async () => {
    try {
      await logout()
      setAuthenticated(false)
      setUser(null)
      setDashboard(null)
      setSelectedMission(null)
      setSelectedTrack(null)
      setActiveNav('overview')
      setLoadError('')
    } catch (error) {
      setLoadError(error.message)
    }
  }

  const openMission = async (slug) => {
    try {
      const mission = await getMission(slug)
      setSelectedMission(mission)
      setSelectedTrack(null)
      setActiveNav('overview')
    } catch (error) {
      setLoadError(error.message)
    }
  }

  const navigate = (key) => {
    setActiveNav(key)
    setSelectedMission(null)
    setSelectedTrack(null)
    setMobileMenuOpen(false)
  }

  if (authLoading || (authenticated && loading)) return <LoadingScreen />
  if (!authenticated && loadError) return <ErrorScreen message={loadError} onRetry={() => window.location.reload()} />
  if (!authenticated) return <AuthScreen onSuccess={handleAuthSuccess} />
  if (loadError && !dashboard) return <ErrorScreen message={loadError} onRetry={refreshDashboard} />

  const currentTrack = dashboard?.tracks?.find((track) => track.slug === selectedTrack)
  const initials = dashboard?.user?.initials || user?.initials || 'NQ'

  return (
    <div className="app-shell">
      <Sidebar activeNav={activeNav} onNavigate={navigate} profile={dashboard.profile} initials={initials} onLogout={handleLogout} mobileOpen={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />
      <main className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-menu-button" onClick={() => setMobileMenuOpen(true)} aria-label="Open menu"><Menu size={19} /></button>
          <div className="breadcrumb"><span>Workspace</span><ChevronRight size={14} /><strong>{selectedMission ? 'Mission workspace' : currentTrack ? currentTrack.title : navTitle(activeNav)}</strong></div>
          <div className="topbar-actions">
            <div className="top-xp"><Zap size={15} fill="currentColor" /><span>{dashboard.profile.total_xp} XP</span></div>
            <div className="avatar" title={dashboard.profile.name}>{initials}</div>
            <button className="topbar-signout" onClick={handleLogout}><LogOut size={14} /> <span>Sign out</span></button>
          </div>
        </header>

        {loadError && <div className="inline-warning">{loadError}</div>}

        {selectedMission ? (
          <MissionWorkspace
            mission={selectedMission}
            onBack={() => { setSelectedMission(null); refreshDashboard() }}
            onSubmitted={refreshDashboard}
          />
        ) : currentTrack ? (
          <TrackDetail track={currentTrack} onBack={() => setSelectedTrack(null)} onOpenMission={openMission} />
        ) : activeNav === 'skills' ? (
          <SkillsPage skills={dashboard.skills} tracks={dashboard.tracks} />
        ) : activeNav === 'leaderboard' ? (
          <LeaderboardPage rows={dashboard.leaderboard || []} />
        ) : activeNav === 'learning' ? (
          <LearningPathPage tracks={dashboard.tracks} onSelectTrack={setSelectedTrack} />
        ) : (
          <DashboardPage dashboard={dashboard} onOpenMission={openMission} onSelectTrack={setSelectedTrack} />
        )}
      </main>
    </div>
  )
}

function AuthScreen({ onSuccess }) {
  const [mode, setMode] = useState('register')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const handleSubmit = async (event) => {
    event.preventDefault()
    setSubmitting(true)
    setError('')
    try {
      const response = mode === 'register'
        ? await register(name.trim(), email.trim(), password)
        : await login(email.trim(), password)
      await onSuccess(response)
    } catch (requestError) {
      setError(requestError.message || 'Unable to authenticate.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="auth-brand"><div className="brand-mark"><Network size={22} /></div><div className="brand-copy"><strong>netquest</strong><span>NETWORK ACADEMY</span></div></div>
        <div className="auth-kicker">YOUR ENGINEERING JOURNEY STARTS HERE</div>
        <h1>{mode === 'register' ? 'Create your learner account' : 'Welcome back'}</h1>
        <p className="auth-subtitle">Build practical networking and automation skills, one mission at a time.</p>
        <div className="auth-tabs"><button className={mode === 'register' ? 'active' : ''} onClick={() => { setMode('register'); setError('') }}>Create account</button><button className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setError('') }}>Log in</button></div>
        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === 'register' && <label>Full name<input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Alex Morgan" required maxLength={80} /></label>}
          <label>Email address<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" required /></label>
          <label>Password<input type="password" autoComplete={mode === 'register' ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" required minLength={8} /></label>
          {error && <div className="auth-error" role="alert">{error}</div>}
          <button className="auth-submit" type="submit" disabled={submitting}>{submitting ? 'Please wait…' : mode === 'register' ? 'Create my account' : 'Log in to NetQuest'} <ArrowRight size={16} /></button>
        </form>
        <div className="auth-footnote"><ShieldCheck size={14} /> Your progress is saved to your individual learner profile.</div>
      </div>
    </div>
  )
}

function navTitle(key) {
  return ({ overview: 'Overview', learning: 'Learning path', skills: 'Skill map', leaderboard: 'Leaderboard' })[key] || 'Overview'
}

function Sidebar({ activeNav, onNavigate, profile, initials, onLogout, mobileOpen, onClose }) {
  const items = [
    { key: 'overview', label: 'Overview', icon: LayoutDashboard },
    { key: 'learning', label: 'Learning path', icon: Network },
    { key: 'skills', label: 'Skill map', icon: Gauge },
    { key: 'leaderboard', label: 'Leaderboard', icon: Trophy },
  ]
  return (
    <>
      {mobileOpen && <button className="mobile-scrim" onClick={onClose} aria-label="Close menu" />}
      <aside className={`sidebar ${mobileOpen ? 'sidebar-open' : ''}`}>
        <div className="brand-row">
          <div className="brand-mark"><Network size={21} strokeWidth={2.4} /></div>
          <div className="brand-copy"><strong>netquest</strong><span>NETWORK ACADEMY</span></div>
          <button className="icon-button sidebar-close" onClick={onClose} aria-label="Close menu"><X size={18} /></button>
        </div>
        <div className="workspace-tag"><span className="status-dot" /> LEARNER WORKSPACE</div>
        <div className="nav-label">MENU</div>
        <nav className="main-nav">
          {items.map(({ key, label, icon: Icon }) => (
            <button key={key} className={`nav-item ${activeNav === key ? 'active' : ''}`} onClick={() => onNavigate(key)}>
              <Icon size={18} strokeWidth={1.9} /><span>{label}</span>{key === 'overview' && <span className="nav-active-dot" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-divider" />
        <div className="sidebar-section-title">YOUR JOURNEY</div>
        <button className="journey-mini" onClick={() => onNavigate('learning')}>
          <div className="journey-mini-icon"><GraduationCap size={17} /></div>
          <div><strong>Network automation</strong><span>3 stages · 16 missions</span></div>
          <ChevronRight size={15} />
        </button>
        <div className="sidebar-bottom">
          <div className="streak-card">
            <div className="streak-top"><div className="streak-icon"><Flame size={17} fill="currentColor" /></div><span>DAILY STREAK</span></div>
            <div className="streak-number">{profile.current_streak} <small>days</small></div>
            <div className="streak-caption">Every small step counts.</div>
          </div>
          <div className="sidebar-profile">
            <div className="profile-avatar">{initials}</div>
            <div className="profile-info"><strong>{profile.name}</strong><span>Level {profile.level} explorer</span></div>
            <button className="sidebar-logout" onClick={onLogout} title="Sign out" aria-label="Sign out"><LogOut size={15} /></button>
          </div>
        </div>
      </aside>
    </>
  )
}

function DashboardPage({ dashboard, onOpenMission, onSelectTrack }) {
  const { profile, stats, tracks, today_mission: todayMission, skills } = dashboard
  const completedPercent = stats.overall_progress || 0
  const firstName = profile.name.split(' ')[0]
  const todayLabel = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date()).toUpperCase()
  return (
    <div className="page-content">
      <div className="page-heading-row">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" /> {todayLabel}</div>
          <h1>Good to see you, {firstName}<span className="wave">✦</span></h1>
          <p className="page-subtitle">Ready to make another step towards becoming a better network engineer?</p>
        </div>
        <div className="heading-date"><div className="date-icon"><Activity size={17} /></div><div><strong>Your learning space</strong><span>One mission at a time</span></div></div>
      </div>

      <section className="welcome-card">
        <div className="welcome-copy">
          <div className="welcome-kicker"><span className="tiny-spark">✦</span> YOUR NEXT CHAPTER STARTS HERE</div>
          <h2>Build skills.<br /><em>Earn your wins.</em></h2>
          <p>Small daily missions. Real engineering skills. A little progress every day adds up.</p>
          <button className="primary-button" onClick={() => todayMission && onOpenMission(todayMission.slug)} disabled={!todayMission}>
            {todayMission ? 'Continue today’s mission' : 'All available missions completed'} <ArrowRight size={16} />
          </button>
          <div className="welcome-meta"><span><Clock3 size={13} /> 15–20 min a day</span><span><ShieldCheck size={13} /> Hands-on practice</span></div>
        </div>
        <div className="welcome-art" aria-hidden="true">
          <div className="orbit orbit-one" /><div className="orbit orbit-two" />
          <div className="art-node node-a"><Server size={19} /></div>
          <div className="art-node node-b"><Code2 size={20} /></div>
          <div className="art-node node-c"><Network size={21} /></div>
          <div className="art-center"><div className="center-glow" /><Network size={54} strokeWidth={1.25} /></div>
          <div className="art-label label-a">NETWORK</div><div className="art-label label-b">AUTOMATE</div>
          <div className="art-stars">✦ <span>·</span> ✧</div>
        </div>
        <div className="welcome-decoration" />
      </section>

      <section className="stats-grid">
        <StatCard icon={Zap} label="TOTAL EXPERIENCE" value={profile.total_xp.toLocaleString()} suffix="XP" tone="amber" footer="Keep collecting wins" />
        <StatCard icon={Flame} label="CURRENT STREAK" value={profile.current_streak} suffix="days" tone="coral" footer="Consistency builds mastery" />
        <StatCard icon={CheckCircle2} label="MISSIONS CLEARED" value={stats.completed_missions} suffix={`/ ${stats.total_missions}`} tone="mint" footer={`${completedPercent}% of your journey`} />
        <StatCard icon={Award} label="CURRENT LEVEL" value={profile.level} suffix="Explorer" tone="purple" footer={`${profile.xp_to_next_level} XP to next level`} />
      </section>

      <div className="content-grid">
        <section className="section-block mission-section">
          <div className="section-heading"><div><div className="eyebrow">YOUR DAILY WIN</div><h3>Mission for today</h3></div><span className="section-date">DAY {todayMission?.day_number ? String(todayMission.day_number).padStart(2, '0') : '—'}</span></div>
          {todayMission ? (
            <div className="daily-mission-card">
              <div className="mission-card-top"><div className="mission-type-icon"><Code2 size={20} /></div><div className="mission-tags"><span className="tag tag-green">{todayMission.status === 'completed' ? 'COMPLETED' : 'READY TO START'}</span><span className="tag tag-dark">{levelMeta[todayMission.track_level]?.label.toUpperCase() || 'BEGINNER'}</span></div><span className="mission-xp"><Zap size={14} fill="currentColor" /> {todayMission.xp_reward} XP</span></div>
              <h4>{todayMission.title}</h4><p>{todayMission.summary}</p>
              <div className="mission-card-bottom"><div className="mission-duration"><Clock3 size={14} /> {todayMission.duration_minutes} min <span>·</span> Practical challenge</div><button className="dark-button" onClick={() => onOpenMission(todayMission.slug)}>Start mission <ArrowRight size={15} /></button></div>
            </div>
          ) : (
            <div className="empty-mission"><CheckCircle2 size={24} /><strong>You've completed every unlocked mission!</strong><span>Explore your learning path to see what's next.</span></div>
          )}
        </section>
        <section className="section-block progress-section">
          <div className="section-heading"><div><div className="eyebrow">THE BIG PICTURE</div><h3>Your journey</h3></div><button className="text-link" onClick={() => onSelectTrack('beginner')}>View path <ArrowRight size={14} /></button></div>
          <div className="progress-overview"><div className="progress-ring" style={{ '--progress': `${completedPercent}%` }}><div className="progress-ring-inner"><strong>{completedPercent}%</strong><span>complete</span></div></div><div className="progress-summary"><strong>{stats.completed_missions} missions cleared</strong><span>You're building momentum. Keep going!</span><div className="progress-legend"><span><i className="legend-dot completed-dot" /> Completed</span><span><i className="legend-dot remaining-dot" /> Ahead of you</span></div></div></div>
          <div className="next-unlock"><div className="unlock-icon"><LockKeyhole size={16} /></div><div><strong>Keep the momentum</strong><span>Complete your current mission to unlock the next one.</span></div></div>
        </section>
      </div>

      <section className="section-block tracks-section">
        <div className="section-heading"><div><div className="eyebrow">CHOOSE YOUR NEXT LEVEL</div><h3>Three stages. One journey.</h3></div><button className="text-link" onClick={() => onSelectTrack('beginner')}>Explore roadmap <ArrowRight size={14} /></button></div>
        <div className="track-cards">{tracks.map((track) => <TrackCard key={track.slug} track={track} onClick={() => onSelectTrack(track.slug)} />)}</div>
      </section>
      <div className="bottom-note"><Sparkles size={15} /><span>Progress is progress, no matter how small. Show up, complete one mission, and call it a win.</span></div>
    </div>
  )
}

function StatCard({ icon: Icon, label, value, suffix, tone, footer }) {
  return <div className="stat-card"><div className={`stat-icon ${tone}`}><Icon size={17} /></div><div className="stat-label">{label}</div><div className="stat-value">{value}<small>{suffix}</small></div><div className="stat-footer">{footer}</div></div>
}

function TrackCard({ track, onClick }) {
  const meta = levelMeta[track.level]
  const Icon = meta.icon
  return (
    <button className={`track-card ${track.level}`} onClick={onClick}>
      <div className="track-card-top"><div className={`track-icon ${meta.color}`}><Icon size={20} /></div><span className={`track-level ${meta.color}`}>{meta.label}</span></div>
      <h4>{track.title}</h4><p>{track.subtitle}</p>
      <div className="track-progress-line"><div className="track-progress-fill" style={{ width: `${track.progress}%` }} /></div>
      <div className="track-card-footer"><span>{track.completed_count} / {track.mission_count} missions</span><span>{track.progress}%</span></div>
      <div className="track-card-action">Explore stage <ArrowRight size={14} /></div>
    </button>
  )
}

function LearningPathPage({ tracks, onSelectTrack }) {
  return <div className="page-content inner-page"><PageTitle eyebrow="YOUR ROADMAP" title="The path to mastery" subtitle="Build your engineering skills step by step. Each stage unlocks as your confidence grows." />
    <div className="roadmap-intro"><div className="roadmap-icon"><GraduationCap size={24} /></div><div><strong>Network Automation Engineer</strong><span>A guided journey from foundations to production-ready automation.</span></div><div className="roadmap-duration">3 stages</div></div>
    <div className="roadmap-list">{tracks.map((track, index) => <div className="roadmap-row" key={track.slug}><div className="roadmap-index">0{index + 1}</div><div className={`roadmap-stage-icon ${levelMeta[track.level].color}`}><StageIcon level={track.level} /></div><div className="roadmap-stage-copy"><div className="roadmap-stage-kicker">STAGE 0{index + 1} · {levelMeta[track.level].label.toUpperCase()}</div><h3>{track.title}</h3><p>{track.description}</p><div className="roadmap-bar"><div style={{ width: `${track.progress}%` }} /></div><span className="roadmap-progress-label">{track.completed_count} of {track.mission_count} missions completed</span></div><button className="outline-button" onClick={() => onSelectTrack(track.slug)}>View stage <ArrowRight size={15} /></button></div>)}</div>
  </div>
}

function StageIcon({ level }) {
  if (level === 'beginner') return <Sparkles size={21} />
  if (level === 'intermediate') return <Activity size={21} />
  return <Rocket size={21} />
}

function TrackDetail({ track, onBack, onOpenMission }) {
  const meta = levelMeta[track.level]
  return <div className="page-content inner-page"><button className="back-link" onClick={onBack}><ArrowLeft size={15} /> Back to learning path</button><div className={`track-detail-hero ${track.level}`}><div className={`track-icon large ${meta.color}`}><StageIcon level={track.level} /></div><div><div className="eyebrow">{meta.label.toUpperCase()} STAGE</div><h1>{track.title}</h1><p>{track.description}</p></div><div className="track-detail-percent"><strong>{track.progress}%</strong><span>complete</span></div></div>
    <div className="section-heading mission-list-heading"><div><div className="eyebrow">YOUR CHALLENGES</div><h3>Mission map</h3></div><span className="muted-small">{track.completed_count}/{track.mission_count} cleared</span></div>
    <div className="mission-list">{track.missions.map((mission, index) => <div className={`mission-list-row ${mission.status}`} key={mission.slug}><div className={`mission-step ${mission.status}`}>
      {mission.status === 'completed' ? <Check size={16} /> : mission.status === 'locked' ? <LockKeyhole size={15} /> : <span>{String(index + 1).padStart(2, '0')}</span>}
    </div><div className="mission-list-copy"><div className="mission-list-kicker">DAY {String(mission.day_number).padStart(2, '0')} · {mission.duration_minutes} MIN</div><strong>{mission.title}</strong><span>{mission.summary}</span></div><div className="mission-list-reward"><Zap size={13} /> {mission.xp_reward} XP</div>{mission.status === 'locked' ? <span className="locked-label">Locked</span> : <button className="row-arrow" onClick={() => onOpenMission(mission.slug)} aria-label={`Open ${mission.title}`}><ChevronRight size={18} /></button>}</div>)}</div>
  </div>
}

function MissionWorkspace({ mission, onBack, onSubmitted }) {
  const [code, setCode] = useState(mission.starter_code || '')
  const [result, setResult] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [showHint, setShowHint] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const isAnsible = mission.editor_language === 'yaml' || mission.task_type === 'ansible_playbook'
  const editorLanguage = isAnsible ? 'YAML / ANSIBLE' : 'PYTHON 3'
  const fileName = isAnsible ? 'playbook.yml' : 'solution.py'

  useEffect(() => {
    setCode(mission.starter_code || '')
    setResult(null)
    setSubmitError('')
    setShowHint(false)
  }, [mission.slug, mission.starter_code])

  const handleSubmit = async () => {
    setSubmitting(true)
    setSubmitError('')
    try {
      const response = await submitMission(mission.slug, code)
      setResult(response)
      if (response.passed) onSubmitted()
    } catch (error) {
      setSubmitError(error.message)
    } finally {
      setSubmitting(false)
    }
  }

  const restoreCode = () => { setCode(mission.starter_code || ''); setResult(null); setSubmitError('') }
  const criteria = mission.evaluation_criteria || []
  const sampleInput = mission.sample_input || (isAnsible ? 'Write a YAML playbook for the routers inventory group.' : 'Provide the input data described in the challenge.')

  return <div className="page-content workspace-page">
    <button className="back-link" onClick={onBack}><ArrowLeft size={15} /> Back to overview</button>
    <div className="workspace-title-row"><div><div className="eyebrow">{mission.track?.title || 'LEARNING PATH'} · DAY {String(mission.day_number).padStart(2, '0')}</div><h1>{mission.title}</h1><p>{mission.summary}</p></div><div className="mission-reward-pill"><Zap size={15} fill="currentColor" /> {mission.xp_reward} XP</div></div>
    <div className="workspace-grid">
      <div className="workspace-left">
        <section className="workspace-panel mission-brief">
          <div className="panel-heading"><div className="panel-heading-icon"><BookOpen size={17} /></div><div><strong>Mission briefing</strong><span>Understand the task before you build your solution</span></div></div>
          <h3>What you'll learn</h3>
          <p className="lesson-text">{mission.lesson}</p>
          <div className="challenge-box"><div className="challenge-heading"><TargetIcon /><strong>Your challenge</strong></div><p>{mission.challenge}</p><div className="challenge-example"><span>{isAnsible ? 'PLAYBOOK REFERENCE' : 'INPUT EXAMPLE'}</span><code>{sampleInput}</code></div></div>
          {mission.hint && <><button className="hint-toggle" onClick={() => setShowHint((value) => !value)}><CircleHelp size={15} /> {showHint ? 'Hide hint' : 'Need a hint?'} <ChevronDown size={14} className={showHint ? 'rotate' : ''} /></button>{showHint && <div className="hint-box">{mission.hint}</div>}</>}
        </section>
        <section className="workspace-panel evaluation-panel">
          <div className="panel-heading"><div className="panel-heading-icon green"><ShieldCheck size={17} /></div><div><strong>How you'll be evaluated</strong><span>{isAnsible ? 'Structural YAML checks · no device changes' : 'Private test cases check your function output'}</span></div></div>
          <div className="evaluation-checks">
            {criteria.length ? criteria.map((item) => <EvaluationItem key={item.id || item.label} label={item.label} points={`${item.points} pts`} />) : <div className="evaluation-item"><span>Submit a complete solution</span><small>100 pts</small></div>}
          </div>
        </section>
      </div>
      <div className="workspace-right">
        <section className="code-panel">
          <div className="code-panel-top"><div className="code-tab"><Code2 size={15} /> {fileName}</div><span className="editor-language">{editorLanguage}</span><button className="editor-reset" onClick={restoreCode}><RotateCcw size={13} /> Reset</button></div>
          <div className="editor-subtitle"><span className="editor-dot" /> Your solution workspace</div>
          <textarea className="code-editor" spellCheck="false" value={code} onChange={(event) => { setCode(event.target.value); setResult(null) }} aria-label={isAnsible ? 'Ansible YAML editor' : 'Python code editor'} />
          {submitError && <div className="submit-error">{submitError}</div>}
          <div className="code-panel-footer"><span><Terminal size={13} /> {isAnsible ? 'YAML is parsed and checked; the playbook is not executed' : 'Python runs in a disposable, restricted evaluator container'}</span><button className="run-button" onClick={handleSubmit} disabled={submitting}>{submitting ? 'Checking…' : <><Play size={14} fill="currentColor" /> Run checks</>}</button></div>
        </section>
        {result ? <ResultPanel result={result} onContinue={onBack} /> : <div className="lab-status-card"><div className="lab-status-top"><div className="lab-status-icon"><Terminal size={17} /></div><span className="status-ready"><i /> EVALUATOR READY</span></div><strong>{isAnsible ? 'Playbook structure evaluator' : 'Python test evaluator'}</strong><p>{isAnsible ? 'Your YAML is safely parsed and checked for expected Ansible structure. Router execution will be available when live labs arrive in Phase 3.' : 'Your function is tested against multiple cases in a short-lived Docker container with network access disabled and resource limits.'}</p><div className="lab-status-bottom"><span><ShieldCheck size={13} /> {isAnsible ? 'YAML validation only' : 'Restricted container evaluation'}</span><span>{isAnsible ? 'YAML' : 'Python 3'}</span></div></div>}
        <div className="workspace-tip"><Sparkles size={16} /><span><strong>Small tip</strong> — Try solving it yourself before looking at the hint. Every attempt is part of learning.</span></div>
      </div>
    </div>
  </div>
}

function TargetIcon() { return <div className="target-icon"><Activity size={15} /></div> }
function EvaluationItem({ label, points }) { return <div className="evaluation-item"><span><CheckCircle2 size={14} /> {label}</span><small>{points}</small></div> }

function ResultPanel({ result, onContinue }) {
  return <div className={`result-panel ${result.passed ? 'passed' : 'needs-work'}`}>
    <div className="result-top"><div className="result-symbol">{result.passed ? <Trophy size={20} /> : <Activity size={20} />}</div><div><strong>{result.passed ? 'Mission cleared!' : 'Good attempt — keep going'}</strong><span>{result.passed ? 'You made real progress today.' : 'Review the feedback and try again.'}</span></div><div className="result-score">{result.score}<small>/100</small></div></div>
    {result.checks?.length > 0 && <div className="result-checks">{result.checks.map((check, index) => <div className={`result-check ${check.passed ? 'check-pass' : 'check-fail'}`} key={`${check.name}-${index}`}><span>{check.passed ? <CheckCircle2 size={14} /> : <CircleHelp size={14} />} {check.name}</span><strong>{check.points} pts</strong></div>)}</div>}
    <div className="result-feedback">{result.feedback.map((item, index) => <div key={index}><CheckCircle2 size={14} /> <span>{item}</span></div>)}</div>
    {result.passed ? <><div className="xp-earned"><Zap size={15} fill="currentColor" /> +{result.xp_awarded || 0} XP earned</div><button className="primary-button result-continue" onClick={onContinue}>See my progress <ArrowRight size={15} /></button></> : <div className="try-again-note">Your best score is saved. Update your solution and run the checks again. XP is awarded once when all required checks pass.</div>}
  </div>
}

function SkillsPage({ skills, tracks }) {
  return <div className="page-content inner-page"><PageTitle eyebrow="YOUR CAPABILITIES" title="Your skill map" subtitle="Track the practical skills you're building. Scores will grow as you pass hands-on missions." /><div className="skill-summary-cards"><div><span>SKILLS IN DEVELOPMENT</span><strong>{skills.length}</strong></div><div><span>LEARNING STAGES</span><strong>{tracks.length}</strong></div><div><span>MASTERY GOAL</span><strong>100%</strong></div></div><section className="skills-panel"><div className="section-heading"><div><div className="eyebrow">COMPETENCY OVERVIEW</div><h3>Technical capabilities</h3></div><span className="muted-small">Based on evaluated missions</span></div>{skills.map((skill) => <div className="skill-row" key={skill.slug}><div className="skill-name"><div className="skill-icon"><Code2 size={16} /></div><strong>{skill.title}</strong><span>{skill.score < 25 ? 'Getting started' : skill.score < 60 ? 'Building confidence' : skill.score < 85 ? 'Proficient' : 'Strong skill'}</span></div><div className="skill-bar"><div style={{ width: `${skill.score}%` }} /></div><strong className="skill-score">{skill.score}%</strong></div>)}</section><div className="note-card"><ShieldCheck size={19} /><div><strong>Evidence over activity</strong><span>In a later version, competency will be based on lab outcomes, code quality and repeated performance — not just course completion.</span></div></div></div>
}

function LeaderboardPage({ rows }) {
  return <div className="page-content inner-page"><PageTitle eyebrow="LEARN TOGETHER" title="Leaderboard" subtitle="Real rankings from learners on NetQuest, based on XP earned from completed missions." /><div className="leaderboard-banner"><Trophy size={25} /><div><strong>Every expert started as a beginner.</strong><span>Focus on beating your last result. Your rank will follow.</span></div></div><section className="leaderboard-panel">{rows.length ? rows.map((row) => <div className={`leaderboard-row ${row.is_current_user ? 'you' : ''}`} key={row.rank}><div className={`rank-number rank-${row.rank}`}>{row.rank}</div><div className="leader-avatar">{row.name.split(' ').slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</div><div className="leader-copy"><strong>{row.name} {row.is_current_user && <span>YOU</span>}</strong><small>Level {row.level} Network Explorer</small></div><div className="leader-xp"><Zap size={14} /> {row.xp.toLocaleString()} XP</div></div>) : <div className="leaderboard-empty">Complete a mission to appear on the leaderboard.</div>}</section></div>
}

function PageTitle({ eyebrow, title, subtitle }) {
  return <div className="inner-page-title"><div className="eyebrow"><span className="eyebrow-line" /> {eyebrow}</div><h1>{title}</h1><p>{subtitle}</p></div>
}

function LoadingScreen() {
  return <div className="loading-screen"><div className="loading-logo"><Network size={26} /></div><strong>netquest</strong><span>Preparing your learning space…</span><div className="loading-track"><div /></div></div>
}

function ErrorScreen({ message, onRetry }) {
  return <div className="loading-screen error-screen"><div className="error-mark"><X size={24} /></div><strong>Can't reach the learning API</strong><span>{message}</span><button className="primary-button" onClick={onRetry}>Try again <RotateCcw size={14} /></button><small>Make sure the Django server is running on port 8000.</small></div>
}

export default App
