'use server'
import bcrypt from 'bcryptjs'
import {redirect,unstable_rethrow} from 'next/navigation'
import {query} from '@/lib/db'
import {UserError,mensajeError} from '@/lib/errors'
import type {Result} from '@/types'
import {createSession,deleteSession,type Rol} from '@/lib/session'

// Estas son las dos únicas server actions sin requireRole, a propósito:
// iniciarSesion es la que crea la sesión y cerrarSesion solo la elimina (no lee ni modifica datos).

/** RF-06: inicio de sesión contra cuenta_usuario (solo cuentas activas) comparando con bcrypt. */
export async function iniciarSesion(usuario:string,clave:string):Promise<Result>{
 try{
  if(typeof usuario!=='string'||typeof clave!=='string'||!usuario.trim()||!clave)throw new UserError('Credenciales no válidas')
  const [cuenta]=await query<{id_usuario:number;nombre_usuario:string;rol:Rol;contrasena_hash:string}>(
   `SELECT id_usuario, nombre_usuario, rol, contrasena_hash FROM cuenta_usuario
    WHERE nombre_usuario = $1 AND estado = 'activa'`,[usuario.trim()])
  if(!cuenta||!(await bcrypt.compare(clave,cuenta.contrasena_hash)))throw new UserError('Credenciales no válidas')
  await createSession({id_usuario:cuenta.id_usuario,nombre_usuario:cuenta.nombre_usuario,rol:cuenta.rol})
  return {ok:true,data:null}
 }catch(e){
  unstable_rethrow(e)
  return {ok:false,error:mensajeError(e)}
 }
}

/** Elimina la cookie de sesión y vuelve a /login. */
export async function cerrarSesion(){
 await deleteSession()
 redirect('/login')
}
