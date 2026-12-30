import { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from 'react'
import { Platform, type TextInputProps } from 'react-native'
import { TextInput } from './Text'

/** Camp de text que comença en una línia i creix amb el que s'escriu, també al navegador. */
export const AreaText = forwardRef<TextInput, TextInputProps & { altMax?: number }>(function AreaText({ altMax, style, ...props }, ref) {
  const camp = useRef<any>(null)
  useImperativeHandle(ref, () => camp.current)
  useLayoutEffect(() => {
    const el = camp.current
    if (Platform.OS !== 'web' || !el) return
    const mesura = () => {
      el.style.height = 'auto'
      el.style.height = `${altMax ? Math.min(altMax, el.scrollHeight) : el.scrollHeight}px`
      el.style.overflowY = altMax && el.scrollHeight > altMax ? 'auto' : 'hidden'
    }
    mesura()
    let ample = el.clientWidth
    const o = new ResizeObserver(() => { if (el.clientWidth !== ample) { ample = el.clientWidth; mesura() } })
    o.observe(el)
    return () => o.disconnect()
  }, [props.value, altMax])
  return <TextInput ref={camp} multiline {...(Platform.OS === 'web' ? { rows: 1 } : null)} {...props} style={[style, altMax ? { maxHeight: altMax } : null]} />
})
