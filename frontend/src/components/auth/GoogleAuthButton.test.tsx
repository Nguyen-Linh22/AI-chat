import { createRef } from 'react'
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { GoogleAuthButton, type GoogleAuthButtonStatus } from './GoogleAuthButton'

function renderButton(
  status: GoogleAuthButtonStatus = 'idle',
  props: { ready?: boolean; disabled?: boolean; pressed?: boolean; idleLabel?: string } = {}
) {
  const ref = createRef<HTMLDivElement>()
  const result = render(
    <GoogleAuthButton
      status={status}
      ready={props.ready}
      idleLabel={props.idleLabel ?? 'Continue with Google'}
      disabled={props.disabled}
      pressed={props.pressed}
      gisContainerRef={ref}
    />
  )
  return { ...result, gisRef: ref }
}

describe('GoogleAuthButton', () => {
  it('renders idle state with visible GIS slot interactive and empty status region', () => {
    const { container } = renderButton('idle')

    const wrap = container.querySelector('.google-auth-wrap')
    expect(wrap).toHaveAttribute('data-status', 'idle')
    expect(wrap).toHaveClass('is-gsi-visible')
    expect(wrap).not.toHaveAttribute('aria-busy')
    expect(screen.getByText('Continue with Google')).toBeInTheDocument()

    const overlay = screen.getByTestId('google-signin-button')
    expect(overlay).not.toHaveAttribute('inert')
    expect(overlay).not.toHaveAttribute('aria-hidden')

    expect(screen.getByRole('status')).toHaveTextContent('')
  })

  it('keeps GIS slot hidden and inert while GIS is not ready', () => {
    const { container } = renderButton('idle', { ready: false })

    const wrap = container.querySelector('.google-auth-wrap')
    expect(wrap).not.toHaveClass('is-gsi-visible')
    expect(wrap).toHaveClass('is-disabled')

    const overlay = screen.getByTestId('google-signin-button')
    expect(overlay).toHaveAttribute('inert')
    expect(overlay).toHaveAttribute('aria-hidden', 'true')
  })

  it('transitions to busy state with aria-busy, inert overlay, and status announcement', () => {
    const { container } = renderButton('busy')

    const wrap = container.querySelector('.google-auth-wrap')
    expect(wrap).toHaveClass('is-busy')
    expect(wrap).toHaveAttribute('aria-busy', 'true')
    expect(container.querySelector('.google-auth-btn')).toHaveClass('is-busy')

    const overlay = screen.getByTestId('google-signin-button')
    expect(overlay).toHaveAttribute('inert')
    expect(overlay).toHaveAttribute('aria-hidden', 'true')

    expect(screen.getByRole('status')).toHaveTextContent('Connecting to Google')
  })

  it('transitions to ok state with checkmark class, inert overlay, and signed-in announcement', () => {
    const { container } = renderButton('ok')

    const wrap = container.querySelector('.google-auth-wrap')
    expect(wrap).toHaveClass('is-ok')
    expect(wrap).not.toHaveAttribute('aria-busy')
    expect(container.querySelector('.google-auth-btn')).toHaveClass('is-ok')

    const overlay = screen.getByTestId('google-signin-button')
    expect(overlay).toHaveAttribute('inert')

    expect(screen.getByRole('status')).toHaveTextContent('Signed in with Google')
  })

  it('marks overlay inert when disabled and applies pressed feedback only when interactive', () => {
    const { container, rerender } = renderButton('idle', { pressed: true })
    expect(container.querySelector('.google-auth-wrap')).toHaveClass('is-pressed')

    const ref = createRef<HTMLDivElement>()
    rerender(
      <GoogleAuthButton
        status="idle"
        disabled
        pressed
        idleLabel="Continue with Google"
        gisContainerRef={ref}
      />
    )
    const wrap = container.querySelector('.google-auth-wrap')
    expect(wrap).toHaveClass('is-disabled')
    expect(wrap).not.toHaveClass('is-pressed')
    expect(screen.getByTestId('google-signin-button')).toHaveAttribute('inert')
  })
})
