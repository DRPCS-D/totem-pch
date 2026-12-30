import { ejecutarConDatos } from './ejecutar'

export interface InfoVideo { bytes: number; nombre: string; mime: string; limite: number }

/** Id del archivo en un enlace de Drive (o null si no lo es). */
export function driveIdDe(url: string): string | null {
  const m = /(?:drive|docs)\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:[^#]*&)?id=)([\w-]{10,})/.exec(url)
  return m ? m[1] : null
}

export const mb = (bytes: number) => `${(bytes / 1048576).toFixed(1).replace('.', ',')} MB`

/** Pregunta al Apps Script cuánto pesa el video de Drive y si puede leerlo. */
export function infoVideo(url: string) {
  return ejecutarConDatos<InfoVideo>('infoVideo', { url }, 'No se pudo comprobar el video.')
}
