// Utilidades de presentación (solo interfaz; ningún cálculo de negocio se guarda con esto).
export const today=()=>new Date().toLocaleDateString('sv-SE')
export function plus(date:string,days:number){const d=new Date(date+'T12:00:00');d.setDate(d.getDate()+days);return d.toLocaleDateString('sv-SE')}
export const dateLabel=(s:string)=>s.slice(0,10).split('-').reverse().join('/')
