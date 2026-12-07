// Firma y verificación del token de sesión (JWT HS256 con jose). Se usa en proxy.ts y en el servidor.
import {SignJWT,jwtVerify} from 'jose'

export type Rol='administrador'|'recepcionista'
export type Session={id_usuario:number;nombre_usuario:string;rol:Rol}

export const SESSION_COOKIE='gym_session'
export const SESSION_SECONDS=8*60*60 // 8 horas

function secret(){
 const s=process.env.SESSION_SECRET
 if(!s||s.length<32)throw new Error('Falta SESSION_SECRET en .env.local (mínimo 32 caracteres)')
 return new TextEncoder().encode(s)
}

export async function signSession(s:Session){
 return new SignJWT({...s}).setProtectedHeader({alg:'HS256'}).setIssuedAt().setExpirationTime(`${SESSION_SECONDS}s`).sign(secret())
}

export async function verifySession(token:string|undefined):Promise<Session|null>{
 if(!token)return null
 try{
  const {payload}=await jwtVerify(token,secret(),{algorithms:['HS256']})
  const {id_usuario,nombre_usuario,rol}=payload as Partial<Session>
  if(typeof id_usuario!=='number'||typeof nombre_usuario!=='string'||(rol!=='administrador'&&rol!=='recepcionista'))return null
  return {id_usuario,nombre_usuario,rol}
 }catch{
  return null
 }
}
