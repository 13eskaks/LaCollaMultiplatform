// Al mòbil, retallar ho fa el sistema (`allowsEditing`). Vegeu Retall.web.tsx.
export interface PeticioRetall { uri: string; /** Sense aspecte, qui retalla tria la forma */
  aspecte?: [number, number]; rodona?: boolean }
export const retalla = async (p: PeticioRetall): Promise<{ uri: string; mime?: string; prop?: number } | null> => ({ uri: p.uri })
export const Retall = () => null
