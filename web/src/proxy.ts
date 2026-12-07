// En Next.js 16 el antiguo middleware.ts se llama proxy.ts (misma función).
// Redirige a /login si no hay sesión válida y aleja de /usuarios a quien no es administrador. Cada server action vuelve a verificar el rol (requireRole).
import {NextResponse,type NextRequest} from 'next/server'
import {SESSION_COOKIE,verifySession} from '@/lib/session-token'

export async function proxy(request:NextRequest){
 const session=await verifySession(request.cookies.get(SESSION_COOKIE)?.value)
 const {pathname}=request.nextUrl
 // /login siempre es accesible (si una cuenta se desactiva con la sesión abierta, el layout la envía aquí).
 if(pathname==='/login')return NextResponse.next()
 if(!session){
  const res=NextResponse.redirect(new URL('/login',request.url))
  res.cookies.delete(SESSION_COOKIE)
  return res
 }
 // Usuarios = solo administrador (RF-06). La página y cada server action lo vuelven a verificar contra la base.
 if((pathname==='/usuarios'||pathname.startsWith('/usuarios/'))&&session.rol!=='administrador'){
  return NextResponse.redirect(new URL('/',request.url))
 }
 return NextResponse.next()
}

export const config={
 matcher:['/((?!_next/static|_next/image|icon.png|favicon.ico).*)'],
}
