'use server'
import {asistenciasDeHoy,entero,revalidar,socioPorDocumento,verificarAcceso} from '@/lib/consultas'
import {query} from '@/lib/db'
import {UserError} from '@/lib/errors'
import {TODOS,ejecutar} from '@/lib/session'

export async function listarAsistenciasHoy(){
 return ejecutar(TODOS,asistenciasDeHoy)
}

/** Busca al cliente por documento y verifica si puede entrar hoy (RF-05.2). El motivo se muestra antes de registrar. */
export async function buscarParaAsistencia(documento:string){
 return ejecutar(TODOS,async()=>{
  const socio=await socioPorDocumento(documento)
  return {socio,...await verificarAcceso(socio)}
 })
}

/**
 * RF-05: registra la entrada. Repite la verificación en el servidor (no se confía en la búsqueda previa);
 * id_usuario sale de la sesión (RN-06) y el trigger valida pago y asistencia abierta.
 */
export async function registrarEntrada(documento:string){
 return ejecutar(TODOS,async s=>{
  const socio=await socioPorDocumento(documento)
  const {membresia,motivo}=await verificarAcceso(socio)
  if(motivo||!membresia)throw new UserError(motivo||'El cliente no tiene membresía')
  const [fila]=await query<{hora:string}>(`INSERT INTO asistencia (id_membresia, id_usuario) VALUES ($1, $2)
   RETURNING to_char(fecha_hora_entrada, 'HH24:MI:SS') AS hora`,[membresia.id_membresia,s.id_usuario])
  revalidar('/asistencias','/','/clientes/[id]')
  return fila.hora
 })
}

/** Marca la hora de salida de una asistencia abierta. */
export async function registrarSalida(id_membresia:number,fecha_hora_entrada:string){
 return ejecutar(TODOS,async()=>{
  if(typeof fecha_hora_entrada!=='string'||!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(fecha_hora_entrada))throw new UserError('No hay una asistencia abierta')
  const filas=await query(`UPDATE asistencia SET hora_salida = LOCALTIME(0)
   WHERE id_membresia = $1 AND fecha_hora_entrada = $2 AND hora_salida IS NULL RETURNING id_membresia`,
   [entero(id_membresia,'membresía'),fecha_hora_entrada])
  if(!filas.length)throw new UserError('No hay una asistencia abierta')
  revalidar('/asistencias','/','/clientes/[id]')
  return null
 })
}
