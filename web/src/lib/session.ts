import 'server-only'
import {cookies} from 'next/headers'
import {cache} from 'react'
import {redirect,unstable_rethrow} from 'next/navigation'
import {query} from './db'
import {SesionError,UserError,mensajeError} from './errors'
import type {Result} from '@/types'
import {SESSION_COOKIE,SESSION_SECONDS,signSession,verifySession,type Rol,type Session} from './session-token'

export type {Rol,Session}
export const ADMIN:Rol[]=['administrador']
export const TODOS:Rol[]=['administrador','recepcionista']

export async function getSession(){
 return verifySession((await cookies()).get(SESSION_COOKIE)?.value)
}

export async function createSession(s:Session){
 // Cookie httpOnly firmada. secure=false porque la aplicación se sirve en local por http.
 (await cookies()).set(SESSION_COOKIE,await signSession(s),{httpOnly:true,sameSite:'lax',secure:false,path:'/',maxAge:SESSION_SECONDS})
}

export async function deleteSession(){
 (await cookies()).delete(SESSION_COOKIE)
}

/**
 * Verifica en el servidor que haya sesión y que el rol esté permitido.
 * Además confirma contra la base que la cuenta siga activa y toma el rol actual de allí.
 */
export async function requireRole(roles:Rol[]):Promise<Session>{
 const s=await getSession()
 if(!s)throw new SesionError('Tu sesión expiró. Vuelve a iniciar sesión.')
 const [cuenta]=await query<{rol:Rol}>(`SELECT rol FROM cuenta_usuario WHERE id_usuario = $1 AND estado = 'activa'`,[s.id_usuario])
 if(!cuenta)throw new SesionError('Tu cuenta no está activa. Vuelve a iniciar sesión.')
 if(!roles.includes(cuenta.rol))throw new UserError('No tienes permiso para realizar esta acción.')
 return {...s,rol:cuenta.rol}
}

/**
 * Sesión del usuario para Server Components, con el rol y el estado vigentes en la base.
 * Se memoriza por solicitud (layout y página comparten una sola consulta).
 */
export const sesionActual=cache(()=>requireRole(TODOS))

/** Envoltura común de las server actions: verifica rol y convierte errores en mensajes para el usuario. */
export async function ejecutar<T>(roles:Rol[],fn:(s:Session)=>Promise<T>):Promise<Result<T>>{
 try{
  const s=await requireRole(roles)
  return {ok:true,data:await fn(s)}
 }catch(e){
  unstable_rethrow(e) // errores internos de Next (render dinámico, redirect) no se tratan como errores del usuario
  return e instanceof SesionError?{ok:false,error:e.message,sinSesion:true}:{ok:false,error:mensajeError(e)}
 }
}

/** Para lecturas desde Server Components: devuelve los datos; sin sesión va a /login; otro error lo muestra error.tsx. */
export function unwrap<T>(r:Result<T>):T{
 if(!r.ok&&r.sinSesion)redirect('/login')
 if(!r.ok)throw new Error(r.error)
 return r.data
}
