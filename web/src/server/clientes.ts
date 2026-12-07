'use server'
import {ASISTENCIA_COLS,MEMBRESIA_COLS,SOCIO_COLS,entero,fecha,insertarPersona,revalidar,socioPorDocumento,validarPersona} from '@/lib/consultas'
import {query,transaction} from '@/lib/db'
import {UserError} from '@/lib/errors'
import {TODOS,ejecutar} from '@/lib/session'
import type {Asistencia,Membresia,Socio} from '@/types'

export async function listarClientes(){
 return ejecutar(TODOS,()=>query<Socio>(`SELECT ${SOCIO_COLS} FROM v_socio ORDER BY apellidos, nombres`))
}

/** Ficha del cliente: datos, historial de membresías y últimas 5 asistencias. */
export async function obtenerCliente(id:number){
 return ejecutar(TODOS,async()=>{
  const idSocio=entero(id,'cliente')
  const [socio]=await query<Socio>(`SELECT ${SOCIO_COLS} FROM v_socio WHERE id_persona = $1`,[idSocio])
  if(!socio)return null
  const [membresias,asistencias]=await Promise.all([
   query<Membresia>(`SELECT ${MEMBRESIA_COLS} FROM v_membresia WHERE id_socio = $1 ORDER BY fecha_inicio DESC`,[idSocio]),
   query<Asistencia>(`SELECT ${ASISTENCIA_COLS} FROM v_asistencia WHERE id_socio = $1 ORDER BY fecha_hora_entrada DESC LIMIT 5`,[idSocio]),
  ])
  return {socio,membresias,asistencias}
 })
}

/** Búsqueda por número de documento (formularios de membresía y pago). */
export async function buscarClientePorDocumento(documento:string){
 return ejecutar(TODOS,()=>socioPorDocumento(documento))
}

/** RF-01: crear cliente = persona + teléfonos + socio en UNA transacción. */
export async function crearCliente(datos:{persona:unknown;fecha_inscripcion:string;autoriza_datos:boolean}){
 return ejecutar(TODOS,async()=>{
  const persona=validarPersona(datos?.persona)
  const inscripcion=fecha(datos?.fecha_inscripcion,'fecha de inscripción')
  if(datos?.autoriza_datos!==true)throw new UserError('Debes autorizar el tratamiento de datos personales')
  await transaction(async client=>{
   const id=await insertarPersona(client,persona)
   await client.query(`INSERT INTO socio (id_persona, fecha_inscripcion, autoriza_datos) VALUES ($1, $2, $3)`,[id,inscripcion,true])
  })
  revalidar('/clientes')
  return null
 })
}
