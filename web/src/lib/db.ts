import 'server-only'
import {Pool,types,type PoolClient} from 'pg'

// Fechas y horas se devuelven tal cual las guarda PostgreSQL (texto), sin conversión de zona horaria.
types.setTypeParser(1082,(v:string)=>v) // DATE        -> 'YYYY-MM-DD'
types.setTypeParser(1114,(v:string)=>v) // TIMESTAMP   -> 'YYYY-MM-DD HH:MM:SS'
types.setTypeParser(1083,(v:string)=>v) // TIME        -> 'HH:MM:SS'
types.setTypeParser(1700,(v:string)=>Number(v)) // NUMERIC -> number

// Un solo Pool por proceso (en desarrollo el recargado en caliente reevaluaría el módulo).
const g=globalThis as unknown as {gymPool?:Pool}
export const pool=g.gymPool??new Pool({connectionString:process.env.DATABASE_URL,max:10})
if(process.env.NODE_ENV!=='production')g.gymPool=pool

/** Ejecuta una consulta parametrizada ($1, $2…) y devuelve las filas. */
export async function query<T>(text:string,params:unknown[]=[]):Promise<T[]>{
 const r=await pool.query(text,params)
 return r.rows as T[]
}

/** Ejecuta varias consultas en UNA transacción (BEGIN/COMMIT, ROLLBACK si algo falla). */
export async function transaction<T>(fn:(client:PoolClient)=>Promise<T>):Promise<T>{
 const client=await pool.connect()
 try{
  await client.query('BEGIN')
  const result=await fn(client)
  await client.query('COMMIT')
  return result
 }catch(e){
  await client.query('ROLLBACK')
  throw e
 }finally{
  client.release()
 }
}
