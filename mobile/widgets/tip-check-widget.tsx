import { Column, Text } from '@expo/ui/jetpack-compose'
import { background, cornerRadius, fillMaxWidth, paddingAll } from '@expo/ui/jetpack-compose/modifiers'
import { createWidget } from 'expo-widgets'

/**
 * The TipCheck home screen widget.
 *
 * It renders in its own runtime, away from the app: no hooks, no module state,
 * no async work. Everything it shows arrives as props, and the two notices
 * CoinGecko data must carry are written here.
 */
export interface TipCheckWidgetProps {
  hasData: boolean
  symbol: string
  verdict: string
  verdictColor: string
  change: string
  warning: string
  fetched: string
}

const TipCheckWidget = (props: TipCheckWidgetProps) => {
  'widget'
  return (
    <Column
      modifiers={[fillMaxWidth(), background('#0B0F14'), cornerRadius(20), paddingAll(14)]}
      verticalArrangement={{ spacedBy: 4 }}
    >
      <Text color="#7C9CFF" style={{ fontSize: 10, fontWeight: 'bold', letterSpacing: 1 }}>
        TIPCHECK
      </Text>
      {props.hasData ? (
        <Text
          color="#F2F5F7"
          maxLines={1}
          overflow="ellipsis"
          style={{ fontSize: 20, fontWeight: 'bold' }}
        >
          {props.symbol}
        </Text>
      ) : (
        <Text color="#F2F5F7" maxLines={2} style={{ fontSize: 13 }}>
          Open TipCheck to check a tip.
        </Text>
      )}
      {props.hasData ? (
        <Text
          color={props.verdictColor}
          maxLines={1}
          overflow="ellipsis"
          style={{ fontSize: 13, fontWeight: 'bold' }}
        >
          {props.verdict}
        </Text>
      ) : null}
      {props.hasData && props.change ? (
        <Text color="#9AA8B6" maxLines={1} overflow="ellipsis" style={{ fontSize: 11 }}>
          {props.change}
        </Text>
      ) : null}
      {props.hasData && props.warning ? (
        <Text color="#FFC857" maxLines={1} overflow="ellipsis" style={{ fontSize: 11 }}>
          {props.warning}
        </Text>
      ) : null}
      {props.hasData && props.fetched ? (
        <Text color="#9AA8B6" maxLines={1} style={{ fontSize: 9 }}>
          {props.fetched}
        </Text>
      ) : null}
      <Text color="#9AA8B6" maxLines={1} style={{ fontSize: 9 }}>
        Data by Coingecko API
      </Text>
      <Text color="#9AA8B6" maxLines={1} style={{ fontSize: 9 }}>
        Not financial advice
      </Text>
    </Column>
  )
}

export default createWidget<TipCheckWidgetProps>('TipCheckWidget', TipCheckWidget, {
  change: '',
  fetched: '',
  hasData: false,
  symbol: '',
  verdict: '',
  verdictColor: '#9AA8B6',
  warning: '',
})
