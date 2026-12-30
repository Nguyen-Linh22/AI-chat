import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import MessageBubble from '../components/MessageBubble'
import { formatRelativeChatTime } from '../utils/chatDateGroups'

describe('UI Upgrade (Group A + B) Regressions', () => {
  it('MessageBubble requires inline confirmation before calling onDelete', async () => {
    const user = userEvent.setup()
    const onDelete = vi.fn()

    render(
      <MessageBubble
        role="ai"
        content="Câu trả lời mẫu"
        createdAt="2026-12-30T09:15:00.000Z"
        onDelete={onDelete}
      />
    )

    // First click enters confirmation state without deleting immediately
    await user.click(screen.getByRole('button', { name: 'Xóa tin nhắn' }))
    expect(onDelete).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Xác nhận xóa' })).toBeInTheDocument()

    // Cancel aborts deletion
    await user.click(screen.getByRole('button', { name: 'Hủy' }))
    expect(onDelete).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: 'Xác nhận xóa' })).not.toBeInTheDocument()

    // Confirm triggers onDelete once
    await user.click(screen.getByRole('button', { name: 'Xóa tin nhắn' }))
    await user.click(screen.getByRole('button', { name: 'Xác nhận xóa' }))
    expect(onDelete).toHaveBeenCalledTimes(1)
  })

  it('formatRelativeChatTime formats Vietnamese relative timestamps cleanly', () => {
    const now = Date.now()
    expect(formatRelativeChatTime(undefined)).toBe('')
    expect(formatRelativeChatTime('invalid')).toBe('')
    expect(formatRelativeChatTime(new Date(now - 10_000).toISOString())).toBe('Vừa xong')
    expect(formatRelativeChatTime(new Date(now - 5 * 60_000).toISOString())).toBe('5 phút trước')
    expect(formatRelativeChatTime(new Date(now - 3 * 3_600_000).toISOString())).toBe('3 giờ trước')
    expect(formatRelativeChatTime(new Date(now - 26 * 3_600_000).toISOString())).toBe('Hôm qua')
  })
})
