import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '@/lib/api-client'
import {
  avanzarComicioDemo,
  iniciarComicioDemo,
} from '@/features/eleccion/api/demo-comicio-api'

describe('demo-comicio-api', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
  })

  it('envía FormData con Content-Type undefined y DNIs excluidos serializados', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: {
        jobId: 'job-1',
        status: 'RUNNING',
        stepIndex: 3,
        totalSteps: 11,
        stepLabel: 'Cargando listas…',
        idEleccion: 10,
        logs: [],
        result: null,
        error: null,
        stateToken: 'tok-1',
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
    expect(res.stateToken).toBe('tok-1')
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

  it('avanza la ejecución del job por POST con stateToken', async () => {
    const postSpy = vi.spyOn(apiClient, 'post').mockResolvedValue({
      data: { jobId: 'job-2', status: 'RUNNING', stateToken: 'token-3' },
    })

    const res = await avanzarComicioDemo('token-2')
    expect(res.status).toBe('RUNNING')
    expect(res.stateToken).toBe('token-3')
    expect(postSpy).toHaveBeenCalledWith('/elecciones/demo/avanzar', {
      stateToken: 'token-2',
    })
  })
})
