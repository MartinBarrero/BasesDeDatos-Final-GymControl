import {unwrap} from '@/lib/session'
import {listarPagos} from '@/server/pagos'
import {PagosView} from './vista'

export default async function PagosPage(){
 return <PagosView pagos={unwrap(await listarPagos())}/>
}
