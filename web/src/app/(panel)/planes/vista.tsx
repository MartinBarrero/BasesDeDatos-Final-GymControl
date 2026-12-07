'use client'
import {usePanel} from '@/components/panel-context'
import {AddButton,Badge,PageHeader,Table,money,secondary} from '@/components/ui'
import {cambiarEstadoPlan} from '@/server/planes'
import type {Plan} from '@/types'

export function PlanesView({planes}:{planes:Plan[]}){
 const {admin,open}=usePanel()
 return <>
  <PageHeader title="Planes" description="Gestiona la oferta de planes del gimnasio." action={admin?<AddButton label="Nuevo plan" onClick={()=>open({kind:'plan'})}/>:null}/>
  <p className="rounded-xl border border-[#d4e9df] bg-[#eaf5ef] p-4 text-sm text-[#275346]">Modificar o desactivar un plan no afecta las membresías ya contratadas{!admin&&' · Solo lectura'}</p>
  <Table headers={['Nombre','Descripción','Duración','Precio','Estado',...(admin?['Acciones']:[])]} rows={planes.map(p=>[<strong key="n">{p.nombre}</strong>,p.descripcion,`${p.duracion_dias} días`,money(p.precio),<Badge key="e" value={p.activo?'activo':'inactivo'}/>,...(admin?[<div key="a" className="flex gap-2"><button className={secondary} onClick={()=>open({kind:'plan',plan:p})}>Editar</button><button className={secondary} onClick={()=>open({kind:'confirm',title:`${p.activo?'Desactivar':'Activar'} ${p.nombre}`,action:()=>cambiarEstadoPlan(p.id_plan)})}>{p.activo?'Desactivar':'Activar'}</button></div>]:[])])}/>
 </>
}
