import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, it, expect, beforeEach, vi } from 'vitest'
import { WelcomeScreen } from './WelcomeScreen'
import { useThemeStore } from '../../stores/themeStore'

describe('WelcomeScreen (Light & Dark focused 4-card layout)', () => {
  beforeEach(() => {
    useThemeStore.setState({ theme: 'dark' })
  })

  it('renders greeting with user name and workspace subtitle', () => {
    render(<WelcomeScreen userName="Linh" onSelectPrompt={vi.fn()} />)

    expect(screen.getByRole('heading', { level: 2, name: /Chào mừng, Linh!/i })).toBeInTheDocument()
    expect(
      screen.getByText(/Hôm nay tôi có thể hỗ trợ gì cho công việc của bạn/i)
    ).toBeInTheDocument()
  })

  it('renders accessible sr-only text for regression test suites', () => {
    render(<WelcomeScreen userName="Test" onSelectPrompt={vi.fn()} />)

    expect(
      screen.getByText('Chưa có tin nhắn. Hãy bắt đầu cuộc trò chuyện!')
    ).toBeInTheDocument()
  })

  it('renders a focused grid of exactly 4 suggestion cards (<= 4 choices)', () => {
    render(<WelcomeScreen userName="Test" onSelectPrompt={vi.fn()} />)

    const heroButtons = screen.getAllByRole('button', { name: /^Khám phá:/i })
    expect(heroButtons).toHaveLength(4)
  })

  it('renders the truthful titles for all 4 suggestion cards', () => {
    render(<WelcomeScreen userName="Test" onSelectPrompt={vi.fn()} />)

    expect(screen.getByText('Phân tích & tối ưu code')).toBeInTheDocument()
    expect(screen.getByText('Tóm tắt tài liệu PDF / TXT')).toBeInTheDocument()
    expect(screen.getByText('Soạn thảo chuyên nghiệp')).toBeInTheDocument()
    expect(screen.getByText('Lên ý tưởng & lập kế hoạch')).toBeInTheDocument()
  })

  it('calls onSelectPrompt with the corresponding prompt when a card is clicked', async () => {
    const user = userEvent.setup()
    const onSelectPrompt = vi.fn()

    render(<WelcomeScreen userName="Test" onSelectPrompt={onSelectPrompt} />)

    const codeCard = screen.getByRole('button', { name: /Khám phá: Phân tích & tối ưu code/i })
    await user.click(codeCard)

    expect(onSelectPrompt).toHaveBeenCalledTimes(1)
    expect(onSelectPrompt).toHaveBeenCalledWith(
      expect.stringContaining('Hãy giúp tôi phân tích và tối ưu hóa đoạn mã sau')
    )
  })

  it('supports keyboard navigation and activation with Enter/Space', async () => {
    const user = userEvent.setup()
    const onSelectPrompt = vi.fn()

    render(<WelcomeScreen userName="Test" onSelectPrompt={onSelectPrompt} />)

    const docCard = screen.getByRole('button', { name: /Khám phá: Tóm tắt tài liệu PDF \/ TXT/i })
    docCard.focus()
    expect(docCard).toHaveFocus()

    await user.keyboard('{Enter}')
    expect(onSelectPrompt).toHaveBeenCalledTimes(1)

    const draftCard = screen.getByRole('button', { name: /Khám phá: Soạn thảo chuyên nghiệp/i })
    draftCard.focus()
    expect(draftCard).toHaveFocus()

    await user.keyboard(' ')
    expect(onSelectPrompt).toHaveBeenCalledTimes(2)
  })
})

describe('WelcomeScreen (Zyricon Theme: Dragon Emblem AI Orb & Honest Vietnamese Copy)', () => {
  beforeEach(() => {
    useThemeStore.setState({ theme: 'zyricon' })
  })

  it('renders Zyricon AI Orb with Dragon Emblem', () => {
    render(<WelcomeScreen userName="Zyricon User" onSelectPrompt={vi.fn()} />)

    const orb = screen.getByTestId('zyricon-ai-orb')
    expect(orb).toBeInTheDocument()
    expect(orb).toHaveAttribute('aria-label', 'Zyricon AI Dragon Orb')

    const img = orb.querySelector('img')
    expect(img).toBeInTheDocument()
    expect(img?.getAttribute('src')).toBeTruthy()
  })

  it('renders Vietnamese Zyricon welcome heading and personalized description', () => {
    render(<WelcomeScreen userName="Alex" onSelectPrompt={vi.fn()} />)

    expect(
      screen.getByRole('heading', { level: 2, name: /Sẵn sàng tạo điều gì mới\?/i })
    ).toBeInTheDocument()
    expect(screen.getByText(/Chào mừng, Alex!/i)).toBeInTheDocument()
  })

  it('renders 3 truthful action chips and 3 feature cards aligned with real capabilities', () => {
    render(<WelcomeScreen userName="Test" onSelectPrompt={vi.fn()} />)

    expect(screen.getAllByRole('button', { name: /^Gợi ý hành động:/i })).toHaveLength(3)
    expect(screen.getByRole('button', { name: /Gợi ý hành động: Tóm tắt tài liệu/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Gợi ý hành động: Lên ý tưởng/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Gợi ý hành động: Lập kế hoạch/i })).toBeInTheDocument()

    expect(screen.getAllByRole('button', { name: /^Khám phá:/i })).toHaveLength(3)
    expect(screen.getByRole('button', { name: /Khám phá: Phân tích tài liệu/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Khám phá: Soạn thảo & Dàn ý/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Khám phá: Trợ lý lập trình/i })).toBeInTheDocument()
  })

  it('dispatches prompt when Zyricon chip or card is activated', async () => {
    const user = userEvent.setup()
    const onSelectPrompt = vi.fn()

    render(<WelcomeScreen userName="Test" onSelectPrompt={onSelectPrompt} />)

    await user.click(screen.getByRole('button', { name: /Gợi ý hành động: Lập kế hoạch/i }))
    await user.click(screen.getByRole('button', { name: /Khám phá: Trợ lý lập trình/i }))

    expect(onSelectPrompt).toHaveBeenCalledTimes(2)
  })

  it('preserves accessible sr-only empty state text in Zyricon theme', () => {
    render(<WelcomeScreen userName="Test" onSelectPrompt={vi.fn()} />)

    expect(
      screen.getByText('Chưa có tin nhắn. Hãy bắt đầu cuộc trò chuyện!')
    ).toBeInTheDocument()
  })
})
