'use client'
import {useState} from 'react'
import {usePanel} from '@/components/panel-context'
import {Badge,Icon,PageHeader,card,input,person,primary} from '@/components/ui'
import {VisitTable} from '@/components/visit-table'
import {buscarParaAsistencia,registrarEntrada} from '@/server/asistencias'
import type {Asistencia,Membresia,Socio} from '@/types'

type Lookup={socio:Socio;membresia:Membresia|null;motivo:string}

export function AsistenciasView({visits}:{visits:Asistencia[]}){
 const {busy,run}=usePanel()
 const [doc,Doc]=useState('');const [found,F]=useState<Lookup>();const [notice,N]=useState<{text:string;error:boolean}>()
 async function lookup(documento:string,keepNotice=false){
  const r=await buscarParaAsistencia(documento)
  if(!r.ok){F(undefined);N({text:r.error,error:true});return}
  F(r.data)
  if(!keepNotice)N(r.data.motivo?{text:r.data.motivo,error:true}:undefined)
 }
 return <>
  <PageHeader title="Asistencias" description="Registra entradas y salidas de los clientes del gimnasio."/>
  <section className={`${card} p-5 sm:p-6`}><h2 className="mb-1 text-lg font-bold">Buscar cliente</h2><p className="mb-4 text-sm text-[#496057]">Ingresa el número de documento para verificar su membresía.</p><form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();void lookup(doc)}}><input className={`${input} min-w-40 flex-1`} aria-label="Número de documento" required value={doc} onChange={e=>{Doc(e.target.value);F(undefined);N(undefined)}} placeholder="Número de documento"/><button className={primary}><Icon n="search" size={17}/> Buscar</button></form>{found&&<div className="mt-4 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[#edf5f0] p-4"><div><strong>{person(found.socio)}</strong><div className="mt-1 flex flex-wrap items-center gap-2 text-sm">{found.membresia?<>{found.membresia.plan_nombre}<Badge value={found.membresia.estado_vigencia}/><Badge value={found.membresia.estado_pago}/></>:'Sin membresía'}</div></div><button className={primary} disabled={busy||!!found.motivo} onClick={async()=>{
   // El trigger de la base decide si se acepta (pago, vigencia, asistencia abierta) y su mensaje se muestra tal cual.
   await run(async()=>{const r=await registrarEntrada(doc);if(r.ok){N({text:`Asistencia registrada · ${r.data}`,error:false});await lookup(doc,true)}else N({text:r.error,error:true});return r},'Asistencia registrada',false)
  }}>Registrar asistencia</button></div>}{notice&&<p role={notice.error?'alert':'status'} className={`mt-4 rounded-lg p-3 text-sm font-semibold ${notice.error?'bg-red-50 text-red-800':'bg-[#e1f5eb] text-[#126244]'}`}>{notice.text}</p>}</section>
  <section className="grid gap-3"><h2 className="text-xl font-bold">Asistencias de hoy <span className="ml-2 rounded-full bg-[#e2f3eb] px-2 py-1 text-xs text-[#08654e]">{visits.length}</span></h2><VisitTable visits={visits} onCheckedOut={()=>{if(found){void lookup(found.socio.numero_documento)}}}/></section>
 </>
}
