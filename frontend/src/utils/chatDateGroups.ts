import type { ChatSession } from '../services/chatService'

export type DateGroupId = 'today' | 'yesterday' | 'previous7Days' | 'older'

export interface ChatDateGroup {
  id: DateGroupId
  label: string
  chats: ChatSession[]
}

/**
 * Groups chat sessions into human-readable date buckets according to browser local timezone:
 * - Hôm nay: current calendar day (from 00:00:00 local time)
 * - Hôm qua: previous calendar day
 * - 7 ngày trước: previous 7 days (exclusive of yesterday)
 * - Cũ hơn: anything older or with invalid/missing date
 */
export function groupChatsByDate(chats: ChatSession[], referenceDate: Date = new Date()): ChatDateGroup[] {
  if (!chats || chats.length === 0) {
    return []
  }

  // Local calendar boundaries
  const startOfToday = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate()
  ).getTime()

  const startOfYesterday = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() - 1
  ).getTime()

  const startOf7DaysAgo = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() - 7
  ).getTime()

  const groups: Record<DateGroupId, ChatSession[]> = {
    today: [],
    yesterday: [],
    previous7Days: [],
    older: [],
  }

  for (const chat of chats) {
    const dateValue = chat.updatedAt || chat.createdAt
    if (!dateValue) {
      // In mocks/tests where timestamps are omitted, keep them under 'today' so they remain accessible
      groups.today.push(chat)
      continue
    }

    const timestamp = new Date(dateValue).getTime()

    if (Number.isNaN(timestamp)) {
      groups.older.push(chat)
      continue
    }

    if (timestamp >= startOfToday) {
      groups.today.push(chat)
    } else if (timestamp >= startOfYesterday) {
      groups.yesterday.push(chat)
    } else if (timestamp >= startOf7DaysAgo) {
      groups.previous7Days.push(chat)
    } else {
      groups.older.push(chat)
    }
  }

  const result: ChatDateGroup[] = [
    { id: 'today', label: 'Hôm nay', chats: groups.today },
    { id: 'yesterday', label: 'Hôm qua', chats: groups.yesterday },
    { id: 'previous7Days', label: '7 ngày trước', chats: groups.previous7Days },
    { id: 'older', label: 'Cũ hơn', chats: groups.older },
  ]

  return result.filter((g) => g.chats.length > 0)
}

/**
 * Định dạng thời gian tương đối tiếng Việt thống nhất cho Sidebar và SearchChatModal.
 */
export function formatRelativeChatTime(dateStr?: string): string {
  if (!dateStr) {
    return ''
  }
  const timestamp = new Date(dateStr).getTime()
  if (Number.isNaN(timestamp)) {
    return ''
  }
  const diffMs = Math.max(0, Date.now() - timestamp)
  const mins = Math.floor(diffMs / 60_000)
  if (mins < 1) return 'Vừa xong'
  if (mins < 60) return `${mins} phút trước`
  const hours = Math.floor(diffMs / 3_600_000)
  if (hours < 24) return `${hours} giờ trước`
  const days = Math.floor(diffMs / 86_400_000)
  if (days === 1) return 'Hôm qua'
  if (days < 7) return `${days} ngày trước`
  return new Date(timestamp).toLocaleDateString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
  })
}
