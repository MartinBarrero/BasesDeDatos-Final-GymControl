'use client'
import {primary} from '@/components/ui'

export default function PanelError({reset}:{error:Error;reset:()=>void}){
 return <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-red-800"><h1 className="text-xl font-bold">No se pudieron cargar los datos</h1><p className="mt-2 text-sm">Verifica que PostgreSQL esté en ejecución y vuelve a intentarlo.</p><button className={`${primary} mt-4`} onClick={reset}>Reintentar</button></div>
}
