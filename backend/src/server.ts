import 'dotenv/config'
import app from './app.js'
import { ensureUploadDir, cleanupTempUploads } from './config/upload.config.js'
import { prisma } from './lib/prisma.js'

ensureUploadDir()
cleanupTempUploads()

const PORT = process.env.PORT || 3000
export const UPLOAD_CLEANUP_INTERVAL_MS = 60 * 60 * 1000 // 1 giờ
const SHUTDOWN_TIMEOUT_MS = 10_000

export const uploadCleanupTimer = setInterval(() => {
  cleanupTempUploads()
}, UPLOAD_CLEANUP_INTERVAL_MS)
uploadCleanupTimer.unref()

export const handleUnhandledRejection = (
  reason: unknown,
  promise?: Promise<unknown>
) => {
  console.error('Unhandled Rejection at:', promise, 'reason:', reason)
}

let isTerminating = false
export const handleUncaughtException = (error: Error) => {
  console.error('Uncaught Exception thrown:', error)
  if (!isTerminating) {
    isTerminating = true
    process.exit(1)
  }
}

process.on('unhandledRejection', handleUnhandledRejection)
process.on('uncaughtException', handleUncaughtException)

const server = app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`)
})

let isShuttingDown = false

export const gracefulShutdown = async (signal: string) => {
  if (isShuttingDown) {
    return
  }
  isShuttingDown = true
  console.log(`Received ${signal}. Starting graceful shutdown...`)

  clearInterval(uploadCleanupTimer)

  const forceExitTimer = setTimeout(() => {
    console.error('Graceful shutdown timed out. Forcing exit.')
    process.exit(1)
  }, SHUTDOWN_TIMEOUT_MS)
  forceExitTimer.unref()

  try {
    await new Promise<void>((resolve, reject) => {
      if (!server.listening) {
        resolve()
        return
      }
      server.close((err) => (err ? reject(err) : resolve()))
    })
    await prisma.$disconnect()
    clearTimeout(forceExitTimer)
    process.exit(0)
  } catch (error) {
    console.error('Error during graceful shutdown:', error)
    clearTimeout(forceExitTimer)
    process.exit(1)
  }
}

process.on('SIGTERM', () => {
  void gracefulShutdown('SIGTERM')
})

process.on('SIGINT', () => {
  void gracefulShutdown('SIGINT')
})

export default server
