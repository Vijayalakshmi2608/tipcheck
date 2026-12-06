import { router } from 'expo-router'
import { useIncomingShare } from 'expo-sharing'
import { useEffect, useRef, useState } from 'react'
import { Text } from 'react-native'
import { AppButton, Card } from '@/components/app-button'
import { Screen } from '@/components/screen'
import { deleteSharedImage, readTextFromImage } from '@/features/claim/ocr'
import { Skeleton } from '@/features/token/ui/report-ui'
import { colors, fonts, space, type } from '@/constants/theme'

/**
 * The landing point for anything shared to TipCheck from another app.
 *
 * Text goes straight to Confirm. An image is read on the device with ML Kit,
 * then deleted, and the text it held goes to Confirm. Either way the user
 * checks what was read before anything is looked up.
 */
export default function ShareScreen() {
  const { clearSharedPayloads, error, isResolving, resolvedSharedPayloads } = useIncomingShare()
  const handled = useRef(false)
  const [problem, setProblem] = useState<string>()

  useEffect(() => {
    if (handled.current || isResolving || error || resolvedSharedPayloads.length === 0) return
    handled.current = true
    const payloads = resolvedSharedPayloads

    const open = (text: string) => {
      clearSharedPayloads()
      router.replace({ params: { text }, pathname: '/confirm' })
    }

    const readShare = async () => {
      const text = payloads
        .filter((payload) => payload.contentType === 'text')
        .map((payload) => payload.value?.trim())
        .find((value): value is string => Boolean(value))

      if (text) {
        open(text)
        return
      }

      const contentUri = payloads.find(
        (payload) => payload.contentType === 'image' && payload.contentUri,
      )?.contentUri
      if (!contentUri) {
        setProblem('That share holds no text or image TipCheck can read. Paste the tip instead.')
        return
      }

      try {
        const recognised = await readTextFromImage(contentUri)
        // The image was only needed for its text: remove it from our cache.
        await deleteSharedImage(contentUri)
        if (recognised.trim().length === 0) {
          setProblem('No readable text was found in that image. Try a clearer screenshot, or paste the tip.')
          return
        }
        open(recognised)
      } catch {
        setProblem('TipCheck could not read that image on this device. Paste the tip instead.')
      }
    }

    void readShare()
  }, [clearSharedPayloads, error, isResolving, resolvedSharedPayloads])

  const message = problem ?? (error ? 'That share could not be read. Paste the tip instead.' : undefined)

  return (
    <Screen>
      {message ? (
        <Card>
          <Text style={{ color: colors.unknown, fontFamily: fonts.heading, fontSize: type.title }}>
            ⚠ Could not read that share
          </Text>
          <Text style={{ color: colors.text, fontFamily: fonts.body, fontSize: type.body }}>{message}</Text>
          <AppButton
            onPress={() => router.replace({ pathname: '/confirm' })}
            testID="share-paste-instead"
            title="Paste the tip instead"
            variant="secondary"
          />
        </Card>
      ) : (
        <Skeleton label="Reading what was shared, on this device…" />
      )}
      <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.caption, paddingTop: space(1) }}>
        Shared text and images are read on the phone. An image is deleted once its text has been read.
      </Text>
    </Screen>
  )
}
