'use client'
import Link from 'next/link'
import {useState} from 'react'
import {usePanel} from '@/components/panel-context'
import {AddButton,Badge,Icon,PageHeader,Table,input,person,secondary} from '@/components/ui'
import {dateLabel} from '@/lib/format'
import type {Socio} from '@/types'

export function ClientesView({socios}:{socios:Socio[]}){
 const {open}=usePanel();const [query,Q]=useState('')
 return <>
  <PageHeader title="Clientes" description="Administra los datos y consulta el historial de tus clientes." action={<AddButton label="Nuevo cliente" onClick={()=>open({kind:'cliente'})}/>}/>
  <div className="relative max-w-md"><span className="pointer-events-none absolute top-3 left-3 text-[#496057]"><Icon n="search" size={18}/></span><input className={`${input} pl-10`} aria-label="Buscar clientes" placeholder="Buscar por documento o nombre" value={query} onChange={e=>Q(e.target.value)}/></div>
  <Table headers={['Documento','Nombre','Teléfono','Correo','Estado','Inscripción','Acción']} rows={socios.filter(s=>`${s.numero_documento} ${person(s)}`.toLowerCase().includes(query.trim().toLowerCase())).map(s=>[`${s.tipo_documento} ${s.numero_documento}`,<strong key="n">{person(s)}</strong>,s.telefonos[0],s.correo,<Badge key="e" value={s.estado}/>,dateLabel(s.fecha_inscripcion),<Link key="a" href={`/clientes/${s.id_persona}`} className={secondary}>Ver detalle</Link>])}/>
 </>
}
