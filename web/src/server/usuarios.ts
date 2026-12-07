'use server'
import bcrypt from 'bcryptjs'
import {entero,fecha,insertarPersona,revalidar,texto,unoDe,validarPersona} from '@/lib/consultas'
import {query,transaction} from '@/lib/db'
import {UserError} from '@/lib/errors'
import {ADMIN,ejecutar,type Rol} from '@/lib/session'
import type {Usuario} from '@/types'

const ROLES:readonly Rol[]=['administrador','recepcionista']

/** Solo administrador. Nunca se lee contrasena_hash. */
export async function listarUsuarios(){
 return ejecutar(ADMIN,()=>query<Usuario>(`SELECT cu.id_usuario, cu.nombre_usuario, cu.estado, cu.rol, cu.id_persona,
   vp.nombres || ' ' || vp.apellidos AS empleado, e.fecha_contratacion
  FROM cuenta_usuario cu
  JOIN empleado e   ON e.id_persona = cu.id_persona
  JOIN v_persona vp ON vp.id_persona = cu.id_persona
  ORDER BY cu.id_usuario`))
}

/** Crear usuario = persona + teléfonos + empleado + cuenta_usuario en UNA transacción. Contraseña con bcrypt (costo 10). */
export async function crearUsuario(datos:{persona:unknown;fecha_contratacion:string;nombre_usuario:string;clave:string;confirmacion:string;rol:Rol}){
 return ejecutar(ADMIN,async()=>{
  const persona=validarPersona(datos?.persona)
  const contratacion=fecha(datos?.fecha_contratacion,'fecha de contratación')
  const clave=datos?.clave
  if(typeof datos?.nombre_usuario!=='string'||!datos.nombre_usuario.trim()||typeof clave!=='string'||clave.length<8)
   throw new UserError('Ingresa un usuario y una contraseña de al menos 8 caracteres')
  if(clave!==datos.confirmacion)throw new UserError('Las contraseñas no coinciden')
  const usuario=texto(datos.nombre_usuario,'nombre de usuario',40)
  const rol=unoDe(datos?.rol,ROLES,'rol')
  const hash=await bcrypt.hash(clave,10)
  await transaction(async client=>{
   const id=await insertarPersona(client,persona)
   await client.query(`INSERT INTO empleado (id_persona, fecha_contratacion) VALUES ($1, $2)`,[id,contratacion])
   await client.query(`INSERT INTO cuenta_usuario (nombre_usuario, contrasena_hash, rol, id_persona) VALUES ($1, $2, $3, $4)`,[usuario,hash,rol,id])
  })
  revalidar('/usuarios')
  return null
 })
}

/** Activa o desactiva una cuenta. Un administrador no puede desactivar su propia cuenta. */
export async function cambiarEstadoUsuario(id_usuario:number){
 return ejecutar(ADMIN,async s=>{
  const id=entero(id_usuario,'usuario')
  if(id===s.id_usuario)throw new UserError('No puedes desactivar tu propia cuenta')
  const filas=await query(`UPDATE cuenta_usuario SET estado = CASE WHEN estado = 'activa' THEN 'inactiva' ELSE 'activa' END
   WHERE id_usuario = $1 RETURNING id_usuario`,[id])
  if(!filas.length)throw new UserError('Usuario no encontrado')
  revalidar('/usuarios')
  return null
 })
}
