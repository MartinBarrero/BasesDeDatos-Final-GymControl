import {unwrap} from '@/lib/session'
import {listarPlanes} from '@/server/planes'
import {PlanesView} from './vista'

export default async function PlanesPage(){
 return <PlanesView planes={unwrap(await listarPlanes())}/>
}
