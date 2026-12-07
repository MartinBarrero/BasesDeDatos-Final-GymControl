'use client'
import {useState} from 'react'
import {usePanel} from '@/components/panel-context'
import {AddButton,Badge,Field,PageHeader,Table,input,money,secondary} from '@/components/ui'
import {dateLabel} from '@/lib/format'
import type {Membresia,Socio} from '@/types'

export function MembresiasView({membresias,socios}:{membresias:Membresia[];socios:Socio[]}){
 const {open}=usePanel();const [vf,VF]=useState('');const [pf,PF]=useState('')
 return <>
  <PageHeader title="Membresías" description="Consulta, crea y renueva las membresías de tus clientes." action={<AddButton label="Nueva membresía" onClick={()=>open({kind:'membresia'})}/>}/>
  <div className="flex flex-wrap gap-3"><Field label="Vigencia" required={false}><select className={input} value={vf} onChange={e=>VF(e.target.value)}><option value="">Todas</option>{['vigente','vencida','futura'].map(x=><option key={x}>{x}</option>)}</select></Field><Field label="Estado de pago" required={false}><select className={input} value={pf} onChange={e=>PF(e.target.value)}><option value="">Todos</option>{['pagado','pendiente'].map(x=><option key={x}>{x}</option>)}</select></Field></div>
  <Table headers={['Cliente','Plan','Inicio','Vencimiento','Valor pactado','Pago','Vigencia','Acción']} rows={membresias.filter(m=>(!vf||m.estado_vigencia===vf)&&(!pf||m.estado_pago===pf)).map(m=>[m.socio_nombre,m.plan_nombre,dateLabel(m.fecha_inicio),dateLabel(m.fecha_vencimiento),money(m.valor_pactado),<Badge key="p" value={m.estado_pago}/>,<Badge key="v" value={m.estado_vigencia}/>,<button key="a" className={secondary} onClick={()=>open({kind:'membresia',socio:socios.find(s=>s.id_persona===m.id_socio)})}>Renovar</button>])}/>
 </>
}
