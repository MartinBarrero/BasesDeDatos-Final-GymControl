import {unwrap} from '@/lib/session'
import {listarAsistenciasHoy} from '@/server/asistencias'
import {AsistenciasView} from './vista'

export default async function AsistenciasPage(){
 return <AsistenciasView visits={unwrap(await listarAsistenciasHoy())}/>
}
