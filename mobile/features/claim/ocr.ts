import { File } from 'expo-file-system'
import TextRecognition from '@react-native-ml-kit/text-recognition'

/**
 * On-device text recognition for a screenshot or photo of a tip.
 *
 * The image is read by Google ML Kit on the phone. Nothing is uploaded, and a
 * shared image is deleted once it has been read.
 */
export async function readTextFromImage(uri: string): Promise<string> {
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
