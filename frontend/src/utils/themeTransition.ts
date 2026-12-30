export type ThemeTransitionDirection = 'expand' | 'shrink'

const TRANSITION_DURATION_MS = 700
const TRANSITION_EASING = 'cubic-bezier(0.65, 0, 0.35, 1)'

let activeTransition: ViewTransition | null = null

function clearTransitionState(root: HTMLElement) {
  root.classList.remove('view-transition-active', 'vt-css-fallback', 'vt-reverse')
  root.style.removeProperty('--vt-x')
  root.style.removeProperty('--vt-y')
  root.style.removeProperty('--vt-r')
}

export function executeThemeTransition(
  toggleFn: () => void,
  triggerElement?: HTMLElement | null,
  direction: ThemeTransitionDirection = 'expand'
) {
  // Respect reduced motion preference
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches

  // Fallback if View Transitions API is not supported or reduced motion is enabled
  if (
    prefersReducedMotion ||
    typeof document === 'undefined' ||
    !('startViewTransition' in document) ||
    typeof document.startViewTransition !== 'function'
  ) {
    toggleFn()
    return
  }

  const root = document.documentElement

  // Cancel any active in-flight transition to prevent overlapping or race conditions
  if (activeTransition) {
    try {
      activeTransition.skipTransition()
    } catch {
      // Ignore if already completed or aborted
    }
    activeTransition = null
    clearTransitionState(root)
  }

  // 1. Get exact center of trigger element (Prompt #219 origin)
  const button =
    triggerElement ||
    document.getElementById('theme-selector-btn') ||
    document.getElementById('theme-toggle-btn')
  let centerX = window.innerWidth / 2
  let centerY = window.innerHeight / 2

  if (button) {
    const rect = button.getBoundingClientRect()
    centerX = rect.left + rect.width / 2
    centerY = rect.top + rect.height / 2
  }

  // 2. Calculate maximum radius to furthest corner of viewport
  const maxRadius = Math.hypot(
    Math.max(centerX, window.innerWidth - centerX),
    Math.max(centerY, window.innerHeight - centerY)
  )

  const isShrink = direction === 'shrink'

  // 3. Set CSS custom properties on documentElement for CSS animation fallback & stacking
  root.style.setProperty('--vt-x', `${centerX}px`)
  root.style.setProperty('--vt-y', `${centerY}px`)
  root.style.setProperty('--vt-r', `${maxRadius}px`)
  root.classList.add('view-transition-active')
  if (isShrink) {
    root.classList.add('vt-reverse')
  }

  let didUpdate = false

  try {
    const transition = document.startViewTransition(() => {
      didUpdate = true
      toggleFn()
    })

    activeTransition = transition

    transition.ready
      .then(() => {
        let animatedWithWAAPI = false
        const clipPath = isShrink
          ? [
              `circle(${maxRadius}px at ${centerX}px ${centerY}px)`,
              `circle(0px at ${centerX}px ${centerY}px)`,
            ]
          : [
              `circle(0px at ${centerX}px ${centerY}px)`,
              `circle(${maxRadius}px at ${centerX}px ${centerY}px)`,
            ]

        try {
          if (typeof root.animate === 'function') {
            root.animate(
              { clipPath },
              {
                duration: TRANSITION_DURATION_MS,
                easing: TRANSITION_EASING,
                pseudoElement: isShrink
                  ? '::view-transition-old(root)'
                  : '::view-transition-new(root)',
              }
            )
            animatedWithWAAPI = true
          }
        } catch {
          // pseudoElement or animate failed, fallback to CSS keyframes
        }

        if (!animatedWithWAAPI) {
          root.classList.add('vt-css-fallback')
        }
      })
      .catch(() => {
        // Transition skipped or rejected; handled gracefully
      })

    const onFinished = () => {
      if (activeTransition === transition) {
        activeTransition = null
        clearTransitionState(root)
      }
    }

    transition.finished.then(onFinished, onFinished)
  } catch {
    // If startViewTransition threw before executing callback, ensure theme toggles
    clearTransitionState(root)
    activeTransition = null
    if (!didUpdate) {
      toggleFn()
    }
  }
}
