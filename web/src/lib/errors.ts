import 'server-only'

/** Error de validación con un mensaje que se puede mostrar al usuario tal cual. */
export class UserError extends Error{}

/** Sin sesión válida o cuenta inactiva: hay que volver a iniciar sesión. */
export class SesionError extends UserError{}

export type {Result} from '@/types'

type PgError={code?:string;constraint?:string;message?:string}

/** Traduce un error (de PostgreSQL o de validación) a un mensaje en español para el usuario. */
export function mensajeError(e:unknown):string{
 if(e instanceof UserError)return e.message
 const err=(e??{}) as PgError
 switch(err.code){
  case '23505':{
   const c=err.constraint??''
   if(c==='uq_persona_documento')return 'Ya existe una persona con esta identificación'
   if(c.includes('nombre_usuario'))return 'Ese nombre de usuario ya existe'
   if(c==='pago_id_membresia_key')return 'Esta membresía ya tiene un pago registrado'
   if(c==='plan_nombre_key')return 'Ya existe un plan con ese nombre'
   console.error('Valor duplicado en',c)
   return 'Ya existe un registro con esos datos'
  }
  case '23P01':
   return 'El cliente ya tiene una membresía en ese período'
  case 'P0001': // RAISE EXCEPTION de los triggers
   return err.message??'Operación rechazada por la base de datos'
  case '23514':
   console.error('Restricción CHECK violada:',err.constraint)
   return 'Algún dato no es válido'
  case '22001': case '22007': case '22008': case '22P02': case '23502': case '23503':
   console.error('Dato rechazado por PostgreSQL',err.code,err.constraint??'',err.message)
   return 'Algún dato no es válido'
 }
 console.error(e)
 return 'Ocurrió un error inesperado. Intenta de nuevo.'
}
