import { forwardRef, useRef } from 'react'
import { Animated, Platform, Pressable, StyleSheet, type GestureResponderEvent, type PressableProps, type StyleProp, type View, type ViewStyle } from 'react-native'

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

export interface TapProps extends Omit<PressableProps, 'style' | 'children'> {
  style?: StyleProp<ViewStyle>
  children?: React.ReactNode
  /** Opacitat mentre es prem. 1 = no canvia. */
  activeOpacity?: number
}

/** Tot el que es toca a l'app: cedeix una mica en prémer i torna. */
export const Tap = forwardRef<View, TapProps>(function Tap(
  { style, activeOpacity = 0.85, onPressIn, onPressOut, disabled, children, ...props }, ref,
) {
  const premut = useRef<Animated.Value | null>(null)
  if (!premut.current) premut.current = new Animated.Value(0)
  const v = premut.current

  const anima = (toValue: number) =>
    Animated.spring(v, { toValue, useNativeDriver: true, speed: 40, bounciness: toValue ? 0 : 6 }).start()

  return (
    <AnimatedPressable
      ref={ref}
      accessibilityRole="button"
      {...props}
      {...(Platform.OS === 'web' ? aria(props.accessibilityState) : null)}
      disabled={disabled}
      onPressIn={(e: GestureResponderEvent) => { anima(1); onPressIn?.(e) }}
      onPressOut={(e: GestureResponderEvent) => { anima(0); onPressOut?.(e) }}
      style={[style, {
        opacity: Animated.multiply(
          opacitatPropia(style),
          v.interpolate({ inputRange: [0, 1], outputRange: [1, activeOpacity], extrapolate: 'clamp' }),
        ),
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.975] }) }],
      }] as any}
    >
      {children}
    </AnimatedPressable>
  )
})

// La web no entén `accessibilityState`
const aria = (e: PressableProps['accessibilityState']) =>
  e && { 'aria-checked': e.checked, 'aria-selected': e.selected, 'aria-expanded': e.expanded }

// L'estil pot portar la seua opacitat (p. ex. desactivat): s'ha de respectar.
function opacitatPropia(style: StyleProp<ViewStyle>): number {
  const o = StyleSheet.flatten(style)?.opacity
  return typeof o === 'number' ? o : 1
}
