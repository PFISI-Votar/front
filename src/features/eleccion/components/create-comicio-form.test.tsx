import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { page, userEvent } from 'vitest/browser'
import { CreateComicioForm } from './create-comicio-form'

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children }: React.PropsWithChildren) => <a href='#'>{children}</a>,
}))

vi.mock('@/components/datetime-picker', () => ({
  DateTimePicker: ({
    value,
    onChange,
    onBlur,
  }: {
    value: string
    onChange: (value: string) => void
    onBlur?: () => void
  }) => (
    <input
      data-testid='datetime-picker'
      value={value}
      onChange={(event) => onChange(event.target.value)}
      onBlur={onBlur}
    />
  ),
}))

describe('CreateComicioForm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('muestra el botón "Crear comicio de prueba con votación incluida" y abre el diálogo con los campos de padrón y DNI', async () => {
    await render(<CreateComicioForm onCreated={vi.fn()} onCancel={vi.fn()} />)

    const demoBtn = page.getByRole('button', {
      name: 'Crear comicio de prueba con votación incluida',
    })
    await expect.element(demoBtn).toBeInTheDocument()

    await userEvent.click(demoBtn)

    await expect
      .element(page.getByLabelText(/Archivo del padrón electoral/i))
      .toBeInTheDocument()
    await expect
      .element(page.getByText('Excepciones de DNI'))
      .toBeInTheDocument()
    await expect
      .element(page.getByLabelText('DNI excluido 1'))
      .toBeInTheDocument()
  })
})
