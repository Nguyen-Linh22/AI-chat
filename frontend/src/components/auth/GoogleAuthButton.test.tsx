import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { GoogleAuthButton, type GoogleAuthButtonStatus } from './GoogleAuthButton'

function renderButton(
  status: GoogleAuthButtonStatus = 'idle',
  props: { disabled?: boolean; idleLabel?: string; onClick?: () => void } = {}
) {
  const onClick = props.onClick ?? vi.fn()
  const result = render(
    <GoogleAuthButton
      status={status}
      idleLabel={props.idleLabel ?? 'Continue with Google'}
      disabled={props.disabled}
      onClick={onClick}
    />
  )
  return { ...result, onClick }
}

describe('GoogleAuthButton', () => {
  it('renders a clickable native button in idle state with empty status region', async () => {
    const user = userEvent.setup()
    const { container, onClick } = renderButton('idle')

    const wrap = container.querySelector('.google-auth-wrap')
    expect(wrap).toHaveAttribute('data-status', 'idle')
    expect(wrap).not.toHaveAttribute('aria-busy')

    const button = screen.getByTestId('google-signin-button')
    expect(button.tagName).toBe('BUTTON')
    expect(button).not.toBeDisabled()
    expect(screen.getByText('Continue with Google')).toBeInTheDocument()

    await user.click(button)
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('status')).toHaveTextContent('')
  })

  it('transitions to busy state with aria-busy, disabled button, and status announcement', () => {
    const { container } = renderButton('busy')

    const wrap = container.querySelector('.google-auth-wrap')
    expect(wrap).toHaveClass('is-busy')
    expect(wrap).toHaveAttribute('aria-busy', 'true')

    const button = screen.getByTestId('google-signin-button')
    expect(button).toHaveClass('is-busy')
    expect(button).toBeDisabled()

    expect(screen.getByRole('status')).toHaveTextContent('Connecting to Google')
  })

  it('transitions to ok state with checkmark class, disabled button, and signed-in announcement', () => {
    const { container } = renderButton('ok')

    const wrap = container.querySelector('.google-auth-wrap')
    expect(wrap).toHaveClass('is-ok')
    expect(wrap).not.toHaveAttribute('aria-busy')

    const button = screen.getByTestId('google-signin-button')
    expect(button).toHaveClass('is-ok')
    expect(button).toBeDisabled()

    expect(screen.getByRole('status')).toHaveTextContent('Signed in with Google')
  })

  it('disables button and ignores clicks when disabled prop is true', async () => {
    const user = userEvent.setup()
    const { container, onClick } = renderButton('idle', { disabled: true })

    expect(container.querySelector('.google-auth-wrap')).toHaveClass('is-disabled')
    const button = screen.getByTestId('google-signin-button')
    expect(button).toBeDisabled()

    await user.click(button)
    expect(onClick).not.toHaveBeenCalled()
  })
})
