import { z } from 'zod'

export const MAX_CHAT_TITLE_LENGTH = 50

export const renameChatSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Tên cuộc trò chuyện không được để trống')
    .max(MAX_CHAT_TITLE_LENGTH, 'Tên cuộc trò chuyện không được vượt quá 50 ký tự')
})