'use client'
import {registrarSalida} from '@/server/asistencias'
import type {Asistencia} from '@/types'
import {usePanel} from './panel-context'
import {Badge,Table,secondary} from './ui'

/** Tabla de asistencias del día; con `actions` permite marcar la salida. */
export function VisitTable({visits,actions=true,onCheckedOut}:{visits:Asistencia[];actions?:boolean;onCheckedOut?:()=>void}){
 const {busy,run}=usePanel()
 return <Table headers={['Hora de entrada','Hora de salida','Cliente','Plan','Registrado por',...(actions?['Acción']:[])]} rows={visits.map(v=>[v.fecha_hora_entrada.slice(11,16),v.hora_salida?.slice(0,5)??'—',v.socio_nombre,v.plan_nombre,v.registrado_por,...(actions?[!v.hora_salida?<button key="s" disabled={busy} className={secondary} onClick={async()=>{if(await run(()=>registrarSalida(v.id_membresia,v.fecha_hora_entrada),'Salida registrada',false))onCheckedOut?.()}}>Marcar salida</button>:<Badge key="s" value="cerrada"/>]:[])])}/>
}
