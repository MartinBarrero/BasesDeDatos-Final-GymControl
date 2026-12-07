'use client'
// Ventanas modales del panel (formularios), con el mismo aspecto de frontend-figma, conectadas a server actions.
import {useEffect,useState,type FormEvent} from 'react'
import {dateLabel,plus,today} from '@/lib/format'
import {buscarClientePorDocumento,crearCliente} from '@/server/clientes'
import {crearMembresia,datosNuevaMembresia} from '@/server/membresias'
import {buscarPendientes,registrarPago} from '@/server/pagos'
import {guardarPlan} from '@/server/planes'
import {crearUsuario} from '@/server/usuarios'
import type {Membresia,MetodoPago,Plan,Result,Rol,Socio} from '@/types'
import {usePanel} from './panel-context'
import {Field,Icon,Text,input,money,person,personal,primary,secondary,str} from './ui'
import {Modal,Personal} from './ui-client'

export function DialogHost(){
 const {dialog,close,toast}=usePanel();const [policy,Policy]=useState(false)
 if(!dialog)return null
 const selected=dialog.socio
 const title=dialog.title??({cliente:'Nuevo cliente',plan:dialog.plan?'Editar plan':'Nuevo plan',membresia:selected?'Renovar membresía':'Nueva membresía',pago:'Registrar pago',usuario:'Nuevo usuario',confirm:'Confirmar cambio'})[dialog.kind]
 return <>
  <Modal title={title} close={close}>
   {dialog.kind==='cliente'&&<ClienteForm showPolicy={()=>Policy(true)}/>}
   {dialog.kind==='plan'&&<PlanForm/>}
   {dialog.kind==='membresia'&&<MembresiaForm/>}
   {dialog.kind==='pago'&&<PagoForm/>}
   {dialog.kind==='usuario'&&<UsuarioForm/>}
   {dialog.kind==='confirm'&&<ConfirmForm/>}
   {toast&&<p role={toast.error?'alert':'status'} className={`mt-4 rounded-lg p-3 text-sm font-semibold ${toast.error?'bg-red-50 text-red-800':'bg-[#e1f5eb] text-[#126244]'}`}>{toast.text}</p>}
  </Modal>
  {policy&&<Modal title="Política de tratamiento de datos" close={()=>Policy(false)}><p className="mb-4 text-sm leading-6">El gimnasio usa tus datos personales para administrar tu inscripción, membresías, pagos y asistencias. Puedes solicitar la consulta, corrección o supresión de tus datos en la recepción del gimnasio.</p><button className={primary} onClick={()=>Policy(false)}>Cerrar política</button></Modal>}
 </>
}

const formClass='grid gap-4'
function useForm(){
 const p=usePanel()
 const submit=(action:(f:FormData)=>Promise<Result<unknown>>,message:string)=>(e:FormEvent<HTMLFormElement>)=>{e.preventDefault();const f=new FormData(e.currentTarget);void p.run(()=>action(f),message)}
 const save=(label='Guardar',disabled=false)=><div className="flex justify-end gap-2 border-t border-[#e0e8e4] pt-4"><button type="button" className={secondary} onClick={p.close}>Cancelar</button><button className={primary} disabled={disabled||p.busy}>{label}</button></div>
 return {...p,submit,save}
}

function LookupField({value,onChange,onSearch}:{value:string;onChange:(v:string)=>void;onSearch:()=>void}){
 return <div className="flex flex-wrap items-end gap-2"><div className="min-w-36 flex-1"><Field label="Documento del cliente" required={false}><input className={input} value={value} onChange={e=>onChange(e.target.value)} placeholder="Número de documento"/></Field></div><button type="button" className={secondary} onClick={onSearch}><Icon n="search" size={17}/> Buscar cliente</button></div>
}

function ClienteForm({showPolicy}:{showPolicy:()=>void}){
 const {submit,save}=useForm();const [consent,C]=useState(false)
 return <form className={formClass} onSubmit={submit(f=>crearCliente({persona:personal(f),fecha_inscripcion:str(f,'fecha'),autoriza_datos:consent}),'Cliente guardado')}><Personal/><Field label="Fecha de inscripción"><Text name="fecha" type="date" value={today()}/></Field><div className="rounded-xl bg-[#edf5f0] p-3"><label className="flex min-h-11 items-center gap-2 text-sm font-semibold"><input type="checkbox" className="size-5 accent-[#08795d]" checked={consent} onChange={e=>C(e.target.checked)} required/>Autorizo el tratamiento de mis datos personales</label><button type="button" className="min-h-11 text-sm font-semibold text-[#08654e] underline" onClick={showPolicy}>Ver política de tratamiento de datos</button></div>{save('Guardar',!consent)}</form>
}

function PlanForm(){
 const {submit,save,admin,dialog}=useForm()
 if(!admin)return null
 return <form className={formClass} onSubmit={submit(f=>guardarPlan({nombre:str(f,'nombre'),descripcion:str(f,'descripcion'),duracion_dias:Number(str(f,'duracion')),precio:Number(str(f,'precio'))},dialog?.plan?.id_plan),'Plan guardado')}><Field label="Nombre"><Text name="nombre" value={dialog?.plan?.nombre}/></Field><Field label="Descripción"><textarea name="descripcion" className={`${input} py-2`} required defaultValue={dialog?.plan?.descripcion}/></Field><div className="grid gap-3 sm:grid-cols-2"><Field label="Duración en días"><Text name="duracion" type="number" min={1} value={dialog?.plan?.duracion_dias}/></Field><Field label="Precio (COP)"><Text name="precio" type="number" min={1} value={dialog?.plan?.precio}/></Field></div>{save()}</form>
}

function MembresiaForm(){
 const {submit,save,dialog,notify}=useForm();const selected=dialog?.socio
 const [lookupText,LT]=useState(selected?.numero_documento??'');const [formSocio,FS]=useState<Socio|undefined>(selected);const [planId,PI]=useState(0)
 const [planes,setPlanes]=useState<Plan[]>([]);const [start,ST]=useState('');const [cargado,setCargado]=useState(false)
 // Planes activos y fecha de inicio sugerida, leídos de la base al abrir la ventana.
 // Hasta que llegan, la fecha queda vacía y Guardar deshabilitado (evita guardar con una fecha provisional).
 useEffect(()=>{let live=true;void datosNuevaMembresia(selected?.id_persona).then(r=>{if(!live)return;if(r.ok){setPlanes(r.data.planes);ST(r.data.fecha_sugerida);setCargado(true)}else notify(r.error,true)});return()=>{live=false}},[selected?.id_persona,notify])
 const selectedPlan=planes.find(p=>p.id_plan===planId)
 const search=async()=>{const r=await buscarClientePorDocumento(lookupText);if(r.ok)FS(r.data);else notify(r.error,true)}
 return <form className={formClass} onSubmit={submit(()=>crearMembresia(formSocio?.id_persona??0,planId,start),'Membresía guardada')}>{selected?<p className="rounded-lg bg-[#edf5f0] p-3 text-sm"><strong>{person(selected)}</strong> · {selected.numero_documento}</p>:<><LookupField value={lookupText} onChange={v=>{LT(v);FS(undefined)}} onSearch={search}/>{formSocio&&<p className="text-sm font-semibold">{person(formSocio)}</p>}</>}<Field label="Plan"><select className={input} value={planId||''} required onChange={e=>PI(Number(e.target.value))}><option value="">Selecciona un plan activo</option>{planes.map(p=><option key={p.id_plan} value={p.id_plan}>{p.nombre} · {p.duracion_dias} días · {money(p.precio)}</option>)}</select></Field><Field label="Fecha de inicio"><input className={input} type="date" value={start} onChange={e=>ST(e.target.value)} required/></Field>
  {/* Vista previa informativa: el valor real lo calcula el trigger de la base al guardar. */}
  <div className="grid gap-3 rounded-xl bg-[#edf5f0] p-4 text-sm sm:grid-cols-2"><div>Fecha de vencimiento<br/><strong>{selectedPlan&&start?dateLabel(plus(start,selectedPlan.duracion_dias-1)):'—'}</strong></div><div>Valor pactado<br/><strong>{selectedPlan?money(selectedPlan.precio):'—'}</strong></div></div>{save('Guardar',!formSocio||!cargado)}</form>
}

function PagoForm(){
 const {submit,save,notify}=useForm()
 const [lookupText,LT]=useState('');const [formSocio,FS]=useState<Socio>();const [pending,setPending]=useState<Membresia[]>([]);const [membershipId,MI]=useState(0)
 const chosen=pending.find(m=>m.id_membresia===membershipId)
 const search=async()=>{const r=await buscarPendientes(lookupText);MI(0);if(r.ok){FS(r.data.socio);setPending(r.data.pendientes)}else{FS(undefined);setPending([]);notify(r.error,true)}}
 return <form className={formClass} onSubmit={submit(f=>registrarPago(membershipId,str(f,'fecha'),str(f,'metodo') as MetodoPago),'Pago registrado')}><LookupField value={lookupText} onChange={v=>{LT(v);FS(undefined);setPending([]);MI(0)}} onSearch={search}/>{formSocio&&<><p className="text-sm font-semibold">{person(formSocio)}</p>{!pending.length&&<p className="text-sm text-[#496057]">El cliente no tiene membresías pendientes de pago.</p>}</>}<Field label="Membresía pendiente"><select className={input} required value={membershipId||''} onChange={e=>MI(Number(e.target.value))}><option value="">Selecciona una membresía</option>{pending.map(m=><option key={m.id_membresia} value={m.id_membresia}>{m.plan_nombre} · {dateLabel(m.fecha_inicio)} · {money(m.valor_pactado)}</option>)}</select></Field><Field label="Monto del pago completo" required={false}><input className={input} readOnly value={chosen?money(chosen.valor_pactado):'—'}/></Field><Field label="Fecha"><Text name="fecha" type="date" value={today()}/></Field><Field label="Método"><select className={input} required name="metodo">{['efectivo','tarjeta','transferencia'].map(x=><option key={x} value={x}>{x[0].toUpperCase()+x.slice(1)}</option>)}</select></Field>{save('Registrar pago',!chosen)}</form>
}

function UsuarioForm(){
 const {submit,save,admin}=useForm()
 if(!admin)return null
 return <form className={formClass} onSubmit={submit(f=>crearUsuario({persona:personal(f),fecha_contratacion:str(f,'fecha'),nombre_usuario:str(f,'usuario'),clave:String(f.get('clave')??''),confirmacion:String(f.get('conf')??''),rol:str(f,'rol') as Rol}),'Usuario creado')}><Personal/><div className="grid gap-3 sm:grid-cols-2"><Field label="Fecha de contratación"><Text name="fecha" type="date" value={today()}/></Field><Field label="Nombre de usuario"><Text name="usuario"/></Field><Field label="Contraseña"><Text name="clave" type="password"/></Field><Field label="Confirmar contraseña"><Text name="conf" type="password"/></Field><Field label="Rol"><select className={input} name="rol"><option value="recepcionista">Recepcionista</option><option value="administrador">Administrador</option></select></Field></div>{save()}</form>
}

function ConfirmForm(){
 const {submit,save,dialog}=useForm()
 return <form className={formClass} onSubmit={submit(()=>dialog!.action!(),'Estado actualizado')}><p className="text-sm">¿Confirmas que deseas cambiar el estado de este registro?</p>{save('Confirmar')}</form>
}
