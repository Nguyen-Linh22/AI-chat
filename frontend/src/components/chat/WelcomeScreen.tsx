import React from 'react'
import { useThemeStore } from '../../stores/themeStore'
import ZyriconAIOrb from './ZyriconAIOrb'

export interface WelcomeScreenProps {
  userName?: string
  onSelectPrompt: (promptText: string) => void
}

interface HeroCardItem {
  id: string
  title: string
  description: string
  prompt: string
  iconType: 'code' | 'document' | 'feather' | 'sparkles'
  badgeColor: string
}

interface ZyriconActionChip {
  id: string
  label: string
  prompt: string
  icon: 'document' | 'brainstorm' | 'plan'
}

interface ZyriconFeatureCard {
  id: string
  title: string
  badge: string
  description: string
  prompt: string
  icon: 'document' | 'presentation' | 'terminal'
}

const HERO_CARDS: HeroCardItem[] = [
  {
    id: 'code-opt',
    title: 'Phân tích & tối ưu code',
    description: 'Debug lỗi, giải thích thuật toán và tối ưu hiệu năng mã nguồn.',
    prompt:
      'Hãy giúp tôi phân tích và tối ưu hóa đoạn mã sau. Hãy giải thích từng vấn đề và đề xuất cách cải thiện:',
    iconType: 'code',
    badgeColor: 'bg-sky-500/10 text-sky-700 dark:text-sky-300 border border-sky-500/20',
  },
  {
    id: 'doc-summary',
    title: 'Tóm tắt tài liệu PDF / TXT',
    description: 'Đính kèm file tài liệu để trích xuất ý chính và hỏi đáp nhanh.',
    prompt:
      'Hãy tóm tắt ngắn gọn các ý chính của tài liệu đính kèm thành các gạch đầu dòng rõ ràng:',
    iconType: 'document',
    badgeColor: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20',
  },
  {
    id: 'pro-draft',
    title: 'Soạn thảo chuyên nghiệp',
    description: 'Viết email, báo cáo hoặc đề xuất dự án rõ ràng, mạch lạc.',
    prompt:
      'Hãy giúp tôi soạn thảo một văn bản chuyên nghiệp. Trước tiên, hãy hỏi tôi về mục tiêu, người nhận và những thông tin cần có.',
    iconType: 'feather',
    badgeColor: 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20',
  },
  {
    id: 'idea-plan',
    title: 'Lên ý tưởng & lập kế hoạch',
    description: 'Biến ý tưởng thành lộ trình thực hiện cụ thể theo từng bước.',
    prompt:
      'Hãy giúp tôi phát triển một ý tưởng thành kế hoạch thực hiện cụ thể, gồm các giai đoạn, công việc ưu tiên và kết quả mong đợi.',
    iconType: 'sparkles',
    badgeColor: 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/20',
  },
]

const ZYRICON_ACTION_CHIPS: ZyriconActionChip[] = [
  {
    id: 'zyricon-chip-doc',
    label: 'Tóm tắt tài liệu',
    prompt: 'Hãy tóm tắt ngắn gọn các ý chính của tài liệu sau đây thành các gạch đầu dòng rõ ràng: ',
    icon: 'document',
  },
  {
    id: 'zyricon-chip-brainstorm',
    label: 'Lên ý tưởng',
    prompt: 'Hãy cùng tôi brainstorm các ý tưởng sáng tạo và độc đáo cho: ',
    icon: 'brainstorm',
  },
  {
    id: 'zyricon-chip-plan',
    label: 'Lập kế hoạch',
    prompt: 'Hãy giúp tôi lập kế hoạch hành động từng bước chi tiết và khả thi cho: ',
    icon: 'plan',
  },
]

const ZYRICON_FEATURE_CARDS: ZyriconFeatureCard[] = [
  {
    id: 'zyricon-feat-doc',
    title: 'Phân tích tài liệu',
    badge: 'PDF & TXT',
    description: 'Tải lên file PDF hoặc TXT để tóm tắt nội dung, tra cứu thông tin và đặt câu hỏi chuyên sâu.',
    prompt: 'Hãy phân tích và tóm tắt các điểm quan trọng nhất trong tài liệu đính kèm: ',
    icon: 'document',
  },
  {
    id: 'zyricon-feat-presentation',
    title: 'Soạn thảo & Dàn ý',
    badge: 'Báo cáo & Slide',
    description: 'Lên cấu trúc dàn ý, phân bổ slide và soạn thảo nội dung thuyết trình súc tích, thuyết phục.',
    prompt: 'Hãy giúp tôi xây dựng cấu trúc bài thuyết trình chuyên nghiệp gồm dàn ý từng slide cho chủ đề: ',
    icon: 'presentation',
  },
  {
    id: 'zyricon-feat-dev',
    title: 'Trợ lý lập trình',
    badge: 'Code & Kiến trúc',
    description: 'Viết mã nguồn, debug lỗi, tối ưu hiệu năng thuật toán và giải thích kiến trúc kỹ thuật.',
    prompt: 'Hãy đóng vai trò trợ lý lập trình chuyên nghiệp, giúp tôi phân tích và giải quyết bài toán kỹ thuật sau: ',
    icon: 'terminal',
  },
]

function renderHeroIcon(type: HeroCardItem['iconType']) {
  switch (type) {
    case 'code':
      return (
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
        </svg>
      )
    case 'document':
      return (
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      )
    case 'feather':
      return (
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
        </svg>
      )
    case 'sparkles':
      return (
        <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.286L13 21l-2.286-6.857L5 12l5.714-2.286L13 3z" />
        </svg>
      )
  }
}

function renderZyriconChipIcon(type: ZyriconActionChip['icon']) {
  switch (type) {
    case 'document':
      return (
        <svg className="h-3.5 w-3.5 text-[#C27595]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      )
    case 'brainstorm':
      return (
        <svg className="h-3.5 w-3.5 text-[#C27595]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
          <path d="M9 18h6" />
          <path d="M10 22h4" />
        </svg>
      )
    case 'plan':
      return (
        <svg className="h-3.5 w-3.5 text-[#C27595]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m9 11 3 3L22 4" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
        </svg>
      )
  }
}

function renderZyriconFeatureIcon(type: ZyriconFeatureCard['icon']) {
  switch (type) {
    case 'document':
      return (
        <svg className="h-4 w-4 text-[#C27595]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      )
    case 'presentation':
      return (
        <svg className="h-4 w-4 text-[#C27595]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2 3h20" />
          <path d="M21 3v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V3" />
          <path d="m7 21 5-5 5 5" />
        </svg>
      )
    case 'terminal':
      return (
        <svg className="h-4 w-4 text-[#C27595]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <polyline points="4 17 10 11 4 5" />
          <line x1="12" x2="20" y1="19" y2="19" />
        </svg>
      )
  }
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({
  userName = 'bạn',
  onSelectPrompt,
}) => {
  const currentTheme = useThemeStore((state) => state.theme)
  const isZyricon = currentTheme === 'zyricon'

  /* ZYRICON THEME: Cosmic Welcome Experience */
  if (isZyricon) {
    return (
      <div className="flex flex-col items-center justify-center text-center w-full max-w-3xl mx-auto pt-4 sm:pt-8 pb-6 px-3 sm:px-4 animate-dropdown-fade">
        <span className="sr-only">
          Chưa có tin nhắn. Hãy bắt đầu cuộc trò chuyện!
        </span>

        <div className="mb-4 sm:mb-6">
          <ZyriconAIOrb />
        </div>

        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F7F3F6] leading-tight mb-2">
          Sẵn sàng tạo điều gì mới?
        </h2>

        <p className="text-xs sm:text-sm md:text-base text-[#C4A5B8] max-w-lg mx-auto leading-relaxed mb-6 font-normal">
          Chào mừng, {userName}! Chọn nhanh một gợi ý bên dưới, đính kèm tài liệu PDF/TXT hoặc nhập câu hỏi để bắt đầu.
        </p>

        <div className="w-full mb-6">
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5">
            {ZYRICON_ACTION_CHIPS.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => onSelectPrompt(chip.prompt)}
                className="inline-flex items-center gap-2 rounded-full border border-[#694788]/35 bg-[#140E20]/90 px-3.5 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-medium text-[#E4D7EE] shadow-xs hover:border-[#C27595]/60 hover:bg-[#1D152D] hover:text-[#FFFFFF] transition-all active:scale-95 motion-reduce:active:scale-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C27595]"
                aria-label={`Gợi ý hành động: ${chip.label}`}
              >
                {renderZyriconChipIcon(chip.icon)}
                <span>{chip.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="w-full">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 w-full text-left">
            {ZYRICON_FEATURE_CARDS.map((card, index) => (
              <button
                key={card.id}
                type="button"
                onClick={() => onSelectPrompt(card.prompt)}
                className={`animate-prompt-card stagger-${index} group flex flex-col justify-between rounded-2xl border border-[#694788]/30 bg-[#140E20]/80 p-4 sm:p-5 transition-all duration-200 hover:border-[#98578D]/60 hover:bg-[#1D152D] hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 active:scale-[0.98] motion-reduce:active:scale-100 shadow-xs backdrop-blur-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C27595] focus-visible:ring-offset-2 focus-visible:ring-offset-[#07040B]`}
                aria-label={`Khám phá: ${card.title}`}
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#694788]/25 border border-[#98578D]/35">
                      {renderZyriconFeatureIcon(card.icon)}
                    </div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#C4A5B8] bg-[#694788]/15 border border-[#694788]/25 px-2 py-0.5 rounded-full">
                      {card.badge}
                    </span>
                  </div>

                  <h3 className="text-sm sm:text-base font-semibold text-[#F7F3F6] group-hover:text-[#C27595] leading-snug transition-colors mb-1.5">
                    {card.title}
                  </h3>

                  <p className="text-xs text-[#C4A5B8] leading-relaxed line-clamp-3">
                    {card.description}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    )
  }

  /* LIGHT & DARK THEMES: Focused 4-choice Operate Welcome */
  return (
    <div className="flex flex-col items-start justify-center w-full max-w-3xl mx-auto pt-8 sm:pt-14 pb-6 px-2 sm:px-4 animate-dropdown-fade">
      <span className="sr-only">
        Chưa có tin nhắn. Hãy bắt đầu cuộc trò chuyện!
      </span>

      <div className="w-full mb-7 rounded-2xl bg-white/70 dark:bg-transparent backdrop-blur-md p-5 sm:p-6 border border-white/80 dark:border-transparent shadow-2xs dark:shadow-none">
        <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-[#F1F5F9]">
          Chào mừng, {userName}!
        </h2>

        <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 max-w-xl leading-relaxed">
          Hôm nay tôi có thể hỗ trợ gì cho công việc của bạn? Chọn một gợi ý bên dưới, thả file PDF/TXT hoặc nhập câu hỏi trực tiếp.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full">
        {HERO_CARDS.map((card, index) => (
          <button
            key={card.id}
            type="button"
            onClick={() => onSelectPrompt(card.prompt)}
            className={`animate-prompt-card stagger-${index} group flex items-start gap-3.5 text-left rounded-2xl border border-slate-200/90 dark:border-white/[0.08] bg-white/95 dark:bg-white/[0.03] p-4 transition-all duration-200 hover:border-amber-400/70 dark:hover:border-white/20 hover:bg-amber-50/40 dark:hover:bg-white/[0.06] hover:shadow-sm hover:-translate-y-0.5 motion-reduce:hover:translate-y-0 active:scale-[0.99] motion-reduce:active:scale-100 backdrop-blur-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 dark:focus-visible:ring-slate-400 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0B0F17]`}
            aria-label={`Khám phá: ${card.title}`}
          >
            <div
              className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${card.badgeColor}`}
            >
              {renderHeroIcon(card.iconType)}
            </div>

            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 group-hover:text-amber-700 dark:group-hover:text-white leading-snug transition-colors mb-1">
                {card.title}
              </h3>

              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
                {card.description}
              </p>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}

export default WelcomeScreen
