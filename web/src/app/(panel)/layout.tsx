import {redirect,unstable_rethrow} from 'next/navigation'
import {PanelShell} from '@/components/panel-shell'
import {sesionActual,type Session} from '@/lib/session'

// Layout compartido: menú lateral + barra superior. Exige sesión válida y cuenta activa (rol leído de la base).
export default async function PanelLayout({children}:LayoutProps<'/'>){
 let user:Session
 try{user=await sesionActual()}
 catch(e){unstable_rethrow(e);redirect('/login')}
 return <PanelShell user={user}>{children}</PanelShell>
}
