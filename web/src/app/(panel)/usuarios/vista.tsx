'use client'
import {usePanel} from '@/components/panel-context'
import {AddButton,Badge,PageHeader,Table,secondary} from '@/components/ui'
import {dateLabel} from '@/lib/format'
import {cambiarEstadoUsuario} from '@/server/usuarios'
import type {Usuario} from '@/types'

export function UsuariosView({usuarios}:{usuarios:Usuario[]}){
 const {open}=usePanel()
 return <>
  <PageHeader title="Usuarios" description="Administra las cuentas y los permisos de tu equipo." action={<AddButton label="Nuevo usuario" onClick={()=>open({kind:'usuario'})}/>}/>
  <Table headers={['Usuario','Empleado','Rol','Estado','Contratación','Acción']} rows={usuarios.map(u=>[u.nombre_usuario,u.empleado,<span key="r" className="capitalize">{u.rol}</span>,<Badge key="e" value={u.estado}/>,dateLabel(u.fecha_contratacion),<button key="a" className={secondary} onClick={()=>open({kind:'confirm',title:`${u.estado==='activa'?'Desactivar':'Activar'} ${u.nombre_usuario}`,action:()=>cambiarEstadoUsuario(u.id_usuario)})}>{u.estado==='activa'?'Desactivar':'Activar'}</button>])}/>
 </>
}
