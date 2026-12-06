/**
 * Android shares reach the app as a deep link with the `expo-sharing` host.
 * Sending them to the share screen keeps the Confirm screen's own params clean:
 * that screen only ever receives text.
 */
export async function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    if (new URL(path).hostname === 'expo-sharing') return '/share'
    return path
  } catch {
    return '/'
  }
}
