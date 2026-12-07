import {unwrap} from '@/lib/session'
import {listarClientes} from '@/server/clientes'
import {ClientesView} from './vista'

export default async function ClientesPage(){
 return <ClientesView socios={unwrap(await listarClientes())}/>
}
