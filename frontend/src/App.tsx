import { useEffect, type ReactNode } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import AuthInitializer from './components/AuthInitializer'
import ErrorBoundary from './components/ErrorBoundary'
import ChatPage from './pages/ChatPage'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import { useAuthStore } from './stores/authStore'
import { useThemeStore } from './stores/themeStore'

function ThemeRouteSynchronizer() {
  const location = useLocation()
  const syncThemeForRoute = useThemeStore((state) => state.syncThemeForRoute)

  useEffect(() => {
    syncThemeForRoute(location.pathname)
  }, [location.pathname, syncThemeForRoute])

  return null
}

function ProtectedRoute({ children }: { children: ReactNode }) {
  const user = useAuthStore((state) => state.user)
  const authChecked = useAuthStore((state) => state.authChecked)

  if (!authChecked) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex h-screen h-dvh w-screen items-center justify-center bg-workspace-canvas text-sm text-slate-500 dark:text-slate-400"
      >
        Đang kiểm tra phiên đăng nhập...
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return <>{children}</>
}

function NotFoundPage() {
  return (
    <main className="flex min-h-screen min-h-dvh w-full flex-col items-center justify-center bg-workspace-canvas px-4 text-center text-slate-900 dark:text-slate-100">
      <p className="text-5xl font-extrabold tracking-tight text-amber-600 dark:text-amber-400">
        404
      </p>
      <h1 className="mt-3 text-xl font-bold">Không tìm thấy trang</h1>
      <p className="mt-2 max-w-sm text-sm text-slate-600 dark:text-slate-400">
        Đường dẫn bạn truy cập không tồn tại hoặc đã được di chuyển.
      </p>
      <Link
        to="/chat"
        className="mt-6 rounded-xl bg-amber-600 hover:bg-amber-700 px-4 py-2 text-sm font-semibold text-white transition"
      >
        Quay lại đoạn chat
      </Link>
    </main>
  )
}

function App() {
  return (
    <ErrorBoundary>
      <ThemeRouteSynchronizer />
      <AuthInitializer />

      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/chat"
          element={
            <ProtectedRoute>
              <ChatPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/chat/:chatId"
          element={
            <ProtectedRoute>
              <ChatPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/c/:chatId"
          element={
            <ProtectedRoute>
              <ChatPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/"
          element={<Navigate to="/chat" replace />}
        />

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </ErrorBoundary>
  )
}

export default App