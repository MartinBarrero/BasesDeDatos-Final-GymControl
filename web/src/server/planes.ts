'use server'
import {PLAN_COLS,entero,revalidar,texto} from '@/lib/consultas'
import {query} from '@/lib/db'
import {UserError} from '@/lib/errors'
import {ADMIN,TODOS,ejecutar} from '@/lib/session'
import type {Plan} from '@/types'

/** Lectura permitida a ambos roles (recepcionista: solo lectura). */
export async function listarPlanes(){
 return ejecutar(TODOS,()=>query<Plan>(`SELECT ${PLAN_COLS} FROM plan ORDER BY id_plan`))
}

/** Crea (sin id) o edita un plan. Solo administrador. */
export async function guardarPlan(datos:{nombre:string;descripcion:string;duracion_dias:number;precio:number},id?:number){
 return ejecutar(ADMIN,async()=>{
  let nombre:string,descripcion:string
  try{nombre=texto(datos?.nombre,'nombre',60);descripcion=texto(datos?.descripcion,'descripción',255)}
  catch{throw new UserError('Ingresa un nombre, descripción, duración y precio válidos')}
  const duracion=datos?.duracion_dias,precio=datos?.precio
  if(!Number.isInteger(duracion)||duracion<1||typeof precio!=='number'||!Number.isFinite(precio)||precio<1)
   throw new UserError('Ingresa un nombre, descripción, duración y precio válidos')
  if(id===undefined){
   await query(`INSERT INTO plan (nombre, descripcion, duracion_dias, precio) VALUES ($1, $2, $3, $4)`,[nombre,descripcion,duracion,precio])
  }else{
   const filas=await query(`UPDATE plan SET nombre = $1, descripcion = $2, duracion_dias = $3, precio = $4
    WHERE id_plan = $5 RETURNING id_plan`,[nombre,descripcion,duracion,precio,entero(id,'plan')])
   if(!filas.length)throw new UserError('Plan no encontrado')
  }
  // El nombre del plan aparece en membresías, pagos, asistencias y fichas de cliente.
  revalidar('/planes','/membresias','/pagos','/asistencias','/','/clientes/[id]')
  return null
 })
}

/** Activa o desactiva un plan (RF-02.2: no afecta membresías ya contratadas). Solo administrador. */
export async function cambiarEstadoPlan(id:number){
 return ejecutar(ADMIN,async()=>{
  const filas=await query(`UPDATE plan SET activo = NOT activo WHERE id_plan = $1 RETURNING id_plan`,[entero(id,'plan')])
  if(!filas.length)throw new UserError('Plan no encontrado')
  revalidar('/planes')
  return null
 })
}
