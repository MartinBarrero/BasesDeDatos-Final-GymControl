'use client'
// Estado de interfaz del panel: usuario de la sesión, avisos y ventanas modales.
// Los datos NO se guardan aquí: cada página los lee de PostgreSQL en el servidor.
import {createContext,useCallback,useContext,useRef,useState,type ReactNode} from 'react'
import type {Plan,Result,Rol,Socio} from '@/types'

export type SessionUser={id_usuario:number;nombre_usuario:string;rol:Rol}
export type Dialog={kind:'cliente'|'plan'|'membresia'|'pago'|'usuario'|'confirm';socio?:Socio;plan?:Plan;title?:string;action?:()=>Promise<Result<unknown>>}
type Toast={text:string;error:boolean}

type PanelState={
 user:SessionUser;admin:boolean;busy:boolean;toast?:Toast;dialog?:Dialog;dialogKey:number
 notify:(text:string,error?:boolean)=>void;clearToast:()=>void;open:(d:Dialog)=>void;close:()=>void
 /** Ejecuta una server action; muestra su error o el mensaje de éxito. Devuelve true si salió bien. */
 run:(action:()=>Promise<Result<unknown>>,message:string,close?:boolean)=>Promise<boolean>
}
const Ctx=createContext<PanelState|null>(null)

export function PanelProvider({user,children}:{user:SessionUser;children:ReactNode}){
 const [busy,setBusy]=useState(false);const [toast,T]=useState<Toast>();const [dialog,M]=useState<Dialog>();const [dialogKey,K]=useState(0)
 const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined)
 const notify=useCallback((text:string,error=false)=>{clearTimeout(timer.current);T({text,error});timer.current=setTimeout(()=>T(undefined),5500)},[])
 const value:PanelState={user,admin:user.rol==='administrador',busy,toast,dialog,dialogKey,notify,
  clearToast:()=>T(undefined),
  open(d){M(d);K(k=>k+1)},
  close:()=>M(undefined),
  async run(action,message,close=true){
   setBusy(true)
   try{
    const r=await action()
    if(!r.ok){notify(r.error,true);return false}
    if(close)M(undefined)
    notify(message)
    return true
   }catch{
    notify('No se pudo completar la operación. Revisa tu conexión e intenta de nuevo.',true)
    return false
   }finally{setBusy(false)}
  }
 }
 return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function usePanel(){const c=useContext(Ctx);if(!c)throw new Error('usePanel debe usarse dentro de PanelProvider');return c}
