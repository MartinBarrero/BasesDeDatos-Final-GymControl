'use client'
import {useRouter} from 'next/navigation'
import {useState} from 'react'
import {Brand,Field,Icon,input,primary,str} from '@/components/ui'
import {iniciarSesion} from '@/server/auth'

export default function LoginPage(){
 const router=useRouter();const [loginError,LE]=useState('');const [busy,B]=useState(false)
 return <main className="grid min-h-screen bg-[#f7faf8] lg:grid-cols-[1.05fr_1fr]">
  <section className="relative isolate flex min-h-[230px] flex-col justify-between overflow-hidden bg-[#102e27] p-7 text-white sm:p-12 lg:min-h-screen lg:p-16">
   <svg aria-hidden="true" className="pointer-events-none absolute -right-[18%] -top-[8%] -z-10 h-[115%] w-[115%] text-[#2c6656]" viewBox="0 0 800 800" fill="none">{Array.from({length:12},(_,i)=><rect key={i} x={255-i*17} y={252-i*17} width={380+i*34} height={380+i*34} rx={67+i*9} transform="rotate(-32 445 442)" stroke="currentColor" strokeOpacity={0.85-i*.045}/>)}</svg>
   <div className="text-white"><Brand dark/></div>
   <div className="my-12 max-w-lg lg:my-0"><div className="mb-5 inline-flex items-center gap-2 rounded-full border border-[#588679] bg-[#173d32] px-3 py-1.5 text-sm font-medium text-[#c9efe0]"><span className="size-2 rounded-full bg-[#65e2ae]"/> PANEL DE ADMINISTRACIÓN</div><h1 className="text-4xl leading-[1.03] font-extrabold tracking-[-.055em] sm:text-6xl">Tu gimnasio,<br/><span className="text-[#79eabd]">bajo control.</span></h1><p className="mt-5 max-w-sm text-base leading-7 text-[#c6ded5]">Gestiona clientes, membresías, pagos y asistencias desde un solo lugar.</p></div>
   <div className="hidden items-center gap-3 text-sm text-[#c6ded5] lg:flex"><span className="h-px w-9 bg-[#79eabd]"/> Gestión para gimnasios de una sola sede</div>
  </section>
  <section className="flex items-center justify-center px-6 py-12 sm:px-12"><div className="w-full max-w-md">
   <div className="mb-6 inline-grid size-12 place-items-center rounded-xl bg-[#e3f4eb] text-[#08795d]"><Icon n="Usuarios" size={24}/></div><p className="mb-2 text-sm font-bold tracking-[.13em] text-[#08795d]">ACCESO AL SISTEMA</p><h2 className="text-4xl font-extrabold tracking-[-.045em]">Iniciar sesión</h2><p className="mt-2 text-sm leading-6 text-[#496057]">Ingresa tus credenciales para acceder al panel.</p>
   <form className="mt-7 grid gap-4" onSubmit={async e=>{e.preventDefault();const f=new FormData(e.currentTarget);LE('');B(true);try{const r=await iniciarSesion(str(f,'username'),String(f.get('password')??''));if(r.ok){router.replace('/');router.refresh()}else{LE(r.error);B(false)}}catch{LE('No se pudo conectar con el servidor');B(false)}}}>
    <Field label="Usuario"><input name="username" autoComplete="username" required className={input} placeholder="Escribe tu usuario"/></Field><Field label="Contraseña"><input name="password" type="password" autoComplete="current-password" required className={input} placeholder="Escribe tu contraseña"/></Field>{loginError&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-800">{loginError}</p>}<button disabled={busy} className={`${primary} mt-1 w-full`}>Ingresar <Icon n="arrow" size={17}/></button>
   </form>
   <div className="mt-7 rounded-xl border border-[#dce9e3] bg-[#edf5f0] p-4 text-sm leading-6 text-[#40564e]"><strong className="text-[#172b25]">Accesos de demostración</strong><div className="mt-2 flex flex-wrap justify-between gap-x-3"><span>Administrador</span><code>admin / Admin123*</code></div><div className="flex flex-wrap justify-between gap-x-3"><span>Recepcionista</span><code>recepcion / Recep123*</code></div></div>
  </div></section>
 </main>
}
