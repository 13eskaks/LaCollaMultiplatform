import { Alert } from 'react-native'

/** Pregunta abans d'una acció que no es pot desfer. */
export function confirma(titol: string, missatge: string, si: string, no: string): Promise<boolean> {
  return new Promise(resol => Alert.alert(titol, missatge, [
    { text: no, style: 'cancel', onPress: () => resol(false) },
    { text: si, style: 'destructive', onPress: () => resol(true) },
  ], { cancelable: true, onDismiss: () => resol(false) }))
}
