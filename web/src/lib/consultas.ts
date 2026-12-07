import 'server-only'
import {revalidatePath} from 'next/cache'
import type {PoolClient} from 'pg'
import {query} from './db'
import {UserError} from './errors'
import type {Asistencia,DatosPersonales,Membresia,Socio,TipoDocumento} from '@/types'

// ---- Columnas que se leen de cada vista (mismos nombres que en sql/03_vistas.sql) ----
export const SOCIO_COLS=`id_persona, tipo_documento, numero_documento, nombres, apellidos, correo,
 fecha_nacimiento, calle, ciudad, COALESCE(string_to_array(telefonos, ', '), '{}') AS telefonos,
 edad, fecha_inscripcion, estado, autoriza_datos`
export const MEMBRESIA_COLS=`id_membresia, id_socio, id_plan, fecha_inicio, fecha_vencimiento, valor_pactado,
 estado_pago, estado_vigencia, plan_nombre, socio_nombre, numero_documento`
export const ASISTENCIA_COLS=`id_membresia, fecha_hora_entrada, hora_salida, id_usuario, socio_nombre,
 numero_documento, plan_nombre, registrado_por`
export const PAGO_COLS=`id_pago, id_membresia, id_usuario, fecha, monto, metodo, socio_nombre, plan_nombre, registrado_por`
export const PLAN_COLS=`id_plan, nombre, COALESCE(descripcion, '') AS descripcion, duracion_dias, precio, activo`

// ---- Validación de entradas (las server actions reciben datos del navegador) ----
export function texto(v:unknown,campo:string,max=255):string{
 if(typeof v!=='string'||!v.trim())throw new UserError(`Falta el campo: ${campo}`)
 const t=v.trim()
 if(t.length>max)throw new UserError(`El campo ${campo} es demasiado largo`)
 return t
}
export function entero(v:unknown,campo='identificador'):number{
 const n=typeof v==='string'?Number(v):v
 if(typeof n!=='number'||!Number.isInteger(n)||n<=0)throw new UserError(`El ${campo} no es válido`)
 return n
}
export function fecha(v:unknown,campo:string):string{
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v))throw new UserError(`La ${campo} no es válida`)
 return v
}
export function unoDe<T extends string>(v:unknown,opciones:readonly T[],campo:string):T{
 if(typeof v!=='string'||!opciones.includes(v as T))throw new UserError(`El ${campo} no es válido`)
 return v as T
}

const TIPOS:readonly TipoDocumento[]=['CC','TI','CE','PAS']
export function validarPersona(v:unknown):DatosPersonales{
 const p=(v??{}) as Record<string,unknown>
 const telefonos=Array.isArray(p.telefonos)?p.telefonos.map(t=>typeof t==='string'?t.trim():''):[]
 if(!telefonos.length||telefonos.some(t=>!t))throw new UserError('Completa todos los datos personales')
 try{
  return {
   tipo_documento:unoDe(p.tipo_documento,TIPOS,'tipo de documento'),
   numero_documento:texto(p.numero_documento,'número de documento',20),
   nombres:texto(p.nombres,'nombres',60),
   apellidos:texto(p.apellidos,'apellidos',60),
   correo:texto(p.correo,'correo',120),
   fecha_nacimiento:fecha(p.fecha_nacimiento,'fecha de nacimiento'),
   calle:texto(p.calle,'calle',120),
   ciudad:texto(p.ciudad,'ciudad',60),
   telefonos:[...new Set(telefonos)],
  }
 }catch{
  throw new UserError('Completa todos los datos personales')
 }
}

/** Inserta persona + teléfonos dentro de una transacción abierta y devuelve id_persona. */
export async function insertarPersona(client:PoolClient,p:DatosPersonales):Promise<number>{
 const {rows}=await client.query<{id_persona:number}>(
  `INSERT INTO persona (tipo_documento, numero_documento, nombres, apellidos, correo, fecha_nacimiento, calle, ciudad)
   VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id_persona`,
  [p.tipo_documento,p.numero_documento,p.nombres,p.apellidos,p.correo,p.fecha_nacimiento,p.calle,p.ciudad])
 const id=rows[0].id_persona
 for(const t of p.telefonos)await client.query(`INSERT INTO persona_telefono (id_persona, telefono) VALUES ($1, $2)`,[id,t])
 return id
}

// ---- Consultas reutilizadas por varios módulos ----
export async function socioPorDocumento(doc:unknown):Promise<Socio>{
 const numero=texto(doc,'documento del cliente',20)
 const [socio]=await query<Socio>(`SELECT ${SOCIO_COLS} FROM v_socio WHERE numero_documento = $1 ORDER BY id_persona LIMIT 1`,[numero])
 if(!socio)throw new UserError('No se encontró un cliente con ese documento')
 return socio
}

export type Acceso={membresia:Membresia|null;motivo:string}

/**
 * RF-05.2: decide si el socio puede registrar entrada hoy y, si no, por qué.
 * Trae la membresía que cubre hoy (por RN-02 hay como máximo una) o, si no hay, la más reciente por fecha_inicio.
 * Orden de los motivos: socio inactivo → sin membresías → vencida → futura. Con membresía vigente, motivo = ''
 * y el resto (pendiente de pago, asistencia abierta) lo decide el trigger al insertar.
 */
export async function verificarAcceso(socio:Socio):Promise<Acceso>{
 const [fila]=await query<Membresia&{inicio_txt:string;vence_txt:string}>(`SELECT ${MEMBRESIA_COLS},
   to_char(fecha_inicio, 'DD/MM/YYYY') AS inicio_txt, to_char(fecha_vencimiento, 'DD/MM/YYYY') AS vence_txt
  FROM v_membresia WHERE id_socio = $1
  ORDER BY (current_date BETWEEN fecha_inicio AND fecha_vencimiento) DESC, fecha_inicio DESC
  LIMIT 1`,[socio.id_persona])
 const {inicio_txt,vence_txt,...m}=fila??{}
 const membresia=fila?m as Membresia:null
 if(socio.estado!=='activo')return {membresia,motivo:'El cliente está inactivo'}
 if(!membresia)return {membresia,motivo:'El cliente no tiene membresía'}
 if(membresia.estado_vigencia==='vencida')return {membresia,motivo:`La membresía venció el ${vence_txt}`}
 if(membresia.estado_vigencia==='futura')return {membresia,motivo:`La membresía aún no ha iniciado (inicia el ${inicio_txt})`}
 return {membresia,motivo:''}
}

export function asistenciasDeHoy(){
 return query<Asistencia>(`SELECT ${ASISTENCIA_COLS} FROM v_asistencia
  WHERE fecha_hora_entrada::date = current_date ORDER BY fecha_hora_entrada DESC`)
}

/** revalidatePath de las rutas afectadas; '/clientes/[id]' refresca todas las fichas de cliente. */
export function revalidar(...rutas:string[]){
 for(const r of rutas){
  if(r.includes('['))revalidatePath(r,'page')
  else revalidatePath(r)
 }
}
