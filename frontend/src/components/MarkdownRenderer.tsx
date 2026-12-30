import React, { createContext, useContext, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { PrismLight as SyntaxHighlighter } from 'react-syntax-highlighter'
import { oneDark, oneLight } from 'react-syntax-highlighter/dist/esm/styles/prism'
import bash from 'react-syntax-highlighter/dist/esm/languages/prism/bash'
import c from 'react-syntax-highlighter/dist/esm/languages/prism/c'
import cpp from 'react-syntax-highlighter/dist/esm/languages/prism/cpp'
import csharp from 'react-syntax-highlighter/dist/esm/languages/prism/csharp'
import css from 'react-syntax-highlighter/dist/esm/languages/prism/css'
import diff from 'react-syntax-highlighter/dist/esm/languages/prism/diff'
import docker from 'react-syntax-highlighter/dist/esm/languages/prism/docker'
import go from 'react-syntax-highlighter/dist/esm/languages/prism/go'
import graphql from 'react-syntax-highlighter/dist/esm/languages/prism/graphql'
import java from 'react-syntax-highlighter/dist/esm/languages/prism/java'
import javascript from 'react-syntax-highlighter/dist/esm/languages/prism/javascript'
import json from 'react-syntax-highlighter/dist/esm/languages/prism/json'
import jsx from 'react-syntax-highlighter/dist/esm/languages/prism/jsx'
import markdown from 'react-syntax-highlighter/dist/esm/languages/prism/markdown'
import markup from 'react-syntax-highlighter/dist/esm/languages/prism/markup'
import php from 'react-syntax-highlighter/dist/esm/languages/prism/php'
import python from 'react-syntax-highlighter/dist/esm/languages/prism/python'
import ruby from 'react-syntax-highlighter/dist/esm/languages/prism/ruby'
import rust from 'react-syntax-highlighter/dist/esm/languages/prism/rust'
import scss from 'react-syntax-highlighter/dist/esm/languages/prism/scss'
import sql from 'react-syntax-highlighter/dist/esm/languages/prism/sql'
import tsx from 'react-syntax-highlighter/dist/esm/languages/prism/tsx'
import typescript from 'react-syntax-highlighter/dist/esm/languages/prism/typescript'
import yaml from 'react-syntax-highlighter/dist/esm/languages/prism/yaml'
import { useThemeStore } from '../stores/themeStore'

SyntaxHighlighter.registerLanguage('bash', bash)
SyntaxHighlighter.registerLanguage('sh', bash)
SyntaxHighlighter.registerLanguage('shell', bash)
SyntaxHighlighter.registerLanguage('c', c)
SyntaxHighlighter.registerLanguage('cpp', cpp)
SyntaxHighlighter.registerLanguage('csharp', csharp)
SyntaxHighlighter.registerLanguage('cs', csharp)
SyntaxHighlighter.registerLanguage('css', css)
SyntaxHighlighter.registerLanguage('diff', diff)
SyntaxHighlighter.registerLanguage('docker', docker)
SyntaxHighlighter.registerLanguage('dockerfile', docker)
SyntaxHighlighter.registerLanguage('go', go)
SyntaxHighlighter.registerLanguage('graphql', graphql)
SyntaxHighlighter.registerLanguage('java', java)
SyntaxHighlighter.registerLanguage('javascript', javascript)
SyntaxHighlighter.registerLanguage('js', javascript)
SyntaxHighlighter.registerLanguage('json', json)
SyntaxHighlighter.registerLanguage('jsx', jsx)
SyntaxHighlighter.registerLanguage('markdown', markdown)
SyntaxHighlighter.registerLanguage('md', markdown)
SyntaxHighlighter.registerLanguage('markup', markup)
SyntaxHighlighter.registerLanguage('html', markup)
SyntaxHighlighter.registerLanguage('xml', markup)
SyntaxHighlighter.registerLanguage('php', php)
SyntaxHighlighter.registerLanguage('python', python)
SyntaxHighlighter.registerLanguage('py', python)
SyntaxHighlighter.registerLanguage('ruby', ruby)
SyntaxHighlighter.registerLanguage('rust', rust)
SyntaxHighlighter.registerLanguage('scss', scss)
SyntaxHighlighter.registerLanguage('sql', sql)
SyntaxHighlighter.registerLanguage('tsx', tsx)
SyntaxHighlighter.registerLanguage('typescript', typescript)
SyntaxHighlighter.registerLanguage('ts', typescript)
SyntaxHighlighter.registerLanguage('yaml', yaml)
SyntaxHighlighter.registerLanguage('yml', yaml)

const PreContext = createContext(false)

interface CodeBlockProps {
  language?: string
  content: string
  hasCursor?: boolean
  variant: 'message' | 'preview'
}

function CodeBlock({ language, content, hasCursor, variant }: CodeBlockProps) {
  const [copied, setCopied] = useState(false)
  const theme = useThemeStore((state) => state.theme)
  const isDark = theme === 'dark' || theme === 'zyricon'
  const isZyricon = theme === 'zyricon'
  const isPreview = variant === 'preview'

  const handleCopy = async () => {
    try {
      const cleanContent = isPreview ? content : content.replace(/\s?▌/g, '')
      await navigator.clipboard.writeText(cleanContent)
      setCopied(true)
      setTimeout(() => {
        setCopied(false)
      }, 1500)
    } catch (error) {
      console.error('Không thể copy code:', error)
    }
  }

  const displayLang = language ? language.toLowerCase() : isPreview ? 'code' : 'Code'

  return (
    <div
      data-testid={isPreview ? 'preview-code-block' : 'code-block'}
      data-theme={theme}
      className={`relative my-3 rounded-xl overflow-hidden border shadow-xs ${
        !isPreview && isZyricon
          ? 'border-[#694788]/35 bg-[#0C0615] shadow-[0_4px_24px_rgba(7,4,11,0.6)]'
          : 'border-slate-200 dark:border-white/10 bg-[#fafafa] dark:bg-[#282c34]'
      }`}
    >
      <div
        className={`flex items-center justify-between px-3.5 py-1.5 border-b text-xs select-none ${
          !isPreview && isZyricon
            ? 'bg-[#180E27]/90 border-[#694788]/25 text-[#C4A5B8]'
            : 'bg-slate-100/90 dark:bg-[#21252b] border-slate-200 dark:border-white/10 text-slate-600 dark:text-gray-300'
        }`}
      >
        <span
          data-testid={isPreview ? 'preview-code-language-badge' : 'code-language-badge'}
          className={`font-mono font-medium text-[11px] tracking-wide ${
            !isPreview && isZyricon ? 'text-[#C4A5B8]' : 'text-slate-600 dark:text-gray-300'
          }`}
        >
          {displayLang}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          title="Sao chép mã"
          className={`flex items-center gap-1 ${
            isPreview
              ? 'px-2 py-0.5 text-xs rounded-lg text-slate-600 dark:text-gray-300 hover:text-slate-900 dark:hover:text-indigo-200 hover:bg-slate-200/70 dark:hover:bg-[#1E1B4B]/40 transition-colors cursor-pointer focus-visible:ring-1 focus-visible:ring-amber-500/50 dark:focus-visible:ring-indigo-400/50 focus-visible:outline-none'
              : `px-2.5 py-1 text-xs rounded-lg transition-colors cursor-pointer focus-visible:ring-1 focus-visible:outline-none ${
                  isZyricon
                    ? 'text-[#C4A5B8] hover:text-[#F7F3F6] hover:bg-[#694788]/25 focus-visible:ring-[#C27595]/50'
                    : 'text-slate-600 dark:text-gray-300 hover:text-amber-800 dark:hover:text-indigo-200 hover:bg-amber-50 dark:hover:bg-[#1E1B4B]/40 focus-visible:ring-amber-600 dark:focus-visible:ring-indigo-400/50'
                }`
          }`}
        >
          {isPreview ? (
            copied ? 'Đã chép' : 'Sao chép'
          ) : copied ? (
            <>
              <svg
                className={`h-3.5 w-3.5 ${
                  isZyricon ? 'text-[#C27595]' : 'text-emerald-600 dark:text-emerald-400'
                }`}
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2.5}
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
              <span
                className={`${
                  isZyricon ? 'text-[#C27595]' : 'text-emerald-600 dark:text-emerald-400'
                } font-medium`}
              >
                Copied
              </span>
            </>
          ) : (
            <>
              <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
              <span>Copy</span>
            </>
          )}
        </button>
        {!isPreview && (
          <span className="sr-only" aria-live="polite">
            {copied ? 'Đã sao chép mã vào khay nhớ tạm' : ''}
          </span>
        )}
      </div>

      <div className="overflow-x-auto text-[13px]">
        <SyntaxHighlighter
          style={isDark ? oneDark : oneLight}
          language={language || 'text'}
          PreTag="div"
          customStyle={{
            margin: 0,
            padding: '0.875rem 1rem',
            background: 'transparent',
            fontSize: '0.8125rem',
            lineHeight: 1.6,
          }}
        >
          {content}
        </SyntaxHighlighter>
      </div>

      {hasCursor && (
        <span
          className={`ai-cursor absolute bottom-2 right-3 ${
            isZyricon ? 'text-[#C27595]' : 'text-amber-500 dark:text-indigo-400'
          } select-none text-sm`}
        >
          ▌
        </span>
      )}
    </div>
  )
}

/**
 * Đệ quy thay thế ký tự '▌' bằng component con trỏ nhấp nháy <span className="ai-cursor">
 * Giữ nguyên cấu trúc AST Markdown, không làm vỡ styling in đậm, nghiêng, code inline...
 */
function renderChildrenWithCursor(children: React.ReactNode, isZyricon = false): React.ReactNode {
  if (typeof children === 'string') {
    if (!children.includes('▌')) return children

    const parts = children.split('▌')
    return (
      <>
        {parts.map((part, index) => (
          <React.Fragment key={index}>
            {part}
            {index < parts.length - 1 && (
              <span
                className={`ai-cursor inline-block ml-0.5 ${
                  isZyricon ? 'text-[#C27595]' : 'text-amber-500 dark:text-indigo-400'
                } select-none align-baseline`}
                aria-hidden="true"
              >
                ▌
              </span>
            )}
          </React.Fragment>
        ))}
      </>
    )
  }

  if (Array.isArray(children)) {
    return children.map((child, index) => (
      <React.Fragment key={index}>
        {renderChildrenWithCursor(child, isZyricon)}
      </React.Fragment>
    ))
  }

  if (React.isValidElement(children)) {
    const element = children as React.ReactElement<{ children?: React.ReactNode }>
    if (element.props && element.props.children) {
      return React.cloneElement(
        element,
        undefined,
        renderChildrenWithCursor(element.props.children, isZyricon)
      )
    }
  }

  return children
}

interface MarkdownCodeProps extends React.ComponentPropsWithoutRef<'code'> {
  variant: 'message' | 'preview'
}

function MarkdownCode({
  className,
  children,
  variant,
  ...props
}: MarkdownCodeProps) {
  const isBlock = useContext(PreContext)
  const match = /language-(\w+)/.exec(className || '')
  const theme = useThemeStore((state) => state.theme)
  const isZyricon = theme === 'zyricon'
  const isPreview = variant === 'preview'

  if (isBlock || match) {
    const contentStr = String(children).replace(/\n$/, '')
    const hasCursor = !isPreview && contentStr.includes('▌')
    const cleanContent = isPreview ? contentStr : contentStr.replace(/\s?▌/g, '')

    return (
      <CodeBlock
        language={match ? match[1] : undefined}
        content={cleanContent}
        hasCursor={hasCursor}
        variant={variant}
      />
    )
  }

  return (
    <code
      className={
        isPreview
          ? 'rounded-md bg-slate-100 dark:bg-white/10 px-1.5 py-0.5 text-xs font-mono font-medium text-amber-800 dark:text-indigo-300 border border-slate-200/80 dark:border-white/10 break-words'
          : `rounded-md px-1.5 py-0.5 text-xs font-mono font-medium border break-words ${
              isZyricon
                ? 'bg-[#1D132D] text-[#E4A9C4] border-[#694788]/40'
                : 'bg-amber-50/80 dark:bg-white/10 text-amber-900 dark:text-indigo-200 border-amber-200/60 dark:border-white/10'
            }`
      }
      {...props}
    >
      {isPreview ? children : renderChildrenWithCursor(children, isZyricon)}
    </code>
  )
}

export interface MarkdownRendererProps {
  content: string
  variant?: 'message' | 'preview'
  isUser?: boolean
  isStreaming?: boolean
}

export function MarkdownRenderer({
  content,
  variant = 'message',
  isUser = false,
  isStreaming = false,
}: MarkdownRendererProps) {
  const theme = useThemeStore((state) => state.theme)
  const isZyricon = theme === 'zyricon'
  const isPreview = variant === 'preview'
  const renderContent = (children: React.ReactNode) =>
    isPreview ? children : renderChildrenWithCursor(children, isZyricon)

  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        img({ src, alt }) {
          if (typeof src !== 'string') {
            return null
          }

          const isAllowedSrc = isPreview
            ? src.startsWith('https://') || src.startsWith('http://') || src.startsWith('/')
            : src.startsWith('https://') || src.startsWith('http://')

          if (!isAllowedSrc) {
            return null
          }

          return (
            <span className="my-2.5 block">
              <img
                src={src}
                alt={alt && alt.trim() !== '' ? alt : isPreview ? 'Hình ảnh xem trước' : 'Hình ảnh tài liệu'}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className={`max-h-96 max-w-full rounded-xl border object-contain shadow-xs ${
                  !isPreview && isZyricon
                    ? 'border-[#694788]/30 shadow-[0_4px_20px_rgba(7,4,11,0.5)]'
                    : isPreview
                    ? 'border-slate-200 dark:border-white/10'
                    : 'border-slate-200 dark:border-gray-800'
                }`}
              />
            </span>
          )
        },
        a({ children, href, ...props }) {
          if (isPreview) {
            const isSafeUrl =
              typeof href === 'string' &&
              (href.startsWith('http://') ||
                href.startsWith('https://') ||
                href.startsWith('mailto:') ||
                href.startsWith('#') ||
                href.startsWith('/'))

            if (!isSafeUrl) {
              return (
                <span
                  data-testid="unsafe-link-neutralized"
                  className="text-slate-400 dark:text-gray-500 underline underline-offset-2 cursor-not-allowed"
                  title="Liên kết không an toàn bị vô hiệu hóa"
                >
                  {children}
                </span>
              )
            }

            return (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-amber-700 dark:text-indigo-400 underline underline-offset-2 hover:opacity-85 font-medium break-all"
                {...props}
              >
                {children}
              </a>
            )
          }

          return (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className={`underline underline-offset-2 ${
                isZyricon
                  ? 'text-[#C27595] hover:text-[#D98BA9]'
                  : isUser
                  ? 'text-sky-300 font-medium'
                  : 'text-sky-700 dark:text-indigo-400 font-medium'
              }`}
              {...props}
            >
              {renderContent(children)}
            </a>
          )
        },
        p({ children, ...props }) {
          return (
            <p
              className={
                isPreview
                  ? 'mb-2.5 last:mb-0 leading-relaxed text-xs sm:text-sm text-slate-700 dark:text-gray-200 break-words'
                  : 'mb-3 last:mb-0 leading-[1.68] text-[15px]'
              }
              {...props}
            >
              {renderContent(children)}
            </p>
          )
        },
        ul({ children, ...props }) {
          return (
            <ul
              className={
                isPreview
                  ? 'my-2 ml-5 list-disc space-y-1 text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-gray-200'
                  : 'my-2.5 ml-5 list-disc space-y-1.5 text-[15px] leading-[1.68]'
              }
              {...props}
            >
              {renderContent(children)}
            </ul>
          )
        },
        ol({ children, ...props }) {
          return (
            <ol
              className={
                isPreview
                  ? 'my-2 ml-5 list-decimal space-y-1 text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-gray-200'
                  : 'my-2.5 ml-5 list-decimal space-y-1.5 text-[15px] leading-[1.68]'
              }
              {...props}
            >
              {renderContent(children)}
            </ol>
          )
        },
        li({ children, ...props }) {
          return (
            <li className="pl-0.5 leading-relaxed" {...props}>
              {renderContent(children)}
            </li>
          )
        },
        h1({ children, ...props }) {
          return (
            <h1
              className={
                isPreview
                  ? 'text-xl sm:text-2xl font-bold mt-4 mb-2 tracking-tight leading-snug text-slate-900 dark:text-white border-b border-slate-200/60 dark:border-white/[0.08] pb-1'
                  : `text-xl sm:text-2xl font-bold mt-4 mb-2 tracking-tight leading-snug ${isZyricon ? 'text-[#F7F3F6]' : ''}`
              }
              {...props}
            >
              {renderContent(children)}
            </h1>
          )
        },
        h2({ children, ...props }) {
          return (
            <h2
              className={
                isPreview
                  ? 'text-lg sm:text-xl font-bold mt-3.5 mb-1.5 tracking-tight leading-snug text-slate-900 dark:text-white border-b border-slate-200/40 dark:border-white/[0.05] pb-0.5'
                  : `text-lg sm:text-xl font-bold mt-3.5 mb-1.5 tracking-tight leading-snug ${isZyricon ? 'text-[#F7F3F6]' : ''}`
              }
              {...props}
            >
              {renderContent(children)}
            </h2>
          )
        },
        h3({ children, ...props }) {
          return (
            <h3
              className={
                isPreview
                  ? 'text-base sm:text-lg font-semibold mt-3 mb-1 tracking-tight leading-snug text-slate-800 dark:text-gray-100'
                  : `text-base sm:text-lg font-semibold mt-3 mb-1 tracking-tight leading-snug ${isZyricon ? 'text-[#F7F3F6]' : ''}`
              }
              {...props}
            >
              {renderContent(children)}
            </h3>
          )
        },
        h4({ children, ...props }) {
          return (
            <h4
              className={
                isPreview
                  ? 'text-sm sm:text-base font-semibold mt-2.5 mb-1 tracking-tight leading-snug text-slate-800 dark:text-gray-200'
                  : `text-sm sm:text-base font-semibold mt-2.5 mb-1 tracking-tight leading-snug ${isZyricon ? 'text-[#F7F3F6]' : ''}`
              }
              {...props}
            >
              {renderContent(children)}
            </h4>
          )
        },
        blockquote({ children, ...props }) {
          return (
            <blockquote
              className={
                isPreview
                  ? 'my-2.5 border-l-3 border-amber-500/60 dark:border-indigo-500/60 pl-3.5 italic text-slate-600 dark:text-gray-400 bg-slate-50/50 dark:bg-white/[0.02] py-1 rounded-r-lg'
                  : `my-2.5 border-l-3 pl-3.5 italic py-1 rounded-r-lg ${
                      isZyricon
                        ? 'border-[#98578D] bg-[#180F26]/60 text-[#C4A5B8]'
                        : 'border-amber-500/70 dark:border-indigo-500/60 text-slate-700 dark:text-gray-400 bg-amber-50/40 dark:bg-white/[0.02]'
                    }`
              }
              {...props}
            >
              {renderContent(children)}
            </blockquote>
          )
        },
        hr({ ...props }) {
          return <hr className="my-4 border-slate-200 dark:border-white/10" {...props} />
        },
        table({ children, ...props }) {
          return (
            <div
              data-testid={isPreview ? 'preview-table-container' : 'table-container'}
              tabIndex={isPreview ? undefined : 0}
              role={isPreview ? undefined : 'region'}
              aria-label={isPreview ? undefined : 'Bảng dữ liệu'}
              className={
                isPreview
                  ? 'my-3.5 w-full max-w-full overflow-x-auto rounded-xl border border-slate-200/90 dark:border-white/10 shadow-2xs'
                  : `my-3.5 w-full max-w-full overflow-x-auto rounded-xl border shadow-2xs focus-visible:ring-2 focus-visible:outline-none ${
                      isZyricon
                        ? 'border-[#694788]/30 bg-[#120B1C]/60 focus-visible:ring-[#C27595]/50'
                        : 'border-slate-200/90 dark:border-white/10 focus-visible:ring-amber-600 dark:focus-visible:ring-indigo-400/50'
                    }`
              }
            >
              <table
                className={
                  isPreview
                    ? 'w-full min-w-full border-collapse text-left text-xs sm:text-sm'
                    : 'w-full min-w-full border-collapse text-left text-sm'
                }
                {...props}
              >
                {children}
              </table>
            </div>
          )
        },
        thead({ children, ...props }) {
          return (
            <thead
              className={`border-b text-xs font-semibold uppercase tracking-wider ${
                !isPreview && isZyricon
                  ? 'bg-[#1C122C]/90 border-[#694788]/30 text-[#C4A5B8]'
                  : 'bg-slate-50 dark:bg-white/[0.04] border-slate-200/90 dark:border-white/10 text-slate-700 dark:text-gray-200'
              }`}
              {...props}
            >
              {children}
            </thead>
          )
        },
        tbody({ children, ...props }) {
          return (
            <tbody
              className={`divide-y ${
                !isPreview && isZyricon
                  ? 'divide-[#694788]/20 bg-transparent'
                  : 'divide-slate-200/70 dark:divide-white/[0.06] bg-white/40 dark:bg-transparent'
              }`}
              {...props}
            >
              {children}
            </tbody>
          )
        },
        tr({ children, ...props }) {
          return (
            <tr
              className={`transition-colors ${
                !isPreview && isZyricon
                  ? 'hover:bg-[#25173D]/40'
                  : 'hover:bg-slate-50/70 dark:hover:bg-white/[0.02]'
              }`}
              {...props}
            >
              {children}
            </tr>
          )
        },
        th({ children, ...props }) {
          return (
            <th
              scope={isPreview ? undefined : 'col'}
              className={`${isPreview ? 'px-3.5 py-2' : 'px-3.5 py-2.5'} text-xs font-semibold tracking-wider ${
                !isPreview && isZyricon ? 'text-[#C4A5B8]' : 'text-slate-700 dark:text-gray-200'
              }`}
              {...props}
            >
              {renderContent(children)}
            </th>
          )
        },
        td({ children, ...props }) {
          return (
            <td
              className={`${isPreview ? 'px-3.5 py-2 text-xs sm:text-sm' : 'px-3.5 py-2.5 text-sm'} align-middle leading-relaxed ${
                !isPreview && isZyricon ? 'text-[#EBDDE9]' : 'text-slate-700 dark:text-gray-300'
              }`}
              {...props}
            >
              {renderContent(children)}
            </td>
          )
        },
        pre({ children }) {
          return <PreContext.Provider value={true}>{children}</PreContext.Provider>
        },
        code(props) {
          return <MarkdownCode {...props} variant={variant} />
        },
      }}
    >
      {!isPreview && isStreaming && content ? content + ' ▌' : content}
    </ReactMarkdown>
  )
}

export default MarkdownRenderer
