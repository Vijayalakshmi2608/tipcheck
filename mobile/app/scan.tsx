import { CameraView, useCameraPermissions } from 'expo-camera'
import { router } from 'expo-router'
import { useState } from 'react'
import { Text, View } from 'react-native'
import { AppButton, Card } from '@/components/app-button'
import { Screen } from '@/components/screen'
import { colors, fonts, type } from '@/constants/theme'

/**
 * Scans a QR code and hands whatever it holds to the Confirm screen, which
 * reads the address and the claim out of it. The camera is used for this one
 * scan and never records anything.
 */
export default function ScanScreen() {
  const [permission, requestPermission] = useCameraPermissions()
  const [scanned, setScanned] = useState(false)

  if (!permission) {
    return (
      <Screen>
        <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.body }}>
          Checking the camera permission…
        </Text>
      </Screen>
    )
  }

  if (!permission.granted) {
    return (
      <Screen>
        <Card>
          <Text style={{ color: colors.text, fontFamily: fonts.heading, fontSize: type.title }}>
            {permission.canAskAgain ? 'The camera is off' : 'Camera access is blocked'}
          </Text>
          <Text style={{ color: colors.muted, fontFamily: fonts.body, fontSize: type.body }}>
            {permission.canAskAgain
              ? 'TipCheck uses the camera only to scan a QR code you point it at. Nothing is recorded or uploaded.'
              : 'Allow the camera for TipCheck in Android settings, or paste the tip on the previous screen instead.'}
          </Text>
          {permission.canAskAgain ? (
            <AppButton onPress={() => void requestPermission()} testID="allow-camera" title="Allow camera" />
          ) : null}
        </Card>
      </Screen>
    )
  }

  return (
    <View style={{ backgroundColor: colors.background, flex: 1 }}>
      <CameraView
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        facing="back"
        onBarcodeScanned={
          scanned
            ? undefined
            : ({ data }) => {
                setScanned(true)
                router.replace({ params: { text: data }, pathname: '/confirm' })
              }
        }
        style={{ flex: 1 }}
        testID="qr-camera"
      />
      <View
        pointerEvents="none"
        style={{
          alignItems: 'center',
          backgroundColor: colors.background,
          bottom: 0,
          left: 0,
          padding: 16,
          position: 'absolute',
          right: 0,
        }}
      >
        <Text style={{ color: colors.text, fontFamily: fonts.body, fontSize: type.body }}>
          Point the camera at a QR code holding the tip or the address.
        </Text>
      </View>
    </View>
  )
}
