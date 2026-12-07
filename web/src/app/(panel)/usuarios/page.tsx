import {redirect} from 'next/navigation'
import {sesionActual,unwrap} from '@/lib/session'
import {listarUsuarios} from '@/server/usuarios'
import {UsuariosView} from './vista'

// Solo administrador: si otra persona escribe /usuarios en la barra de direcciones vuelve al inicio.
// (proxy.ts ya la desvía según el rol de la cookie; aquí se confirma con el rol actual de la base.)
export default async function UsuariosPage(){
 const session=await sesionActual()
 if(session.rol!=='administrador')redirect('/')
 return <UsuariosView usuarios={unwrap(await listarUsuarios())}/>
}
