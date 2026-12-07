'use client'
// Menú lateral + barra superior compartidos por todas las rutas del panel.
import Link from 'next/link'
import {usePathname} from 'next/navigation'
import type {ReactNode} from 'react'
import {cerrarSesion} from '@/server/auth'
import {DialogHost} from './dialogs'
import {PanelProvider,usePanel,type SessionUser} from './panel-context'
import {Brand,Icon,secondary} from './ui'

const modules=[['Inicio','/'],['Clientes','/clientes'],['Planes','/planes'],['Membresías','/membresias'],['Pagos','/pagos'],['Asistencias','/asistencias'],['Usuarios','/usuarios']] as const

export function PanelShell({user,children}:{user:SessionUser;children:ReactNode}){
 return <PanelProvider user={user}><Shell>{children}</Shell></PanelProvider>
}

function Shell({children}:{children:ReactNode}){
 const {user,admin,dialog,dialogKey,toast,clearToast}=usePanel()
 const pathname=usePathname()
 const current=modules.find(([,href])=>href==='/'?pathname==='/':pathname===href||pathname.startsWith(href+'/'))
 return <div className="min-h-screen bg-[#f5f8f6] text-[#172b25] lg:grid lg:grid-cols-[236px_minmax(0,1fr)]">
  <aside className="flex flex-col border-r border-[#e0e8e4] bg-white p-4 lg:sticky lg:top-0 lg:h-screen lg:p-5"><div className="mb-4 lg:mb-10"><Brand/></div><p className="mb-2 px-2 text-xs font-bold tracking-[.13em] text-[#496057]">MENÚ PRINCIPAL</p><nav aria-label="Menú principal" className="flex flex-wrap gap-1 lg:grid">{modules.filter(([m])=>admin||m!=='Usuarios').map(([m,href])=><Link key={m} href={href} aria-current={current?.[0]===m?'page':undefined} className={`flex min-h-11 items-center gap-3 rounded-lg px-3 text-left text-sm font-semibold ${current?.[0]===m?'bg-[#e2f3eb] text-[#08654e]':'text-[#40564e] hover:bg-[#f0f6f3]'}`}><Icon n={m} size={18}/>{m}</Link>)}</nav></aside>
  <div className="min-w-0"><header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e0e8e4] bg-white px-4 py-3 sm:px-8"><div className="text-sm text-[#496057]">Panel administrativo <span className="mx-2">/</span><strong className="text-[#172b25]">{current?.[0]??''}</strong></div><div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-full bg-[#e2f3eb] text-sm font-bold text-[#08654e]">{user.nombre_usuario.slice(0,2).toUpperCase()}</span><div className="text-sm"><strong className="block">{user.nombre_usuario}</strong><span className="capitalize text-[#496057]">{user.rol}</span></div><form action={cerrarSesion}><button className={secondary}><Icon n="exit" size={17}/> Cerrar sesión</button></form></div></header>
  <main className="mx-auto grid max-w-[1450px] gap-6 p-4 sm:p-8">{children}</main></div>
  {dialog&&<DialogHost key={dialogKey}/>}
  {toast&&!dialog&&<div role={toast.error?'alert':'status'} className={`fixed right-4 bottom-4 z-50 flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-xl border px-4 py-2 text-sm font-semibold shadow-lg ${toast.error?'border-red-200 bg-red-50 text-red-800':'border-[#bde6d1] bg-[#e1f5eb] text-[#126244]'}`}><Icon n={toast.error?'close':'check'} size={17}/>{toast.text}<button className="grid size-11 place-items-center" aria-label="Cerrar notificación" onClick={clearToast}><Icon n="close" size={17}/></button></div>}
 </div>
}
