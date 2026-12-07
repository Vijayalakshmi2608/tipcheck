import { File } from 'expo-file-system'
import TextRecognition from '@react-native-ml-kit/text-recognition'

export const MAX_OCR_IMAGE_BYTES = 8 * 1024 * 1024

/**
 * On-device text recognition for a screenshot or photo of a tip.
 *
 * The image is read by Google ML Kit on the phone. Nothing is uploaded, and a
 * shared image is deleted once it has been read.
 */
export async function readTextFromImage(uri: string): Promise<string> {
  try {
    const file = new File(uri)
    if (file.exists && typeof file.size === 'number' && file.size > MAX_OCR_IMAGE_BYTES) {
      throw new Error('This image is too large to read on the device. Use a smaller screenshot.')
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('too large')) throw error
    // A content URI may not expose metadata to TipCheck; ML Kit can still try it.
  }
  const result = await TextRecognition.recognize(uri)
  return result.text
}

/**
 * Removes the shared image from the app's own cache. A content:// URI belongs
 * to the app that shared it and cannot be removed here, so a failure is
 * expected and harmless.
 */
export async function deleteSharedImage(uri: string): Promise<void> {
  try {
    const file = new File(uri)
    if (file.exists) file.delete()
  } catch {
    // Not ours to delete: nothing is left behind in TipCheck's own storage.
  }
}
