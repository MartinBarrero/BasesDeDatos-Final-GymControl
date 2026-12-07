'use client'
import {usePanel} from '@/components/panel-context'
import {AddButton,PageHeader,Table,money} from '@/components/ui'
import {dateLabel} from '@/lib/format'
import type {Pago} from '@/types'

export function PagosView({pagos}:{pagos:Pago[]}){
 const {open}=usePanel()
 return <>
  <PageHeader title="Pagos" description="Registra y consulta los pagos de las membresías." action={<AddButton label="Registrar pago" onClick={()=>open({kind:'pago'})}/>}/>
  <Table headers={['Fecha','Cliente','Plan','Monto','Método','Registrado por']} rows={pagos.map(p=>[dateLabel(p.fecha),p.socio_nombre,p.plan_nombre,<strong key="m">{money(p.monto)}</strong>,<span key="t" className="capitalize">{p.metodo}</span>,p.registrado_por])}/>
 </>
}
