import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Link } from '@tanstack/react-router'
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  FileSpreadsheet,
  FlaskConical,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react'
import { toast } from 'sonner'
import { getApiErrorMessage } from '@/lib/api-client'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  avanzarComicioDemo,
  iniciarComicioDemo,
  type DemoComicioJobResponse,
} from '@/features/eleccion/api/demo-comicio-api'
import type { CreateComicioInput } from '@/features/eleccion/data/schema'
import { esArchivoPadronSoportado } from '@/features/padron/lib/parse-archivo-padron'

const REGEX_DNI = /^\d{7,9}$/

type DniRow = {
  id: string
  value: string
}

type CrearComicioDemoDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialValues: Partial<CreateComicioInput>
}

const createDniRow = (value = ''): DniRow => ({
  id:
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random()}`,
  value,
})

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function normalizeDniValue(raw: string): string {
  return raw.trim().replace(/[\s.-]/g, '')
}

function isFutureIsoDate(value?: string): boolean {
  if (!value) return false
  const date = new Date(value)
  return !Number.isNaN(date.getTime()) && date.getTime() > Date.now()
}

export const CrearComicioDemoDialog = ({
  open,
  onOpenChange,
  initialValues,
}: CrearComicioDemoDialogProps) => {
  const fileInputId = useId()
  const [archivo, setArchivo] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [dniRows, setDniRows] = useState<DniRow[]>(() => [createDniRow()])
  const [submitting, setSubmitting] = useState(false)
  const [job, setJob] = useState<DemoComicioJobResponse | null>(null)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const isRunning =
    submitting || job?.status === 'PENDING' || job?.status === 'RUNNING'

  const dniValidation = useMemo(() => {
    const rowErrors: Record<string, string> = {}
    const seen = new Map<string, string>()
    const validDnis: string[] = []

    for (const row of dniRows) {
      const trimmed = row.value.trim()
      if (!trimmed) {
        continue
      }
      const cleaned = normalizeDniValue(trimmed)
      if (!REGEX_DNI.test(cleaned)) {
        rowErrors[row.id] = 'Debe tener entre 7 y 9 dígitos.'
        continue
      }
      if (seen.has(cleaned)) {
        rowErrors[row.id] = 'DNI duplicado.'
        continue
      }
      seen.set(cleaned, row.id)
      validDnis.push(cleaned)
    }

    return {
      rowErrors,
      hasErrors: Object.keys(rowErrors).length > 0,
      validDnis,
    }
  }, [dniRows])

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && isRunning) {
      return
    }
    if (!nextOpen) {
      setJob(null)
      setFileError(null)
    }
    onOpenChange(nextOpen)
  }

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selected = event.target.files?.[0] ?? null
    if (!selected) {
      setArchivo(null)
      setFileError(null)
      return
    }
    if (!esArchivoPadronSoportado(selected)) {
      setArchivo(null)
      setFileError('El padrón debe ser un archivo .csv, .xlsx o .xls.')
      return
    }
    setArchivo(selected)
    setFileError(null)
  }

  const handleAddDni = () => {
    setDniRows((prev) => [...prev, createDniRow()])
  }

  const handleDniChange = (id: string, value: string) => {
    setDniRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, value } : row))
    )
  }

  const handleRemoveDni = (id: string) => {
    setDniRows((prev) => {
      if (prev.length <= 1) {
        return [createDniRow()]
      }
      return prev.filter((row) => row.id !== id)
    })
  }

  const handleStartDemo = async () => {
    if (!archivo) {
      setFileError('Debe subir el archivo CSV/Excel del padrón electoral.')
      return
    }
    if (dniValidation.hasErrors) {
      return
    }

    const useFormDates =
      isFutureIsoDate(initialValues.fechaInicio) &&
      isFutureIsoDate(initialValues.fechaFin) &&
      new Date(initialValues.fechaFin!).getTime() >
        new Date(initialValues.fechaInicio!).getTime()

    setSubmitting(true)
    let current: DemoComicioJobResponse
    try {
      current = await iniciarComicioDemo({
        archivo,
        nombre: initialValues.nombre,
        descripcion: initialValues.descripcion,
        observacionLogin: initialValues.observacionLogin,
        fechaInicio: useFormDates ? initialValues.fechaInicio : undefined,
        fechaFin: useFormDates ? initialValues.fechaFin : undefined,
        tipoVotacion: initialValues.tipoVotacion,
        metodosAutenticacion: initialValues.metodosAutenticacion,
        dnisExcluidos: dniValidation.validDnis,
      })
      if (!mountedRef.current) return
      setJob(current)
    } catch (error) {
      if (mountedRef.current) {
        toast.error(getApiErrorMessage(error))
      }
      return
    } finally {
      if (mountedRef.current) {
        setSubmitting(false)
      }
    }

    while (
      mountedRef.current &&
      (current.status === 'PENDING' || current.status === 'RUNNING') &&
      current.stateToken
    ) {
      try {
        const next = await avanzarComicioDemo(current.stateToken)
        if (!mountedRef.current) return
        const merged: DemoComicioJobResponse = {
          ...next,
          logs: [...current.logs, ...next.logs],
        }
        current = merged
        setJob(merged)
      } catch (stepError) {
        if (!mountedRef.current) return
        const message = getApiErrorMessage(stepError)
        toast.error(message)
        setJob({
          ...current,
          status: 'FAILED',
          stepLabel: 'La creación del comicio de prueba falló.',
          error: message,
          stateToken: null,
          logs: [...current.logs, `ERROR: ${message}`],
        })
        return
      }
    }

    if (
      mountedRef.current &&
      (current.status === 'PENDING' || current.status === 'RUNNING')
    ) {
      const message =
        'El servidor no devolvió un token de continuación para avanzar la creación del comicio.'
      toast.error(message)
      setJob({
        ...current,
        status: 'FAILED',
        stepLabel: 'La creación del comicio de prueba falló.',
        error: message,
        stateToken: null,
        logs: [...current.logs, `ERROR: ${message}`],
      })
    }
  }

  const handleRetry = () => {
    setJob(null)
  }

  const progressPercent = job
    ? Math.min(100, Math.round((job.stepIndex / job.totalSteps) * 100))
    : 0

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className='max-h-[90vh] overflow-y-auto sm:max-w-2xl'
        showCloseButton={!isRunning}
        onInteractOutside={(event) => {
          if (isRunning) event.preventDefault()
        }}
        onEscapeKeyDown={(event) => {
          if (isRunning) event.preventDefault()
        }}
      >
        <DialogHeader>
          <DialogTitle className='flex items-center gap-2'>
            <FlaskConical className='size-5 text-primary' />
            Crear comicio de prueba con votación incluida
          </DialogTitle>
          <DialogDescription>
            Ejecuta el flujo completo de demostración: crea el comicio, cargos,
            listas, candidatos con imágenes, importa el padrón, oficializa,
            publica el Merkle Root, abre la votación y emite votos firmados
            on-chain.
          </DialogDescription>
        </DialogHeader>

        {!job && (
          <div className='space-y-6'>
            <div className='rounded-md border bg-muted/40 p-3 text-sm'>
              <p className='font-medium'>Configuración a utilizar</p>
              <ul className='mt-1.5 space-y-1 text-muted-foreground'>
                <li>
                  <span className='font-medium text-foreground'>Nombre:</span>{' '}
                  {initialValues.nombre?.trim() ||
                    'Elección Demo Centro de Estudiantes 2026 (default)'}
                </li>
                <li>
                  <span className='font-medium text-foreground'>
                    Modalidad:
                  </span>{' '}
                  {initialValues.tipoVotacion ?? 'POR_LISTA'}
                </li>
                <li>
                  <span className='font-medium text-foreground'>Acceso:</span>{' '}
                  {initialValues.metodosAutenticacion &&
                  initialValues.metodosAutenticacion.length > 0
                    ? initialValues.metodosAutenticacion.join(', ')
                    : 'SSO_INSTITUCIONAL (default)'}
                </li>
                <li>
                  <span className='font-medium text-foreground'>Ventana:</span>{' '}
                  {isFutureIsoDate(initialValues.fechaInicio) &&
                  isFutureIsoDate(initialValues.fechaFin)
                    ? 'Fechas configuradas en el formulario'
                    : 'Apertura +1h y cierre +2d (default)'}
                </li>
              </ul>
            </div>

            <div className='space-y-2'>
              <Label htmlFor={fileInputId}>
                Archivo del padrón electoral (CSV / Excel con columna dni)
              </Label>
              <Input
                id={fileInputId}
                type='file'
                accept='.csv,.xlsx,.xls,text/csv'
                onChange={handleFileChange}
                className='cursor-pointer'
              />
              <p className='text-xs text-muted-foreground'>
                El servidor no tiene acceso al archivo local del padrón; subilo
                aquí para importarlo por DNI y generar el árbol de Merkle.
              </p>
              {archivo && (
                <div className='flex items-center gap-2 rounded-md border bg-muted/30 px-3 py-2 text-sm'>
                  <FileSpreadsheet className='size-4 text-primary' />
                  <span className='truncate font-medium'>{archivo.name}</span>
                  <span className='text-xs text-muted-foreground'>
                    ({formatBytes(archivo.size)})
                  </span>
                </div>
              )}
              {fileError && (
                <p className='text-sm text-destructive'>{fileError}</p>
              )}
            </div>

            <div className='space-y-3'>
              <div className='flex items-center justify-between gap-2'>
                <div>
                  <Label>Excepciones de DNI</Label>
                  <p className='text-xs text-muted-foreground'>
                    Los DNIs ingresados quedarán excluidos de la votación
                    automática para poder probar el voto manual en la BUD.
                  </p>
                </div>
                <Button
                  type='button'
                  variant='outline'
                  size='sm'
                  onClick={handleAddDni}
                >
                  <Plus />
                  Agregar DNI
                </Button>
              </div>

              <div className='space-y-2'>
                {dniRows.map((row, index) => {
                  const error = dniValidation.rowErrors[row.id]
                  return (
                    <div key={row.id} className='space-y-1'>
                      <div className='flex items-center gap-2'>
                        <Input
                          type='text'
                          inputMode='numeric'
                          placeholder='Ej: 30111222'
                          aria-label={`DNI excluido ${index + 1}`}
                          value={row.value}
                          onChange={(event) =>
                            handleDniChange(row.id, event.target.value)
                          }
                        />
                        <Button
                          type='button'
                          variant='ghost'
                          size='icon'
                          aria-label={`Quitar DNI ${index + 1}`}
                          onClick={() => handleRemoveDni(row.id)}
                        >
                          <Trash2 className='size-4' />
                        </Button>
                      </div>
                      {error && (
                        <p className='text-xs text-destructive'>{error}</p>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            <DialogFooter>
              <Button
                type='button'
                variant='outline'
                onClick={() => handleOpenChange(false)}
                disabled={submitting}
              >
                Cancelar
              </Button>
              <Button
                type='button'
                onClick={handleStartDemo}
                disabled={submitting || !archivo || dniValidation.hasErrors}
              >
                {submitting ? <Loader2 className='animate-spin' /> : <Upload />}
                {submitting ? 'Iniciando…' : 'Iniciar comicio de prueba'}
              </Button>
            </DialogFooter>
          </div>
        )}

        {job && (job.status === 'PENDING' || job.status === 'RUNNING') && (
          <div className='space-y-4'>
            <div className='space-y-2'>
              <div className='flex items-center justify-between text-sm'>
                <span className='flex items-center gap-2 font-medium'>
                  <Loader2 className='size-4 animate-spin text-primary' />
                  {job.stepLabel}
                </span>
                <span className='text-muted-foreground tabular-nums'>
                  Paso {job.stepIndex} de {job.totalSteps} ({progressPercent}%)
                </span>
              </div>
              <div className='h-2 w-full overflow-hidden rounded-full bg-muted'>
                <div
                  className='h-full bg-primary transition-all duration-300'
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>

            <div className='max-h-64 overflow-y-auto rounded-md border bg-muted/30 p-3 font-mono text-xs'>
              {job.logs.length === 0 ? (
                <p className='text-muted-foreground'>
                  Esperando progreso del servidor…
                </p>
              ) : (
                <ul className='space-y-1'>
                  {job.logs.map((entry, idx) => (
                    <li key={idx}>{entry}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {job?.status === 'COMPLETED' && job.result && (
          <div className='space-y-4'>
            <Alert>
              <CheckCircle2 className='size-4 text-emerald-600' />
              <AlertTitle>Comicio de prueba creado y verificado</AlertTitle>
              <AlertDescription>
                {job.result.nombre} (ID #{job.result.idEleccion}) quedó abierto
                con {job.result.votosEmitidos} votos confirmados on-chain.
              </AlertDescription>
            </Alert>

            <div className='grid grid-cols-2 gap-3 text-sm sm:grid-cols-4'>
              <div className='rounded-md border p-2.5'>
                <p className='text-xs text-muted-foreground'>Padrón total</p>
                <p className='text-lg font-semibold tabular-nums'>
                  {job.result.totalPadron}
                </p>
              </div>
              <div className='rounded-md border p-2.5'>
                <p className='text-xs text-muted-foreground'>Votos emitidos</p>
                <p className='text-lg font-semibold tabular-nums'>
                  {job.result.votosEmitidos}
                </p>
              </div>
              <div className='rounded-md border p-2.5'>
                <p className='text-xs text-muted-foreground'>Libres (BUD)</p>
                <p className='text-lg font-semibold tabular-nums'>
                  {job.result.votantesLibres}
                </p>
              </div>
              <div className='rounded-md border p-2.5'>
                <p className='text-xs text-muted-foreground'>
                  Excepciones en padrón
                </p>
                <p className='text-lg font-semibold tabular-nums'>
                  {job.result.excepcionesEnPadron}/
                  {job.result.excepcionesSolicitadas}
                </p>
              </div>
            </div>

            <div className='space-y-2 rounded-md border p-3 text-sm'>
              <p className='font-medium'>Resultados iniciales on-chain</p>
              <div className='space-y-1.5'>
                {job.result.resultadosPorLista.map((lista) => (
                  <div
                    key={lista.idLista}
                    className='flex items-center justify-between'
                  >
                    <span className='flex items-center gap-2'>
                      <span
                        className='inline-block size-2.5 rounded-full'
                        style={{ backgroundColor: lista.color }}
                      />
                      <Badge variant='outline'>{lista.sigla}</Badge>
                      <span>{lista.nombre}</span>
                    </span>
                    <span className='font-medium tabular-nums'>
                      {lista.votos} votos
                    </span>
                  </div>
                ))}
                <div className='flex items-center justify-between text-muted-foreground'>
                  <span>Voto en Blanco</span>
                  <span className='tabular-nums'>
                    {job.result.votosBlanco} votos
                  </span>
                </div>
                <div className='flex items-center justify-between text-muted-foreground'>
                  <span>Voto Nulo</span>
                  <span className='tabular-nums'>
                    {job.result.votosNulo} votos
                  </span>
                </div>
              </div>
            </div>

            <DialogFooter className='flex-wrap gap-2'>
              <Button
                type='button'
                variant='outline'
                onClick={() => handleOpenChange(false)}
              >
                Cerrar
              </Button>
              <Button variant='outline' asChild>
                <Link
                  to='/comicios/$idEleccion/oferta'
                  params={{ idEleccion: String(job.result.idEleccion) }}
                >
                  Ver oferta electoral
                </Link>
              </Button>
              <Button variant='outline' asChild>
                <a
                  href={`/comicios/${job.result.idEleccion}/votar`}
                  target='_blank'
                  rel='noreferrer'
                >
                  <ExternalLink />
                  Abrir BUD
                </a>
              </Button>
              <Button asChild>
                <Link
                  to='/comicios/$idEleccion/dashboard'
                  params={{ idEleccion: String(job.result.idEleccion) }}
                >
                  Ver Dashboard
                </Link>
              </Button>
            </DialogFooter>
          </div>
        )}

        {job?.status === 'FAILED' && (
          <div className='space-y-4'>
            <Alert variant='destructive'>
              <AlertCircle className='size-4' />
              <AlertTitle>No se pudo completar el comicio de prueba</AlertTitle>
              <AlertDescription>
                {job.error || 'Error inesperado durante la ejecución.'}
              </AlertDescription>
            </Alert>

            {job.logs.length > 0 && (
              <div className='max-h-48 overflow-y-auto rounded-md border bg-muted/30 p-3 font-mono text-xs'>
                <ul className='space-y-1'>
                  {job.logs.map((entry, idx) => (
                    <li key={idx}>{entry}</li>
                  ))}
                </ul>
              </div>
            )}

            <DialogFooter>
              <Button
                type='button'
                variant='outline'
                onClick={() => handleOpenChange(false)}
              >
                Cerrar
              </Button>
              <Button type='button' onClick={handleRetry}>
                <RotateCcw />
                Intentar nuevamente
              </Button>
            </DialogFooter>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
