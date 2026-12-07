import Link from 'next/link'
import {Badge,PageHeader,Table,person,secondary} from '@/components/ui'
import {dateLabel} from '@/lib/format'
import {unwrap} from '@/lib/session'
import {obtenerCliente} from '@/server/clientes'
import {RenovarButton} from './renovar'

// Antes era la ventana "Ver detalle" de Clientes; ahora es la ruta /clientes/[id] con el mismo contenido.
export default async function ClienteDetallePage({params}:PageProps<'/clientes/[id]'>){
 const {id}=await params
 const back=<Link href="/clientes" className={secondary}>Volver a clientes</Link>
 const ficha=/^\d+$/.test(id)?unwrap(await obtenerCliente(Number(id))):null
 if(!ficha)return <PageHeader title="Cliente no encontrado" description="No existe un cliente con ese identificador." action={back}/>
 const {socio:selected,membresias,asistencias}=ficha
 return <>
  <PageHeader title={person(selected)} description="Datos del cliente, historial de membresías y últimas asistencias." action={back}/>
  <div className="grid gap-5"><dl className="grid gap-3 rounded-xl bg-[#f2f7f4] p-4 text-sm sm:grid-cols-2">{Object.entries({Documento:`${selected.tipo_documento} ${selected.numero_documento}`,Correo:selected.correo,'Fecha de nacimiento':dateLabel(selected.fecha_nacimiento),Edad:`${selected.edad} años`,Calle:selected.calle,Ciudad:selected.ciudad,Teléfonos:selected.telefonos.join(', '),Inscripción:dateLabel(selected.fecha_inscripcion),Estado:<Badge value={selected.estado}/>,Autorización:selected.autoriza_datos?'Sí':'No'}).map(([k,v])=><div key={k}><dt className="font-bold">{k}</dt><dd>{v}</dd></div>)}</dl><div><RenovarButton socio={selected}/></div><h3 className="font-bold">Historial de membresías</h3><Table headers={['Plan','Inicio','Vencimiento','Vigencia','Pago']} rows={membresias.map(m=>[m.plan_nombre,dateLabel(m.fecha_inicio),dateLabel(m.fecha_vencimiento),<Badge key="v" value={m.estado_vigencia}/>,<Badge key="p" value={m.estado_pago}/>])}/><h3 className="font-bold">Últimas asistencias</h3><Table headers={['Fecha','Entrada','Salida','Plan']} rows={asistencias.map(v=>[dateLabel(v.fecha_hora_entrada),v.fecha_hora_entrada.slice(11,16),v.hora_salida?.slice(0,5)??'—',v.plan_nombre])}/></div>
 </>
}
