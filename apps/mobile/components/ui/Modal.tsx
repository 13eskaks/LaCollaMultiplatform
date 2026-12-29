import { Modal as RNModal, type ModalProps } from 'react-native'
import { useTancaAmbEnrere } from '@/lib/enrere'

/** Modal que sempre es pot tancar amb el botó d'arrere. */
export function Modal({ onRequestClose, ...props }: Omit<ModalProps, 'onRequestClose'> & { onRequestClose: () => void }) {
  useTancaAmbEnrere(!!props.visible, onRequestClose)
  return <RNModal {...props} onRequestClose={onRequestClose} />
}
