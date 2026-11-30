import { useForm, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Navigate, useNavigate } from 'react-router-dom'
import { ArrowRight, ShieldCheck } from 'lucide-react'
import { api, queryKeys } from '@/lib/api'
import type { AuthResponse } from '@/types/domain'
import { useAuthStore } from '@/lib/auth/authStore'
import { Brand } from '@/ui/Brand'
import { Button } from '@/ui/Button'
import styles from './AuthPage.module.css'

const loginSchema = z.object({
  name: z.string().optional(),
  email: z.string().trim().email('Enter a valid email address.'),
  password: z.string().min(1, 'Enter your password.'),
})

const registerSchema = z.object({
  name: z.string().trim().min(1, 'Enter your name.').max(80, 'Keep your name under 80 characters.'),
  email: z.string().trim().email('Enter a valid email address.').max(150),
  password: z.string().min(8, 'Use a password with at least 8 characters.'),
})

type FormValues = { name?: string; email: string; password: string }

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const status = useAuthStore((s) => s.status)
  const setSession = useAuthStore((s) => s.setSession)
  const queryClient = useQueryClient()
  const navigate = useNavigate()

  const schema = mode === 'register' ? registerSchema : loginSchema
  const form = useForm<FormValues>({
    resolver: zodResolver(schema) as Resolver<FormValues>,
    defaultValues: { name: '', email: '', password: '' },
  })

  const onAuthed = (res: AuthResponse) => {
    const user = res.user ?? null
    setSession(user)
    queryClient.setQueryData(queryKeys.session, user)
    queryClient.invalidateQueries({ queryKey: queryKeys.dashboard })
    navigate('/', { replace: true })
  }

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      mode === 'register'
        ? api.register(values.name ?? '', values.email, values.password)
        : api.login(values.email, values.password),
    onSuccess: onAuthed,
  })

  if (status === 'authenticated') return <Navigate to="/" replace />

  const serverError = mutation.error instanceof Error ? mutation.error.message : ''
  const submit = form.handleSubmit((values) => mutation.mutate(values))

  const go = (next: 'login' | 'register') => {
    mutation.reset()
    form.reset({ name: '', email: '', password: '' })
    navigate(next === 'register' ? '/register' : '/login')
  }

  return (
    <div className={styles.shell}>
      <div className={styles.card}>
        <Brand size="lg" />
        <div className={styles.kicker}>YOUR ENGINEERING JOURNEY STARTS HERE</div>
        <h1>{mode === 'register' ? 'Create your learner account' : 'Welcome back'}</h1>
        <p className={styles.subtitle}>
          Build practical networking and automation skills, one mission at a time.
        </p>

        <div className={styles.tabs} role="tablist">
          <button
            role="tab"
            aria-selected={mode === 'register'}
            className={mode === 'register' ? styles.active : ''}
            onClick={() => go('register')}
          >
            Create account
          </button>
          <button
            role="tab"
            aria-selected={mode === 'login'}
            className={mode === 'login' ? styles.active : ''}
            onClick={() => go('login')}
          >
            Log in
          </button>
        </div>

        <form className={styles.form} onSubmit={submit} noValidate>
          {mode === 'register' && (
            <label className={styles.field}>
              Full name
              <input
                id="auth-name"
                type="text"
                autoComplete="name"
                placeholder="e.g. Aarav Kulkarni"
                {...form.register('name')}
              />
              {form.formState.errors.name && (
                <span className={styles.fieldError}>{form.formState.errors.name.message}</span>
              )}
            </label>
          )}
          <label className={styles.field}>
            Email address
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              {...form.register('email')}
            />
            {form.formState.errors.email && (
              <span className={styles.fieldError}>{form.formState.errors.email.message}</span>
            )}
          </label>
          <label className={styles.field}>
            Password
            <input
              id="auth-password"
              type="password"
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              placeholder="At least 8 characters"
              {...form.register('password')}
            />
            {form.formState.errors.password && (
              <span className={styles.fieldError}>{form.formState.errors.password.message}</span>
            )}
          </label>

          {serverError && (
            <div className={styles.serverError} role="alert">
              {serverError}
            </div>
          )}

          <Button type="submit" block disabled={mutation.isPending}>
            {mutation.isPending
              ? 'Please wait…'
              : mode === 'register'
                ? 'Create my account'
                : 'Log in to NetQuest'}
            <ArrowRight size={16} />
          </Button>
        </form>

        <div className={styles.footnote}>
          <ShieldCheck size={14} /> Your progress is saved to your individual learner profile.
        </div>
      </div>
    </div>
  )
}
