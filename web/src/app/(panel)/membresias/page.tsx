import {unwrap} from '@/lib/session'
import {listarClientes} from '@/server/clientes'
import {listarMembresias} from '@/server/membresias'
import {MembresiasView} from './vista'

export default async function MembresiasPage(){
 const [membresias,socios]=await Promise.all([listarMembresias().then(unwrap),listarClientes().then(unwrap)])
 return <MembresiasView membresias={membresias} socios={socios}/>
}
