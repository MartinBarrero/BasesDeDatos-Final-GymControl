'use server'
import {asistenciasDeHoy} from '@/lib/consultas'
import {query} from '@/lib/db'
import {TODOS,ejecutar} from '@/lib/session'

/** Tarjetas de resumen y asistencias de hoy. */
export async function obtenerResumen(){
 return ejecutar(TODOS,async()=>{
  const [[conteos],visitas]=await Promise.all([
   query<{asistencias_hoy:number;vigentes:number;pendientes:number}>(`SELECT
     (SELECT count(*)::int FROM v_asistencia WHERE fecha_hora_entrada::date = current_date) AS asistencias_hoy,
     (SELECT count(*)::int FROM v_membresia WHERE estado_vigencia = 'vigente') AS vigentes,
     (SELECT count(*)::int FROM v_membresia WHERE estado_pago = 'pendiente') AS pendientes`),
   asistenciasDeHoy(),
  ])
  return {...conteos,visitas}
 })
}
