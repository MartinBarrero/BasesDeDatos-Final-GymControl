'use server'
import {MEMBRESIA_COLS,PLAN_COLS,entero,fecha,revalidar} from '@/lib/consultas'
import {query} from '@/lib/db'
import {TODOS,ejecutar} from '@/lib/session'
import type {Membresia,Plan} from '@/types'

export async function listarMembresias(){
 return ejecutar(TODOS,()=>query<Membresia>(`SELECT ${MEMBRESIA_COLS} FROM v_membresia ORDER BY fecha_inicio DESC, id_membresia DESC`))
}

/** Datos del formulario: planes activos y fecha de inicio sugerida (día siguiente al último vencimiento, o hoy). */
export async function datosNuevaMembresia(id_socio?:number){
 return ejecutar(TODOS,async()=>{
  const [planes,[sugerida]]=await Promise.all([
   query<Plan>(`SELECT ${PLAN_COLS} FROM plan WHERE activo ORDER BY id_plan`),
   query<{fecha:string}>(`SELECT GREATEST(current_date, COALESCE(max(fecha_vencimiento) + 1, current_date)) AS fecha
    FROM membresia WHERE id_socio = $1`,[id_socio===undefined?null:entero(id_socio,'cliente')]),
  ])
  return {planes,fecha_sugerida:sugerida.fecha}
 })
}

/** RF-03: solo se envían id_socio, id_plan y fecha_inicio; el trigger calcula vencimiento, valor y estado de pago. */
export async function crearMembresia(id_socio:number,id_plan:number,fecha_inicio:string){
 return ejecutar(TODOS,async()=>{
  await query(`INSERT INTO membresia (id_socio, id_plan, fecha_inicio) VALUES ($1, $2, $3)`,
   [entero(id_socio,'cliente'),entero(id_plan,'plan'),fecha(fecha_inicio,'fecha de inicio')])
  revalidar('/membresias','/','/clientes/[id]')
  return null
 })
}
