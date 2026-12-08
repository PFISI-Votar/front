import { apiClient } from '@/lib/api-client'
import type { MetodoAutenticacion } from '@/features/eleccion/configuracion-comicio/data/constants'
import type { TipoVotacion } from '@/features/eleccion/lista/data/schema'

export type DemoComicioJobStatus =
  'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED'

export type DemoComicioResultadoLista = {
  idLista: number
  sigla: string
  nombre: string
  color: string
  votos: number
}

export type DemoComicioResult = {
  idEleccion: number
  nombre: string
  tipoVotacion: string
  metodosAutenticacion: string[]
  fechaInicio: string
  fechaFin: string
  totalPadron: number
  votosEmitidos: number
  votantesLibres: number
  excepcionesSolicitadas: number
  excepcionesEnPadron: number
  merkleRoot: string
  ballotAddress: string
  voteRegistryAddress: string
  auditViewAddress: string | null
  resultadosPorLista: DemoComicioResultadoLista[]
  votosBlanco: number
  votosNulo: number
  txHashesEjemplo: string[]
}

export type DemoComicioJobResponse = {
  jobId: string
  status: DemoComicioJobStatus
  stepIndex: number
  totalSteps: number
  stepLabel: string
  idEleccion: number | null
  logs: string[]
  result: DemoComicioResult | null
  error: string | null
  stateToken?: string | null
  createdAt: string
  updatedAt: string
}

export type IniciarComicioDemoParams = {
  archivo: File
  nombre?: string
  descripcion?: string
  observacionLogin?: string
  fechaInicio?: string
  fechaFin?: string
  tipoVotacion?: TipoVotacion
  metodosAutenticacion?: MetodoAutenticacion[]
  dnisExcluidos?: string[]
  cantidadVotos?: number
}

export const iniciarComicioDemo = async (
  params: IniciarComicioDemoParams
): Promise<DemoComicioJobResponse> => {
  const formData = new FormData()
  formData.append('file', params.archivo)

  if (params.nombre?.trim()) {
    formData.append('nombre', params.nombre.trim())
  }
  if (params.descripcion !== undefined && params.descripcion.trim() !== '') {
    formData.append('descripcion', params.descripcion.trim())
  }
  if (
    params.observacionLogin !== undefined &&
    params.observacionLogin.trim() !== ''
  ) {
    formData.append('observacionLogin', params.observacionLogin.trim())
  }
  if (params.fechaInicio?.trim()) {
    formData.append('fechaInicio', params.fechaInicio.trim())
  }
  if (params.fechaFin?.trim()) {
    formData.append('fechaFin', params.fechaFin.trim())
  }
  if (params.tipoVotacion) {
    formData.append('tipoVotacion', params.tipoVotacion)
  }
  if (params.metodosAutenticacion && params.metodosAutenticacion.length > 0) {
    formData.append(
      'metodosAutenticacion',
      JSON.stringify(params.metodosAutenticacion)
    )
  }
  if (params.dnisExcluidos && params.dnisExcluidos.length > 0) {
    formData.append('dnisExcluidos', JSON.stringify(params.dnisExcluidos))
  }
  if (params.cantidadVotos !== undefined) {
    formData.append('cantidadVotos', String(params.cantidadVotos))
  }

  // Anular Content-Type application/json global para que Axios arme el boundary multipart.
  const { data } = await apiClient.post<DemoComicioJobResponse>(
    '/elecciones/demo',
    formData,
    { headers: { 'Content-Type': undefined } }
  )
  return data
}

export const avanzarComicioDemo = async (
  stateToken: string
): Promise<DemoComicioJobResponse> => {
  const { data } = await apiClient.post<DemoComicioJobResponse>(
    '/elecciones/demo/avanzar',
    { stateToken }
  )
  return data
}
