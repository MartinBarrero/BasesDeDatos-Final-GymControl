'use server'
import {MEMBRESIA_COLS,PAGO_COLS,entero,fecha,revalidar,socioPorDocumento,unoDe} from '@/lib/consultas'
import {query} from '@/lib/db'
import {UserError} from '@/lib/errors'
import {TODOS,ejecutar} from '@/lib/session'
import type {Membresia,MetodoPago,Pago} from '@/types'

const METODOS:readonly MetodoPago[]=['efectivo','tarjeta','transferencia']

export async function listarPagos(){
 return ejecutar(TODOS,()=>query<Pago>(`SELECT ${PAGO_COLS} FROM v_pago ORDER BY fecha DESC, id_pago DESC`))
}

/** Cliente por documento y sus membresías pendientes de pago. */
export async function buscarPendientes(documento:string){
 return ejecutar(TODOS,async()=>{
  const socio=await socioPorDocumento(documento)
  const pendientes=await query<Membresia>(`SELECT ${MEMBRESIA_COLS} FROM v_membresia
   WHERE id_socio = $1 AND estado_pago = 'pendiente' ORDER BY fecha_inicio`,[socio.id_persona])
  return {socio,pendientes}
 })
}

/**
 * RF-04: pago completo. El monto se toma de membresia.valor_pactado dentro del mismo INSERT
 * (no se calcula en el backend) e id_usuario sale de la sesión (RN-06).
 */
export async function registrarPago(id_membresia:number,fecha_pago:string,metodo:MetodoPago){
 return ejecutar(TODOS,async s=>{
  const idMembresia=entero(id_membresia,'membresía')
  // RF-04.2: un único pago por membresía. Se avisa antes de intentar el INSERT; el trigger y la
  // restricción UNIQUE (pago_id_membresia_key) siguen siendo la última defensa ante pagos simultáneos.
  const [actual]=await query<{estado_pago:string}>(`SELECT estado_pago FROM membresia WHERE id_membresia = $1`,[idMembresia])
  if(!actual)throw new UserError('Selecciona una membresía')
  if(actual.estado_pago==='pagado')throw new UserError('Esta membresía ya tiene un pago registrado')
  const filas=await query(`INSERT INTO pago (id_membresia, id_usuario, fecha, monto, metodo)
   SELECT id_membresia, $2, $3, valor_pactado, $4 FROM membresia WHERE id_membresia = $1
   RETURNING id_pago`,[idMembresia,s.id_usuario,fecha(fecha_pago,'fecha'),unoDe(metodo,METODOS,'método de pago')])
  if(!filas.length)throw new UserError('Selecciona una membresía')
  revalidar('/pagos','/membresias','/','/clientes/[id]')
  return null
 })
}
