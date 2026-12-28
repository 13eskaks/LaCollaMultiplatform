import { Image as ExpoImage, type ImageProps as ExpoImageProps } from 'expo-image'

interface ImageProps extends Omit<ExpoImageProps, 'contentFit' | 'source'> {
  source: { uri?: string | null }
  resizeMode?: 'cover' | 'contain'
}

/** Imatge amb memòria cau en disc: no es torna a descarregar en cada pantalla. */
export function Image({ source, resizeMode = 'cover', ...props }: ImageProps) {
  return (
    <ExpoImage
      source={source.uri ?? undefined}
      recyclingKey={source.uri ?? undefined}
      contentFit={resizeMode}
      cachePolicy="memory-disk"
      transition={160}
      {...props}
    />
  )
}
