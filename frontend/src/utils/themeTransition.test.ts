import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'
import { executeThemeTransition } from './themeTransition'

describe('executeThemeTransition (Prompt #219 bidirectional circular reveal)', () => {
  const originalStartViewTransition = document.startViewTransition
  const originalAnimate = document.documentElement.animate
  const originalMatchMedia = window.matchMedia

  let finishResolve!: () => void
  let animateMock: ReturnType<typeof vi.fn>
  let startViewTransitionMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    document.documentElement.className = ''
    document.documentElement.removeAttribute('style')

    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))

    animateMock = vi.fn()
    document.documentElement.animate = animateMock

    startViewTransitionMock = vi.fn((cb?: () => void) => {
      cb?.()
      const finished = new Promise<void>((resolve) => {
        finishResolve = resolve
      })
      return {
        ready: Promise.resolve(),
        finished,
        updateCallbackDone: Promise.resolve(),
        skipTransition: vi.fn(),
      } as unknown as ViewTransition
    })
    document.startViewTransition = startViewTransitionMock
  })

  afterEach(() => {
    document.startViewTransition = originalStartViewTransition
    document.documentElement.animate = originalAnimate
    window.matchMedia = originalMatchMedia
  })

  it('expands ::view-transition-new(root) from trigger center with 700ms ease-in-out curve', async () => {
    const trigger = document.createElement('button')
    trigger.getBoundingClientRect = () =>
      ({
        left: 284,
        top: 14,
        width: 32,
        height: 32,
        right: 316,
        bottom: 46,
        x: 284,
        y: 14,
        toJSON: () => {},
      }) as DOMRect

    const toggleFn = vi.fn()
    executeThemeTransition(toggleFn, trigger, 'expand')

    expect(toggleFn).toHaveBeenCalledTimes(1)
    expect(document.documentElement.classList.contains('view-transition-active')).toBe(true)
    expect(document.documentElement.classList.contains('vt-reverse')).toBe(false)
    expect(document.documentElement.style.getPropertyValue('--vt-x')).toBe('300px')
    expect(document.documentElement.style.getPropertyValue('--vt-y')).toBe('30px')

    await Promise.resolve()

    expect(animateMock).toHaveBeenCalledWith(
      {
        clipPath: [
          'circle(0px at 300px 30px)',
          expect.stringMatching(/^circle\(\d+(\.\d+)?px at 300px 30px\)$/),
        ],
      },
      {
        duration: 700,
        easing: 'cubic-bezier(0.65, 0, 0.35, 1)',
        pseudoElement: '::view-transition-new(root)',
      }
    )

    finishResolve()
    await Promise.resolve()
    await Promise.resolve()

    expect(document.documentElement.classList.contains('view-transition-active')).toBe(false)
    expect(document.documentElement.style.getPropertyValue('--vt-x')).toBe('')
  })

  it('shrinks ::view-transition-old(root) into trigger center with vt-reverse when returning to light', async () => {
    const trigger = document.createElement('button')
    trigger.getBoundingClientRect = () =>
      ({
        left: 284,
        top: 14,
        width: 32,
        height: 32,
        right: 316,
        bottom: 46,
        x: 284,
        y: 14,
        toJSON: () => {},
      }) as DOMRect

    const toggleFn = vi.fn()
    executeThemeTransition(toggleFn, trigger, 'shrink')

    expect(document.documentElement.classList.contains('vt-reverse')).toBe(true)

    await Promise.resolve()

    expect(animateMock).toHaveBeenCalledWith(
      {
        clipPath: [
          expect.stringMatching(/^circle\(\d+(\.\d+)?px at 300px 30px\)$/),
          'circle(0px at 300px 30px)',
        ],
      },
      {
        duration: 700,
        easing: 'cubic-bezier(0.65, 0, 0.35, 1)',
        pseudoElement: '::view-transition-old(root)',
      }
    )

    finishResolve()
    await Promise.resolve()
    await Promise.resolve()

    expect(document.documentElement.classList.contains('vt-reverse')).toBe(false)
  })

  it('runs toggle immediately without view transition when prefers-reduced-motion is set', () => {
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes('prefers-reduced-motion'),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))

    const toggleFn = vi.fn()
    executeThemeTransition(toggleFn, null, 'shrink')

    expect(toggleFn).toHaveBeenCalledTimes(1)
    expect(startViewTransitionMock).not.toHaveBeenCalled()
    expect(document.documentElement.classList.contains('vt-reverse')).toBe(false)
  })
})
