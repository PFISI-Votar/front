import { useState } from 'react'
import { FlaskConical } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { crearEleccion } from '@/features/eleccion/api/eleccion-api'
import { ComicioForm } from '@/features/eleccion/components/comicio-form'
import { CrearComicioDemoDialog } from '@/features/eleccion/components/crear-comicio-demo-dialog'
import type { CreateComicioInput } from '@/features/eleccion/data/schema'

type CreateComicioFormProps = {
  onCreated: (idEleccion: number) => void
  onCancel: () => void
}

export const CreateComicioForm = ({
  onCreated,
  onCancel,
}: CreateComicioFormProps) => {
  const [demoDialogOpen, setDemoDialogOpen] = useState(false)
  const [demoFormValues, setDemoFormValues] = useState<
    Partial<CreateComicioInput>
  >({})

  const handleSubmit = async (values: CreateComicioInput) => {
    const eleccion = await crearEleccion(values)
    toast.success(
      `Comicio creado (ID ${eleccion.idEleccion}, estado ${eleccion.estado})`
    )
    onCreated(eleccion.idEleccion)
  }

  return (
    <>
      <ComicioForm
        mode='create'
        submitLabel='Crear comicio'
        onSubmit={handleSubmit}
        onCancel={onCancel}
        renderExtraActions={(getValues) => (
          <Button
            type='button'
            variant='secondary'
            onClick={() => {
              setDemoFormValues(getValues())
              setDemoDialogOpen(true)
            }}
          >
            <FlaskConical />
            Crear comicio de prueba con votación incluida
          </Button>
        )}
      />
      <CrearComicioDemoDialog
        open={demoDialogOpen}
        onOpenChange={setDemoDialogOpen}
        initialValues={demoFormValues}
      />
    </>
  )
}
