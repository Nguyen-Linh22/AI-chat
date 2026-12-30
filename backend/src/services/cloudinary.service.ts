import cloudinary from '../config/cloudinary.js'

export const uploadFileToCloudinary = async (
  filePath: string,
  fileName: string
) => {
  const result = await cloudinary.uploader.upload(filePath, {
    resource_type: 'auto',
    use_filename: true,
    unique_filename: true,
    filename_override: fileName
  })

  return result
}

export const getResourceTypeFromMime = (mimeType?: string): 'image' | 'raw' => {
  // Với upload resource_type='auto', Cloudinary lưu cả ảnh lẫn PDF dưới resource_type='image'
  if (
    mimeType &&
    (mimeType.startsWith('image/') || mimeType === 'application/pdf')
  ) {
    return 'image'
  }
  return 'raw'
}

/**
 * Xóa file trên Cloudinary khi xảy ra lỗi DB (rollback) hoặc khi user xóa Message/Chat.
 * Sử dụng đúng public_id và resource_type; với PDF thử thêm fallback 'raw' nếu không tìm thấy ở 'image'.
 * Lỗi dọn dẹp được bắt và ghi log server-side, không làm crash luồng xóa DB.
 */
export const deleteFileFromCloudinary = async (
  publicId?: string,
  resourceType: 'image' | 'raw' | 'video' | string = 'image',
  fallbackRaw = false
): Promise<void> => {
  if (!publicId) return

  try {
    const res = await cloudinary.uploader.destroy(publicId, {
      resource_type: resourceType as any
    })

    if (fallbackRaw && resourceType === 'image' && res?.result === 'not found') {
      await cloudinary.uploader.destroy(publicId, {
        resource_type: 'raw'
      })
      console.log(`CLOUDINARY CLEANUP: Đã xóa file ${publicId} (raw fallback)`)
      return
    }

    console.log(
      `CLOUDINARY CLEANUP: Đã xóa file ${publicId} (${resourceType})`
    )
  } catch (error) {
    console.error(`CLOUDINARY CLEANUP ERROR: Không thể xóa file ${publicId}:`, error)
  }
}

/**
 * Xóa danh sách file đính kèm trên Cloudinary song song và an toàn.
 * Bỏ qua các attachment không có cloudinaryPublicId (backward-compatibility).
 */
export const cleanupCloudinaryAttachments = async (
  attachments: Array<{ cloudinaryPublicId: string | null; fileType: string }>
): Promise<void> => {
  const targets = attachments.filter((att) => Boolean(att.cloudinaryPublicId))
  if (targets.length === 0) return

  await Promise.allSettled(
    targets.map((attachment) => {
      const resourceType = getResourceTypeFromMime(attachment.fileType)
      const isPdf = attachment.fileType === 'application/pdf'
      return deleteFileFromCloudinary(
        attachment.cloudinaryPublicId!,
        resourceType,
        isPdf
      )
    })
  )
}