import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { page, userEvent } from 'vitest/browser'
import {
  avanzarComicioDemo,
  iniciarComicioDemo,
  type DemoComicioJobResponse,
} from '@/features/eleccion/api/demo-comicio-api'
import { CrearComicioDemoDialog } from './crear-comicio-demo-dialog'

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    children,
    to,
    params,
    ...props
  }: React.PropsWithChildren<
    Record<string, unknown> & {
      to?: string
      params?: { idEleccion?: string }
    }
  >) => (
    <a
      href={
        typeof to === 'string' && params?.idEleccion
          ? String(to).replace('$idEleccion', params.idEleccion)
          : '#'
      }
      {...props}
    >
      {children}
    </a>
  ),
}))

vi.mock('@/features/eleccion/api/demo-comicio-api', () => ({
  iniciarComicioDemo: vi.fn(),
  avanzarComicioDemo: vi.fn(),
}))

const mockIniciar = vi.mocked(iniciarComicioDemo)
const mockAvanzar = vi.mocked(avanzarComicioDemo)

const completedJob: DemoComicioJobResponse = {
  jobId: '11111111-1111-1111-1111-111111111111',
  status: 'COMPLETED',
  stepIndex: 11,
  totalSteps: 11,
  stepLabel: 'Comicio de prueba creado y verificado.',
  idEleccion: 42,
  logs: ['✓ Cómputo verificado'],
  result: {
    idEleccion: 42,
    nombre: 'Elección Demo Centro de Estudiantes 2026',
    tipoVotacion: 'POR_LISTA',
    metodosAutenticacion: ['SSO_INSTITUCIONAL'],
    fechaInicio: '2026-12-10T12:00:00.000Z',
    fechaFin: '2026-12-12T12:00:00.000Z',
    totalPadron: 20,
    votosEmitidos: 10,
    votantesLibres: 10,
    excepcionesSolicitadas: 2,
    excepcionesEnPadron: 2,
    merkleRoot: '0xabc',
    ballotAddress: '0x111',
    voteRegistryAddress: '0x222',
    auditViewAddress: '0x333',
    resultadosPorLista: [
      {
        idLista: 1,
        sigla: 'FIE',
        nombre: 'Franja Innovación Estudiantil',
        color: '#2563eb',
        votos: 9,
      },
    ],
    votosBlanco: 1,
    votosNulo: 0,
    txHashesEjemplo: ['0xtx1'],
  },
  error: null,
  stateToken: null,
  createdAt: '2026-12-07T12:00:00.000Z',
  updatedAt: '2026-12-07T12:01:00.000Z',
}

describe('CrearComicioDemoDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('requiere subir padrón CSV, valida DNIs y avanza secuencialmente con stateToken', async () => {
    await render(
      <CrearComicioDemoDialog
        open={true}
        onOpenChange={vi.fn()}
        initialValues={{ nombre: 'Demo UTN' }}
      />
    )

    const startBtn = page.getByRole('button', {
      name: /Iniciar comicio de prueba/i,
    })
    await expect.element(startBtn).toBeDisabled()

    const fileInput = page.getByLabelText(/Archivo del padrón electoral/i)
    const csv = new File(
      ['dni,email\n30111222,ana@utn.edu.ar\n30222333,bruno@utn.edu.ar\n'],
      'padron.csv',
      { type: 'text/csv' }
    )
    await userEvent.upload(fileInput, csv)

    await expect.element(startBtn).toBeEnabled()

    const dni1 = page.getByLabelText('DNI excluido 1')
    await userEvent.fill(dni1, 'abc')
    await expect
      .element(page.getByText('Debe tener entre 7 y 9 dígitos.'))
      .toBeInTheDocument()
    await expect.element(startBtn).toBeDisabled()

    await userEvent.fill(dni1, '30.111.222')
    await expect.element(startBtn).toBeEnabled()

    await userEvent.click(page.getByRole('button', { name: /Agregar DNI/i }))
    const dni2 = page.getByLabelText('DNI excluido 2')
    await userEvent.fill(dni2, '30222333')

    mockIniciar.mockResolvedValue({
      ...completedJob,
      status: 'RUNNING',
      stepIndex: 3,
      stepLabel: 'Cargando listas, candidatos e imágenes electorales (1/4)…',
      logs: ['[1/11] Creando comicio en borrador…'],
      result: null,
      stateToken: 'state-tok-1',
    })
    mockAvanzar.mockResolvedValue(completedJob)

    await userEvent.click(startBtn)

    expect(mockIniciar).toHaveBeenCalledOnce()
    expect(mockIniciar.mock.calls[0][0]).toMatchObject({
      archivo: csv,
      nombre: 'Demo UTN',
      dnisExcluidos: ['30111222', '30222333'],
    })
    expect(mockAvanzar).toHaveBeenCalledWith('state-tok-1')

    await expect
      .element(page.getByText('Comicio de prueba creado y verificado'))
      .toBeInTheDocument()
    await expect.element(page.getByText('2/2')).toBeInTheDocument()
    await expect
      .element(page.getByRole('link', { name: /Ver Dashboard/i }))
      .toHaveAttribute('href', '/comicios/42/dashboard')
  })

  it('muestra error y permite reintentar cuando el job falla', async () => {
    mockIniciar.mockResolvedValue({
      ...completedJob,
      status: 'FAILED',
      stepIndex: 5,
      stepLabel: 'La creación del comicio de prueba falló.',
      result: null,
      error: 'Saldo insuficiente en relayer',
      stateToken: null,
    })

    await render(
      <CrearComicioDemoDialog
        open={true}
        onOpenChange={vi.fn()}
        initialValues={{}}
      />
    )

    const fileInput = page.getByLabelText(/Archivo del padrón electoral/i)
    const csv = new File(['dni\n30111222\n'], 'padron.csv', {
      type: 'text/csv',
    })
    await userEvent.upload(fileInput, csv)
    await userEvent.click(
      page.getByRole('button', { name: /Iniciar comicio de prueba/i })
    )

    await expect
      .element(page.getByText('No se pudo completar el comicio de prueba'))
      .toBeInTheDocument()
    await expect
      .element(page.getByText('Saldo insuficiente en relayer'))
      .toBeInTheDocument()

    await userEvent.click(
      page.getByRole('button', { name: /Intentar nuevamente/i })
    )
    await expect
      .element(page.getByRole('button', { name: /Iniciar comicio de prueba/i }))
      .toBeInTheDocument()
  })

  it('transiciona a FAILED y permite cerrar/reintentar si avanzarComicioDemo falla', async () => {
    mockIniciar.mockResolvedValue({
      ...completedJob,
      status: 'RUNNING',
      stepIndex: 3,
      stepLabel: 'Cargando listas…',
      logs: ['[3/11] Importando padrón…'],
      result: null,
      stateToken: 'state-tok-err',
    })
    mockAvanzar.mockRejectedValue(new Error('Fallo de red'))

    await render(
      <CrearComicioDemoDialog
        open={true}
        onOpenChange={vi.fn()}
        initialValues={{}}
      />
    )

    const fileInput = page.getByLabelText(/Archivo del padrón electoral/i)
    const csv = new File(['dni\n30111222\n'], 'padron.csv', {
      type: 'text/csv',
    })
    await userEvent.upload(fileInput, csv)
    await userEvent.click(
      page.getByRole('button', { name: /Iniciar comicio de prueba/i })
    )

    await expect
      .element(page.getByText('No se pudo completar el comicio de prueba'))
      .toBeInTheDocument()
    await expect
      .element(page.getByRole('button', { name: /Intentar nuevamente/i }))
      .toBeEnabled()
    await expect
      .element(page.getByRole('button', { name: /Cerrar/i }))
      .toBeEnabled()
  })
})
