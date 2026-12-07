import Link from 'next/link'
import {Icon,PageHeader,card,secondary} from '@/components/ui'
import {VisitTable} from '@/components/visit-table'
import {sesionActual,unwrap} from '@/lib/session'
import {obtenerResumen} from '@/server/inicio'

export default async function InicioPage(){
 const [session,resumen]=await Promise.all([sesionActual(),obtenerResumen().then(unwrap)])
 const date=new Intl.DateTimeFormat('es-CO',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'America/Bogota'}).format(new Date())
 return <>
  <PageHeader eyebrow="RESUMEN OPERATIVO" title={`Hola, ${session.nombre_usuario}`} description="Este es el resumen de tu gimnasio para hoy." action={<span className={`${secondary} capitalize`}><Icon n="Asistencias" size={16}/>{date}</span>}/>
  <div className="grid gap-4 md:grid-cols-3">{([['Asistencias de hoy',resumen.asistencias_hoy,'Asistencias','Entradas registradas hoy'],['Membresías vigentes',resumen.vigentes,'Membresías','Contratos activos en la fecha'],['Membresías pendientes de pago',resumen.pendientes,'Pagos','Membresías por cobrar']] as const).map(([label,n,icon,detail])=><div key={label} className={`${card} p-5`}><span className="mb-4 grid size-11 place-items-center rounded-xl bg-[#e2f3eb] text-[#08795d]"><Icon n={icon}/></span><p className="text-sm font-semibold">{label}</p><p className="my-1 text-4xl font-extrabold tracking-tight">{n}</p><p className="text-sm text-[#496057]">{detail}</p></div>)}</div>
  <section className="flex flex-wrap items-center justify-between gap-5 rounded-2xl bg-[#133d32] p-6 text-white sm:p-8"><div><p className="text-sm font-bold tracking-wider text-[#92e8c3]">ACCESO RÁPIDO</p><h2 className="mt-2 text-2xl font-bold">Registrar asistencia</h2><p className="mt-1 text-sm text-[#d2e9df]">Busca al cliente por documento y registra su entrada.</p></div><Link href="/asistencias" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#80e8bb] px-4 text-sm font-bold text-[#153a2d] hover:bg-[#a1f0cf]">Registrar asistencia <Icon n="arrow" size={18}/></Link></section>
  <section className="grid gap-3"><h2 className="text-xl font-bold">Asistencias de hoy</h2><VisitTable visits={resumen.visitas} actions={false}/></section>
 </>
}
