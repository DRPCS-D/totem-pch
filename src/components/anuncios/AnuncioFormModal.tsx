import { AlertTriangle, ArrowLeft, ArrowRight, CheckCircle2, Loader2, Trash2, Upload, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { ColorField } from '@/components/ui/color-field'
import { ErrorBox } from '@/components/ui/estado'
import { Field, Input, Select } from '@/components/ui/field'
import { Modal } from '@/components/ui/modal'
import type { DatosAnuncio } from '@/hooks/useAnuncios'
import { imagenesDe, subirImagen, unirImagenes } from '@/lib/imagen'
import { driveIdDe, infoVideo, mb, type InfoVideo } from '@/lib/video'
import { TIPO_ANUNCIO_LABEL, type Anuncio, type TipoAnuncio } from '@/lib/tipos'

const VACIO: DatosAnuncio = {
  nombre: '', tipo: 'texto', titulo: '', subtitulo: '', precio: '', color: '#1d4ed8', src: '',
  duracion: 8, activo: true, desde: '', hasta: '',
}

export function AnuncioFormModal({
  abierto, anuncio, onCerrar, onGuardado, onBorrar, crear, editar,
}: {
  abierto: boolean
  anuncio: Anuncio | null
  onCerrar: () => void
  onGuardado: () => void
  onBorrar: () => void
  crear: (d: DatosAnuncio) => Promise<{ error: string | null }>
  editar: (id: string, d: DatosAnuncio) => Promise<{ error: string | null }>
}) {
  const [d, setD] = useState<DatosAnuncio>(VACIO)
  const [error, setError] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [subiendo, setSubiendo] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  // Comprobación del video de Drive: peso y acceso, para avisar antes de guardar.
  type EstadoVideo = { t: 'nada' } | { t: 'cargando' } | { t: 'ok'; i: InfoVideo } | { t: 'grande'; i: InfoVideo } | { t: 'otro'; i: InfoVideo } | { t: 'error'; msg: string }
  const [video, setVideo] = useState<EstadoVideo>({ t: 'nada' })

  useEffect(() => {
    if (!abierto) return
    setD(anuncio ? { ...anuncio, nombre: anuncio.nombre ?? '' } : VACIO)
    setError(null)
  }, [abierto, anuncio])

  useEffect(() => {
    if (!abierto || d.tipo !== 'video' || !driveIdDe(d.src)) { setVideo({ t: 'nada' }); return }
    let vigente = true
    setVideo({ t: 'cargando' })
    const espera = setTimeout(async () => {
      const { data, error: err } = await infoVideo(d.src)
      if (!vigente) return
      if (err || !data) {
        setVideo({ t: 'error', msg: err?.includes('Acción desconocida') ? 'No se pudo comprobar el peso: tu Apps Script está desactualizado (pega el Code.gs nuevo y publica una nueva versión).' : (err ?? 'No se pudo comprobar el video.') })
      } else if (data.bytes > data.limite) setVideo({ t: 'grande', i: data })
      else if (data.mime && !data.mime.startsWith('video/')) setVideo({ t: 'otro', i: data })
      else setVideo({ t: 'ok', i: data })
    }, 600)
    return () => { vigente = false; clearTimeout(espera) }
  }, [abierto, d.tipo, d.src])

  const set = <K extends keyof DatosAnuncio>(k: K, v: DatosAnuncio[K]) => setD((x) => ({ ...x, [k]: v }))

  const imagenes = imagenesDe(d.src)
  const setImagenes = (urls: string[]) => set('src', unirImagenes(urls))

  async function onArchivos(files: FileList | null) {
    if (!files?.length) return
    setSubiendo(true)
    setError(null)
    const nuevas: string[] = []
    try {
      for (const f of Array.from(files)) nuevas.push(await subirImagen(f))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo subir la imagen.')
    }
    // Lo ya subido se conserva aunque falle una de las siguientes.
    if (nuevas.length) setD((x) => ({ ...x, src: unirImagenes([...imagenesDe(x.src), ...nuevas]) }))
    setSubiendo(false)
    if (fileRef.current) fileRef.current.value = ''
  }

  function mover(i: number, dir: number) {
    const u = [...imagenes]
    ;[u[i], u[i + dir]] = [u[i + dir], u[i]]
    setImagenes(u)
  }

  async function onGuardar() {
    if (!d.nombre.trim()) return setError('Ponle un nombre al anuncio para identificarlo en la lista.')
    setGuardando(true)
    setError(null)
    const { id: _id, orden: _orden, ...datos } = { id: '', orden: 0, ...d }
    const { error: err } = anuncio ? await editar(anuncio.id, datos) : await crear(datos)
    setGuardando(false)
    if (err) return setError(err)
    toast.success(anuncio ? 'Anuncio actualizado.' : 'Anuncio creado.')
    if (video.t === 'grande') toast.warning(`El video pesa ${mb(video.i.bytes)} y el límite es ${mb(video.i.limite)}: en el totem no arrancará solo. Conviértelo a MP4 más liviano.`, { duration: 12000 })
    onGuardado()
  }

  const ocupado = guardando || subiendo

  return (
    <Modal
      abierto={abierto}
      titulo={anuncio ? 'Editar anuncio' : 'Nuevo anuncio'}
      onCerrar={onCerrar}
      ancho="max-w-xl"
      footer={
        <>
          {anuncio && (
            <Button variant="outline" onClick={onBorrar} disabled={ocupado}>
              <Trash2 className="text-destructive" /> Borrar
            </Button>
          )}
          <Button variant="outline" onClick={onCerrar} disabled={ocupado}>Cancelar</Button>
          <Button onClick={onGuardar} disabled={ocupado}>{guardando ? 'Guardando…' : anuncio ? 'Guardar' : 'Crear'}</Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Nombre del anuncio *" hint="Solo para identificarlo en este panel; no se muestra en el totem. Ej.: «Promo zapatillas noviembre».">
          <Input value={d.nombre} onChange={(e) => set('nombre', e.target.value)} maxLength={80} autoFocus />
        </Field>
        <Field label="Tipo">
          <Select value={d.tipo} onChange={(e) => set('tipo', e.target.value as TipoAnuncio)} disabled={!!anuncio}>
            {(Object.keys(TIPO_ANUNCIO_LABEL) as TipoAnuncio[]).map((t) => (
              <option key={t} value={t}>{TIPO_ANUNCIO_LABEL[t]}</option>
            ))}
          </Select>
        </Field>

        {d.tipo === 'texto' && (
          <>
            <Field label="Título *"><Input value={d.titulo} onChange={(e) => set('titulo', e.target.value)} maxLength={120} /></Field>
            <Field label="Subtítulo"><Input value={d.subtitulo} onChange={(e) => set('subtitulo', e.target.value)} maxLength={200} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Precio / etiqueta" hint="Ej.: 45.000 Gs."><Input value={d.precio} onChange={(e) => set('precio', e.target.value)} maxLength={40} /></Field>
              <Field label="Color de fondo">
                <ColorField value={d.color} onChange={(v) => set('color', v)} />
              </Field>
            </div>
          </>
        )}

        {d.tipo === 'imagen' && (
          <>
            <Field label={`Imágenes * (${imagenes.length})`} hint="Se muestran en este orden, cada una durante los «segundos por imagen»; al terminar pasa al siguiente anuncio. Ideal vertical 1080×1920; se guardan en Google Drive.">
              <div className="flex flex-wrap gap-3">
                {imagenes.map((u, i) => (
                  <div key={u} className="w-20">
                    <div className="relative">
                      <img src={u} alt="" className="h-36 w-20 rounded-md border border-border object-cover" />
                      <span className="absolute left-1 top-1 rounded bg-black/70 px-1.5 text-[10px] text-white">{i + 1}</span>
                      <button
                        type="button"
                        aria-label="Quitar imagen"
                        onClick={() => setImagenes(imagenes.filter((_, j) => j !== i))}
                        className="absolute right-1 top-1 rounded-full bg-black/70 p-0.5 text-white hover:bg-destructive"
                      >
                        <X className="size-3" />
                      </button>
                    </div>
                    <div className="mt-1 flex justify-between">
                      <Button variant="ghost" size="icon" className="size-7" disabled={i === 0} onClick={() => mover(i, -1)} aria-label="Mover antes"><ArrowLeft /></Button>
                      <Button variant="ghost" size="icon" className="size-7" disabled={i === imagenes.length - 1} onClick={() => mover(i, 1)} aria-label="Mover después"><ArrowRight /></Button>
                    </div>
                  </div>
                ))}
                <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={(e) => onArchivos(e.target.files)} />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={subiendo}
                  className="flex h-36 w-20 flex-col items-center justify-center gap-1 rounded-md border border-dashed border-input text-xs text-muted-foreground hover:bg-accent disabled:opacity-60"
                >
                  {subiendo ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
                  {subiendo ? 'Subiendo…' : 'Agregar'}
                </button>
              </div>
            </Field>
            <Field label="Leyenda (opcional)"><Input value={d.titulo} onChange={(e) => set('titulo', e.target.value)} maxLength={120} /></Field>
          </>
        )}

        {d.tipo === 'video' && (
          <Field label="Video: enlace de Google Drive o URL de un .mp4 *" hint="Con Drive: copia el enlace del archivo (debe ser accesible por la cuenta que publicó el Apps Script). Máximo 20 MB: si pesa más no arranca solo (conviértelo a MP4 H.264, unos 4–5 Mbps para 1080×1920). El totem lo guarda para verlo también sin internet.">
            <Input value={d.src} onChange={(e) => set('src', e.target.value)} placeholder="https://drive.google.com/file/d/…/view" />
            {video.t !== 'nada' && (
              <p
                role={video.t === 'ok' || video.t === 'cargando' ? 'status' : 'alert'}
                className={`mt-2 flex items-start gap-2 rounded-md border px-3 py-2 text-xs ${
                  video.t === 'ok' ? 'border-border text-muted-foreground' : video.t === 'cargando' ? 'border-border text-muted-foreground' : 'border-warning/40 bg-warning/10 text-foreground'
                }`}
              >
                {video.t === 'cargando' && <><Loader2 className="mt-0.5 size-3.5 shrink-0 animate-spin" /> Comprobando el video en Drive…</>}
                {video.t === 'ok' && <><CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success" /> {video.i.nombre} · {mb(video.i.bytes)}: dentro del límite de {mb(video.i.limite)}.</>}
                {video.t === 'grande' && <><AlertTriangle className="mt-0.5 size-3.5 shrink-0" /> <span><strong>{video.i.nombre} pesa {mb(video.i.bytes)}</strong> y el límite es {mb(video.i.limite)}. En el totem no arrancará solo (mostrará el reproductor de Drive, que pide tocar play). Conviértelo a MP4 H.264 de unos 4–5 Mbps.</span></>}
                {video.t === 'otro' && <><AlertTriangle className="mt-0.5 size-3.5 shrink-0" /> <span>Ese archivo no parece un video ({video.i.mime}).</span></>}
                {video.t === 'error' && <><AlertTriangle className="mt-0.5 size-3.5 shrink-0" /> <span>{video.msg}</span></>}
              </p>
            )}
          </Field>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <Field label={d.tipo === 'imagen' ? 'Segundos por imagen' : 'Segundos en pantalla'} hint={d.tipo === 'video' ? '0 = hasta que termine' : undefined}>
            <Input type="number" min={0} value={d.duracion} onChange={(e) => set('duracion', Number(e.target.value))} />
          </Field>
          <Field label="Desde"><Input type="date" value={d.desde} onChange={(e) => set('desde', e.target.value)} /></Field>
          <Field label="Hasta"><Input type="date" value={d.hasta} onChange={(e) => set('hasta', e.target.value)} /></Field>
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-sm text-foreground">
          <input type="checkbox" className="size-4 accent-primary" checked={d.activo} onChange={(e) => set('activo', e.target.checked)} />
          Activo (se muestra en el totem)
        </label>
        {error && <ErrorBox mensaje={error} />}
      </div>
    </Modal>
  )
}
