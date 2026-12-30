import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'

export type GoogleAuthButtonStatus = 'idle' | 'busy' | 'ok'

interface GoogleAuthButtonProps {
  status: GoogleAuthButtonStatus
  ready?: boolean
  disabled?: boolean
  pressed?: boolean
  idleLabel: string
  busyLabel?: string
  successLabel?: string
  liveBusyText?: string
  liveSuccessText?: string
  gisContainerRef: RefObject<HTMLDivElement | null>
}

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function GoogleAuthButton({
  status,
  ready = true,
  disabled = false,
  pressed = false,
  idleLabel,
  busyLabel = 'Connecting…',
  successLabel = 'Signed in',
  liveBusyText = 'Connecting to Google',
  liveSuccessText = 'Signed in with Google',
  gisContainerRef,
}: GoogleAuthButtonProps) {
  const labelRef = useRef<HTMLSpanElement>(null)
  const idleSpanRef = useRef<HTMLSpanElement>(null)
  const busySpanRef = useRef<HTMLSpanElement>(null)
  const okSpanRef = useRef<HTMLSpanElement>(null)
  const prevStatusRef = useRef<GoogleAuthButtonStatus>(status)

  const isBusy = status === 'busy'
  const isOk = status === 'ok'
  const isInteractive = ready && !disabled && !isBusy && !isOk
  const showGsiButton = ready && !isBusy && !isOk

  // Smoothly animate label container width between idle / busy / ok labels (Prompt #401)
  useLayoutEffect(() => {
    const labelEl = labelRef.current
    if (!labelEl) return

    const spans = [idleSpanRef.current, busySpanRef.current, okSpanRef.current]
    const indexByStatus: Record<GoogleAuthButtonStatus, number> = {
      idle: 0,
      busy: 1,
      ok: 2,
    }

    const fit = (idx: number) => {
      const w = spans[idx]?.offsetWidth ?? 0
      labelEl.style.width = w ? `${w}px` : ''
    }

    const prevStatus = prevStatusRef.current
    prevStatusRef.current = status

    if (prevStatus === 'idle' && status !== 'idle') {
      // Lock starting width before switching so CSS springs from idle width to target width
      fit(0)
      void labelEl.offsetWidth
      fit(indexByStatus[status])
      return
    }

    if (status === 'idle') {
      if (prevStatus === 'idle') {
        labelEl.style.width = ''
        return
      }
      fit(0)
      const resetDelay = prefersReducedMotion() ? 0 : 600
      const timer = window.setTimeout(() => {
        if (labelRef.current) {
          labelRef.current.style.width = ''
        }
      }, resetDelay)
      return () => window.clearTimeout(timer)
    }

    fit(indexByStatus[status])
  }, [status, idleLabel, busyLabel, successLabel])

  // Keep GIS iframe unfocusable via inert when button is disabled or authenticating
  useEffect(() => {
    const overlay = gisContainerRef.current
    if (!overlay) return
    if (isInteractive) {
      overlay.removeAttribute('inert')
    } else {
      overlay.setAttribute('inert', '')
    }
  }, [gisContainerRef, isInteractive])

  const liveMessage = isBusy ? liveBusyText : isOk ? liveSuccessText : ''

  const wrapClasses = [
    'google-auth-wrap',
    showGsiButton ? 'is-gsi-visible' : '',
    isBusy ? 'is-busy' : '',
    isOk ? 'is-ok' : '',
    disabled || !ready ? 'is-disabled' : '',
    pressed && isInteractive ? 'is-pressed' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const btnClasses = [
    'google-auth-btn',
    isBusy ? 'is-busy' : '',
    isOk ? 'is-ok' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <div
      className={wrapClasses}
      data-status={status}
      aria-busy={isBusy || undefined}
    >
      {/* Visual button layer for loading/busy/success states (Prompt #401) */}
      <div className={btnClasses} aria-hidden="true">
        <span className="google-auth-ic">
          <svg className="google-auth-g" viewBox="0 0 48 48">
            <path
              fill="#EA4335"
              d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
            />
            <path
              fill="#4285F4"
              d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
            />
            <path
              fill="#FBBC05"
              d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
            />
            <path
              fill="#34A853"
              d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
            />
          </svg>
          <svg className="google-auth-arc" viewBox="0 0 20 20">
            <g>
              <circle cx="10" cy="10" r="8" stroke="#EA4335" strokeDashoffset="0" />
              <circle cx="10" cy="10" r="8" stroke="#4285F4" strokeDashoffset="-12.57" />
              <circle cx="10" cy="10" r="8" stroke="#34A853" strokeDashoffset="-25.13" />
              <circle cx="10" cy="10" r="8" stroke="#FBBC05" strokeDashoffset="-37.7" />
            </g>
          </svg>
          <svg className="google-auth-ck" viewBox="0 0 20 20">
            <path d="M4.8 10.4l3.4 3.4 7-7.4" />
          </svg>
        </span>
        <span ref={labelRef} className="google-auth-lb">
          <span ref={idleSpanRef} className="s0">
            {idleLabel}
          </span>
          <span ref={busySpanRef} className="s1">
            {busyLabel}
          </span>
          <span ref={okSpanRef} className="s2">
            {successLabel}
          </span>
        </span>
      </div>

      {/* Visible official Google Identity Services button (must stay opacity: 1 for IOv2/FedCM) */}
      <div
        ref={gisContainerRef}
        data-testid="google-signin-button"
        className="google-auth-gsi-overlay"
        aria-hidden={!isInteractive || undefined}
      />

      {/* Screen reader status announcements */}
      <p className="google-auth-live" role="status" aria-live="polite">
        {liveMessage}
      </p>
    </div>
  )
}
