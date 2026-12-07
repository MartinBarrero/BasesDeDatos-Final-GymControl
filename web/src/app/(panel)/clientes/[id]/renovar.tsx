'use client'
import {usePanel} from '@/components/panel-context'
import {AddButton} from '@/components/ui'
import type {Socio} from '@/types'

export function RenovarButton({socio}:{socio:Socio}){
 const {open}=usePanel()
 return <AddButton label="Renovar membresía" onClick={()=>open({kind:'membresia',socio})}/>
}
