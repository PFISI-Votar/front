import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '@/lib/api-client'
import {
  iniciarComicioDemo,
  obtenerEstadoComicioDemo,
} from '@/features/eleccion/api/demo-comicio-api'

describe('demo-comicio-api', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('envía FormData con Content-Type undefined y DNIs excluidos serializados', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: {
        jobId: 'job-1',
        status: 'PENDING',
        stepIndex: 0,
        totalSteps: 11,
        stepLabel: 'En cola',
        idEleccion: null,
        logs: [],
        result: null,
        error: null,
        createdAt: '2026-12-07T00:00:00.000Z',
        updatedAt: '2026-12-07T00:00:00.000Z',
      },
    })

    const file = new File(['dni\n30111222\n'], 'padron.csv', {
      type: 'text/csv',
    })

    const res = await iniciarComicioDemo({
      archivo: file,
      nombre: 'Elección Test',
      tipoVotacion: 'POR_LISTA',
      metodosAutenticacion: ['SSO_INSTITUCIONAL'],
      dnisExcluidos: ['30111222', '30222333'],
    })

    expect(res.jobId).toBe('job-1')
    expect(postSpy).toHaveBeenCalledOnce()
    const [url, body, config] = postSpy.mock.calls[0]
    expect(url).toBe('/elecciones/demo')
    expect(body).toBeInstanceOf(FormData)
    const formData = body as FormData
    expect(formData.get('file')).toBe(file)
    expect(formData.get('nombre')).toBe('Elección Test')
    expect(formData.get('dnisExcluidos')).toBe(
      JSON.stringify(['30111222', '30222333'])
    )
    expect(config).toEqual({ headers: { 'Content-Type': undefined } })
  })

  it('consulta el estado del job por GET', async () => {
    const getSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: { jobId: 'job-2', status: 'RUNNING' },
    })

    const res = await obtenerEstadoComicioDemo('job-2')
    expect(res.status).toBe('RUNNING')
    expect(getSpy).toHaveBeenCalledWith('/elecciones/demo/job-2')
  })
})
