// Pruebas de extremo a extremo de cada módulo contra PostgreSQL real.
// Llama las server actions por HTTP (igual que el navegador, con la cookie de sesión) y verifica en la base con SQL directo.
//
// Uso:  npm run test:modulos        (recrea la base con db:setup y luego ejecuta este archivo)
//   Requiere `npm run build` antes: si no se da TEST_URL, levanta el servidor de producción en un puerto libre.
//   TEST_URL=http://localhost:3000 node scripts/prueba-modulos.mjs   → usa un servidor ya iniciado.
// Las pruebas dependen de los datos de sql/04_datos_prueba.sql recién cargados y dejan registros nuevos:
// al terminar ejecuta `npm run db:setup` para dejar la base limpia.
import fs from 'node:fs'
import http from 'node:http'
import {createRequire} from 'node:module'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const WEB=path.join(path.dirname(fileURLToPath(import.meta.url)),'..')
const require=createRequire(path.join(WEB,'package.json'))
process.loadEnvFile(path.join(WEB,'.env.local'))
if(!fs.existsSync(path.join(WEB,'.next','BUILD_ID'))){console.error('Falta el build: ejecuta npm run build antes.');process.exit(1)}

let BASE=process.env.TEST_URL,server
if(!BASE){
 // Puerto libre; Next necesita conocerlo para seguir sus propias redirecciones (redirect() en server actions).
 const port=await new Promise(r=>{const t=http.createServer().listen(0,()=>{const p=t.address().port;t.close(()=>r(p))})})
 const next=require('next')
 const app=(next.default??next)({dev:false,dir:WEB,hostname:'localhost',port})
 await app.prepare()
 const handle=app.getRequestHandler()
 server=http.createServer((req,res)=>handle(req,res))
 await new Promise(r=>server.listen(port,r))
 BASE=`http://localhost:${port}`
}
console.log('Probando contra',BASE)
const pg=require('pg')
const db=new pg.Client({connectionString:process.env.DATABASE_URL});await db.connect()
const sql=async(q,p=[])=>(await db.query(q,p)).rows
const manifest=require(path.join(WEB,'.next/server/server-reference-manifest.json'))
const ids=Object.fromEntries(Object.entries(manifest.node).map(([id,v])=>[v.exportedName,id]))

let fallos=0,total=0
function check(nombre,cond,detalle=''){total++;if(cond)console.log('  ✔',nombre);else{fallos++;console.log('  ✘',nombre,detalle)}}
async function cerrar(code){await db.end();server?.close();process.exit(code)}
const sleep=ms=>new Promise(r=>setTimeout(r,ms))

async function action(nombre,args,cookie='',ruta='/'){
 const res=await fetch(BASE+ruta,{method:'POST',redirect:'manual',headers:{'Next-Action':ids[nombre],'Content-Type':'text/plain;charset=UTF-8',Accept:'text/x-component',Origin:BASE,...(cookie?{Cookie:cookie}:{})},body:JSON.stringify(args)})
 const text=await res.text()
 const linea=text.split('\n').find(l=>l.startsWith('1:'))
 const setCookie=res.headers.get('set-cookie')
 let result=null;try{result=JSON.parse(linea.slice(2))}catch{result={raw:text.slice(0,300),status:res.status}}
 return {result,setCookie}
}
async function page(ruta,cookie=''){
 const res=await fetch(BASE+ruta,{redirect:'manual',headers:cookie?{Cookie:cookie}:{}})
 return {status:res.status,location:res.headers.get('location'),html:await res.text()}
}
const cookieDe=sc=>sc?.split(';')[0]??''
const err=r=>r.result?.ok===false?r.result.error:JSON.stringify(r.result)

console.log('\n== Autenticación ==')
let r=await action('iniciarSesion',['admin','mala'],'','/login')
check('contraseña incorrecta rechazada',r.result.ok===false&&r.result.error==='Credenciales no válidas',err(r))
r=await action('iniciarSesion',['admin','Admin123*'],'','/login')
const ADMIN=cookieDe(r.setCookie)
check('login admin',r.result.ok===true&&ADMIN.startsWith('gym_session='),err(r))
check('cookie httpOnly 8h',/HttpOnly/i.test(r.setCookie)&&/Max-Age=28800/.test(r.setCookie),r.setCookie)
r=await action('iniciarSesion',['recepcion','Recep123*'],'','/login')
const RECEP=cookieDe(r.setCookie)
check('login recepcion',r.result.ok===true&&!!RECEP,err(r))
let p=await page('/clientes')
check('sin sesión → redirige a /login',p.status===307&&p.location?.endsWith('/login'),`${p.status} ${p.location}`)
p=await page('/clientes','gym_session=token.falso.xx')
check('cookie alterada → redirige a /login',p.status===307,String(p.status))
r=await action('listarClientes',[],'','/clientes')
check('server action sin sesión rechazada (el proxy responde 307 a /login)',r.result.ok===false||r.result.status===307,err(r))

console.log('\n== Páginas (lectura desde PostgreSQL) ==')
for(const [ruta,texto] of [['/','Asistencias de hoy'],['/clientes','Camila'],['/clientes/3','Herrera Ospina'],['/planes','Trimestral'],['/membresias','Valentina'],['/pagos','transferencia'],['/asistencias','Buscar cliente'],['/usuarios','recepcion']]){
 p=await page(ruta,ADMIN)
 check(`GET ${ruta} (admin) muestra "${texto}"`,p.status===200&&p.html.includes(texto),String(p.status))
}
p=await page('/usuarios',RECEP)
check('GET /usuarios (recepcionista escribe la URL) → redirige a /',p.status===307&&new URL(p.location,BASE).pathname==='/',`${p.status} ${p.location}`)
p=await page('/',RECEP)
check('menú de la recepcionista sin "Usuarios"',p.status===200&&!p.html.includes('href="/usuarios"'))
p=await page('/',ADMIN)
check('menú del administrador con "Usuarios"',p.html.includes('href="/usuarios"'))
p=await page('/planes',RECEP)
check('Planes (recepcionista) en solo lectura: sin botones Editar/Nuevo plan',p.html.includes('Solo lectura')&&!p.html.includes('>Editar<')&&!p.html.includes('Nuevo plan'))
p=await page('/planes',ADMIN)
check('Planes (administrador) con botones Editar/Nuevo plan',p.html.includes('>Editar<')&&p.html.includes('Nuevo plan'))
p=await page('/clientes/9999',ADMIN)
check('GET /clientes/9999 → cliente no encontrado',p.html.includes('Cliente no encontrado'))

console.log('\n== Inicio ==')
r=await action('obtenerResumen',[],ADMIN)
const [esperado]=await sql(`SELECT (SELECT count(*)::int FROM v_asistencia WHERE fecha_hora_entrada::date=current_date) a,(SELECT count(*)::int FROM v_membresia WHERE estado_vigencia='vigente') v,(SELECT count(*)::int FROM v_membresia WHERE estado_pago='pendiente') p`)
check('conteos coinciden con la base',r.result.ok&&r.result.data.asistencias_hoy===esperado.a&&r.result.data.vigentes===esperado.v&&r.result.data.pendientes===esperado.p,JSON.stringify([r.result.data,esperado]))

console.log('\n== Clientes ==')
r=await action('listarClientes',[],RECEP,'/clientes')
check('listar (recepcionista): 8 socios, teléfonos como arreglo',r.result.ok&&r.result.data.length===8&&Array.isArray(r.result.data[0].telefonos),err(r))
const camila=r.result.data.find(s=>s.numero_documento==='1088000003')
check('Camila tiene 2 teléfonos y edad numérica',camila?.telefonos.length===2&&typeof camila.edad==='number',JSON.stringify(camila))
r=await action('obtenerCliente',[3],ADMIN,'/clientes/3')
check('ficha: 2 membresías y asistencias',r.result.ok&&r.result.data.membresias.length===2&&r.result.data.asistencias.length===4,err(r))
const persona={tipo_documento:'CC',numero_documento:'1099999001',nombres:'Prueba',apellidos:'Automática',correo:'prueba@mail.com',fecha_nacimiento:'1995-05-05',calle:'Cl 1 # 2-3',ciudad:'Pereira',telefonos:['3001234567','6061234567']}
r=await action('crearCliente',[{persona,fecha_inscripcion:'2026-12-04',autoriza_datos:false}],RECEP,'/clientes')
check('sin autorización de datos → error',r.result.ok===false&&r.result.error.includes('autorizar'),err(r))
r=await action('crearCliente',[{persona:{...persona,telefonos:['abc']},fecha_inscripcion:'2026-12-04',autoriza_datos:true}],RECEP,'/clientes')
check('teléfono inválido → "Algún dato no es válido"',r.result.ok===false&&r.result.error==='Algún dato no es válido',err(r))
check('… y la transacción hizo ROLLBACK (no quedó la persona)',(await sql(`SELECT 1 FROM persona WHERE numero_documento=$1`,[persona.numero_documento])).length===0)
r=await action('crearCliente',[{persona,fecha_inscripcion:'2026-12-04',autoriza_datos:true}],RECEP,'/clientes')
check('crear cliente (persona + 2 teléfonos + socio)',r.result.ok===true,err(r))
const [nuevo]=await sql(`SELECT s.id_persona,(SELECT count(*)::int FROM persona_telefono t WHERE t.id_persona=s.id_persona) tels FROM v_socio s WHERE numero_documento=$1`,[persona.numero_documento])
check('… en la base: socio con 2 teléfonos',nuevo?.tels===2,JSON.stringify(nuevo))
r=await action('crearCliente',[{persona,fecha_inscripcion:'2026-12-04',autoriza_datos:true}],RECEP,'/clientes')
check('documento repetido → mensaje uq_persona_documento',r.result.ok===false&&r.result.error==='Ya existe una persona con esta identificación',err(r))
r=await action('buscarParaAsistencia',['1099999001'],RECEP,'/asistencias')
check('RF-05.2 cliente sin membresías → "El cliente no tiene membresía"',r.result.ok&&r.result.data.motivo==='El cliente no tiene membresía'&&r.result.data.membresia===null,err(r))
r=await action('registrarEntrada',['1099999001'],RECEP,'/asistencias')
check('… y registrarEntrada lo rechaza con el mismo mensaje',r.result.ok===false&&r.result.error==='El cliente no tiene membresía',err(r))
r=await action('buscarClientePorDocumento',['1099999001'],RECEP,'/membresias')
check('buscar por documento',r.result.ok&&r.result.data.id_persona===nuevo.id_persona,err(r))
r=await action('buscarClientePorDocumento',['000'],RECEP,'/membresias')
check('documento inexistente → error',r.result.ok===false&&r.result.error.includes('No se encontró'),err(r))
p=await page('/clientes',ADMIN)
check('GET /clientes ya muestra al cliente nuevo',p.html.includes('Automática'))

console.log('\n== Planes ==')
r=await action('listarPlanes',[],RECEP,'/planes')
check('listar (recepcionista puede leer): 5 planes',r.result.ok&&r.result.data.length===5&&typeof r.result.data[0].precio==='number',err(r))
r=await action('guardarPlan',[{nombre:'Quincenal',descripcion:'15 días',duracion_dias:15,precio:70000}],RECEP,'/planes')
check('recepcionista NO puede crear plan (requireRole)',r.result.ok===false&&r.result.error.includes('permiso'),err(r))
r=await action('guardarPlan',[{nombre:'Quincenal',descripcion:'15 días',duracion_dias:15,precio:70000}],ADMIN,'/planes')
check('admin crea plan',r.result.ok===true,err(r))
r=await action('guardarPlan',[{nombre:'Quincenal',descripcion:'x',duracion_dias:15,precio:70000}],ADMIN,'/planes')
check('nombre repetido → "Ya existe un plan con ese nombre"',r.result.ok===false&&r.result.error==='Ya existe un plan con ese nombre',err(r))
const [quin]=await sql(`SELECT id_plan FROM plan WHERE nombre='Quincenal'`)
r=await action('guardarPlan',[{nombre:'Quincenal',descripcion:'Acceso durante 15 días',duracion_dias:15,precio:75000},quin.id_plan],ADMIN,'/planes')
check('admin edita plan',r.result.ok===true&&Number((await sql(`SELECT precio FROM plan WHERE id_plan=$1`,[quin.id_plan]))[0].precio)===75000,err(r))
r=await action('guardarPlan',[{nombre:'X',descripcion:'x',duracion_dias:0,precio:1}],ADMIN,'/planes')
check('duración 0 → validación',r.result.ok===false&&r.result.error.includes('válidos'),err(r))
r=await action('cambiarEstadoPlan',[4],RECEP,'/planes')
check('recepcionista NO puede desactivar plan',r.result.ok===false,err(r))
r=await action('cambiarEstadoPlan',[4],ADMIN,'/planes')
check('admin desactiva "Pase diario"',r.result.ok&&(await sql(`SELECT activo FROM plan WHERE id_plan=4`))[0].activo===false,err(r))

console.log('\n== Membresías ==')
r=await action('listarMembresias',[],RECEP,'/membresias')
check('listar: 8 membresías con estado_vigencia',r.result.ok&&r.result.data.length===8&&r.result.data.every(m=>m.estado_vigencia),err(r))
r=await action('datosNuevaMembresia',[3],RECEP,'/membresias')
const [venceCamila]=await sql(`SELECT (max(fecha_vencimiento)+1)::text f FROM membresia WHERE id_socio=3`)
check('fecha sugerida = día siguiente al último vencimiento; solo planes activos',r.result.ok&&r.result.data.fecha_sugerida===venceCamila.f&&r.result.data.planes.every(p=>p.activo),err(r))
r=await action('crearMembresia',[nuevo.id_persona,quin.id_plan,(await sql(`SELECT current_date::text d`))[0].d],RECEP,'/membresias')
check('crear membresía (solo id_socio, id_plan, fecha_inicio)',r.result.ok===true,err(r))
const [mNueva]=await sql(`SELECT id_membresia,fecha_vencimiento::text,valor_pactado,estado_pago FROM membresia WHERE id_socio=$1`,[nuevo.id_persona])
check('… el trigger calculó vencimiento (+14 días), valor pactado 75000 y estado pendiente',mNueva&&Number(mNueva.valor_pactado)===75000&&mNueva.estado_pago==='pendiente'&&(await sql(`SELECT ($1::date - current_date) d`,[mNueva.fecha_vencimiento]))[0].d===14,JSON.stringify(mNueva))
r=await action('crearMembresia',[nuevo.id_persona,1,(await sql(`SELECT (current_date+3)::text d`))[0].d],RECEP,'/membresias')
check('traslape → "El cliente ya tiene una membresía en ese período"',r.result.ok===false&&r.result.error==='El cliente ya tiene una membresía en ese período',err(r))
r=await action('crearMembresia',[4,5,'2027-06-01'],RECEP,'/membresias')
check('plan desactivado → mensaje del trigger tal cual',r.result.ok===false&&r.result.error.includes('está desactivado'),err(r))
r=await action('crearMembresia',[10,1,'2027-06-01'],RECEP,'/membresias')
check('cliente inactivo → mensaje del trigger tal cual',r.result.ok===false&&r.result.error.includes('inactivo'),err(r))

console.log('\n== Pagos ==')
r=await action('listarPagos',[],RECEP,'/pagos')
check('listar: 7 pagos con monto numérico',r.result.ok&&r.result.data.length===7&&typeof r.result.data[0].monto==='number',err(r))
r=await action('buscarPendientes',['1099999001'],RECEP,'/pagos')
check('pendientes del cliente nuevo: 1',r.result.ok&&r.result.data.pendientes.length===1,err(r))
r=await action('registrarPago',[mNueva.id_membresia,'2026-12-04','efectivo'],RECEP,'/pagos')
check('registrar pago',r.result.ok===true,err(r))
const [pg1]=await sql(`SELECT p.monto,p.id_usuario,m.estado_pago FROM pago p JOIN membresia m USING(id_membresia) WHERE id_membresia=$1`,[mNueva.id_membresia])
check('… monto = valor pactado, id_usuario de la sesión (recepcion=2), membresía pagada',Number(pg1?.monto)===75000&&pg1.id_usuario===2&&pg1.estado_pago==='pagado',JSON.stringify(pg1))
r=await action('registrarPago',[mNueva.id_membresia,'2026-12-04','efectivo'],ADMIN,'/pagos')
check('segundo pago → "Esta membresía ya tiene un pago registrado"',r.result.ok===false&&r.result.error==='Esta membresía ya tiene un pago registrado',err(r))
r=await action('registrarPago',[mNueva.id_membresia,'2026-12-04','bitcoin'],ADMIN,'/pagos')
check('método inválido → error',r.result.ok===false,err(r))

console.log('\n== Asistencias ==')
const ultimaDe=async id=>(await sql(`SELECT to_char(fecha_inicio,'DD/MM/YYYY') ini, to_char(fecha_vencimiento,'DD/MM/YYYY') ven
 FROM membresia WHERE id_socio=$1 ORDER BY fecha_inicio DESC LIMIT 1`,[id]))[0]
const asistenciasDe=async id=>(await sql(`SELECT count(*)::int n FROM asistencia a JOIN membresia m USING(id_membresia) WHERE m.id_socio=$1`,[id]))[0].n
for(const [doc,id,esperado,nombre] of [
 ['1088000006',6,`La membresía venció el ${(await ultimaDe(6)).ven}`,'CC 1088000006 (membresía vencida)'],
 ['E00000008',8,`La membresía aún no ha iniciado (inicia el ${(await ultimaDe(8)).ini})`,'CE E00000008 (membresía futura)'],
 ['1088000010',10,'El cliente está inactivo','CC 1088000010 (cliente inactivo)'],
]){
 const antes=await asistenciasDe(id)
 r=await action('buscarParaAsistencia',[doc],RECEP,'/asistencias')
 check(`RF-05.2 buscar ${nombre} → "${esperado}"`,r.result.ok&&r.result.data.motivo===esperado,err(r)+' '+JSON.stringify(r.result.data?.motivo))
 r=await action('registrarEntrada',[doc],RECEP,'/asistencias')
 check(`RF-05.2 registrar ${nombre} → mismo mensaje y sin INSERT`,r.result.ok===false&&r.result.error===esperado&&(await asistenciasDe(id))===antes,err(r))
}
check('la fecha del mensaje usa formato DD/MM/AAAA',/^La membresía venció el \d{2}\/\d{2}\/\d{4}$/.test(`La membresía venció el ${(await ultimaDe(6)).ven}`))
r=await action('buscarParaAsistencia',['1088000003'],RECEP,'/asistencias')
check('Camila (una vencida y una vigente) → se usa la vigente, sin motivo',r.result.ok&&r.result.data.motivo===''&&r.result.data.membresia?.estado_vigencia==='vigente',err(r))
r=await action('buscarParaAsistencia',['1088000005'],RECEP,'/asistencias')
check('Valentina tiene membresía hoy (motivo vacío)',r.result.ok&&r.result.data.motivo==='',err(r))
r=await action('registrarEntrada',['1088000005'],RECEP,'/asistencias')
check('… entrada rechazada por el trigger: pendiente de pago',r.result.ok===false&&r.result.error==='La membresía está pendiente de pago.',err(r))
r=await action('registrarEntrada',['1099999001'],RECEP,'/asistencias')
check('cliente nuevo (pagado) → entrada registrada con hora',r.result.ok===true&&/^\d\d:\d\d:\d\d$/.test(r.result.data),err(r))
const [a1]=await sql(`SELECT id_membresia,fecha_hora_entrada::text f,id_usuario FROM asistencia WHERE id_membresia=$1`,[mNueva.id_membresia])
check('… id_usuario de la sesión (2)',a1?.id_usuario===2,JSON.stringify(a1))
r=await action('registrarEntrada',['1099999001'],ADMIN,'/asistencias')
check('segunda entrada abierta → mensaje del trigger',r.result.ok===false&&r.result.error.includes('asistencia abierta'),err(r))
r=await action('listarAsistenciasHoy',[],RECEP,'/asistencias')
check('listar asistencias de hoy incluye la nueva',r.result.ok&&r.result.data.some(v=>v.id_membresia===mNueva.id_membresia),err(r))
await sleep(1200)
r=await action('registrarSalida',[a1.id_membresia,a1.f],RECEP,'/asistencias')
check('marcar salida',r.result.ok===true&&(await sql(`SELECT hora_salida FROM asistencia WHERE id_membresia=$1`,[a1.id_membresia]))[0].hora_salida!==null,err(r))
r=await action('registrarSalida',[a1.id_membresia,a1.f],RECEP,'/asistencias')
check('salida repetida → "No hay una asistencia abierta"',r.result.ok===false&&r.result.error==='No hay una asistencia abierta',err(r))
p=await page('/',ADMIN)
check('Inicio refleja la nueva asistencia',p.html.includes('Prueba Automática'))

console.log('\n== Usuarios ==')
// Token firmado con SESSION_SECRET que dice "administrador" para la cuenta recepcion (id 2): el proxy lo deja pasar,
// pero la página y requireRole toman el rol real de la base y lo rechazan.
const {SignJWT}=require('jose')
const FALSO='gym_session='+await new SignJWT({id_usuario:2,nombre_usuario:'recepcion',rol:'administrador'}).setProtectedHeader({alg:'HS256'}).setExpirationTime('1h').sign(new TextEncoder().encode(process.env.SESSION_SECRET))
r=await action('listarUsuarios',[],FALSO,'/usuarios')
check('recepcionista NO puede listar usuarios aunque el token diga admin (requireRole usa el rol de la base)',r.result.ok===false&&r.result.error.includes('permiso'),err(r))
p=await page('/usuarios',FALSO)
check('… y la página /usuarios la envía a /',p.status===307&&new URL(p.location,BASE).pathname==='/'&&!p.html.includes('caja1'),`${p.status} ${p.location}`)
p=await page('/',FALSO)
check('… y su menú no muestra "Usuarios" (rol de la base)',p.status===200&&!p.html.includes('href="/usuarios"'))
r=await action('listarUsuarios',[],ADMIN,'/usuarios')
check('admin lista usuarios sin exponer hashes',r.result.ok&&r.result.data.length===2&&!JSON.stringify(r.result.data).includes('$2b$'),err(r))
const emp={...persona,numero_documento:'1099999002',nombres:'Empleada',apellidos:'Nueva',telefonos:['3110000000']}
const usu={persona:emp,fecha_contratacion:'2026-12-04',nombre_usuario:'caja1',clave:'Caja1234*',confirmacion:'Caja1234*',rol:'recepcionista'}
r=await action('crearUsuario',[usu],RECEP,'/')
check('recepcionista NO puede crear usuarios (requireRole)',r.result.ok===false&&r.result.error.includes('permiso'),err(r))
r=await action('crearUsuario',[{...usu,confirmacion:'otra'}],ADMIN,'/usuarios')
check('contraseñas distintas → error',r.result.ok===false&&r.result.error==='Las contraseñas no coinciden',err(r))
r=await action('crearUsuario',[{...usu,nombre_usuario:'admin'}],ADMIN,'/usuarios')
check('usuario repetido → "Ese nombre de usuario ya existe"',r.result.ok===false&&r.result.error==='Ese nombre de usuario ya existe',err(r))
check('… y ROLLBACK: no quedó persona ni empleado',(await sql(`SELECT 1 FROM persona WHERE numero_documento='1099999002'`)).length===0)
r=await action('crearUsuario',[usu],ADMIN,'/usuarios')
check('admin crea usuario (persona + teléfono + empleado + cuenta)',r.result.ok===true,err(r))
const [cu]=await sql(`SELECT id_usuario,contrasena_hash,rol FROM cuenta_usuario WHERE nombre_usuario='caja1'`)
check('… hash bcrypt costo 10',cu?.contrasena_hash.startsWith('$2b$10$')||cu?.contrasena_hash.startsWith('$2a$10$'),cu?.contrasena_hash.slice(0,7))
r=await action('iniciarSesion',['caja1','Caja1234*'],'','/login')
const CAJA=cookieDe(r.setCookie)
check('el usuario nuevo puede iniciar sesión',r.result.ok===true,err(r))
r=await action('cambiarEstadoUsuario',[1],ADMIN,'/usuarios')
check('admin no puede desactivarse a sí mismo',r.result.ok===false&&r.result.error==='No puedes desactivar tu propia cuenta',err(r))
r=await action('cambiarEstadoUsuario',[cu.id_usuario],ADMIN,'/usuarios')
check('admin desactiva caja1',r.result.ok===true,err(r))
r=await action('listarClientes',[],CAJA,'/clientes')
check('la sesión abierta de una cuenta desactivada deja de funcionar',r.result.ok===false,err(r))
p=await page('/clientes',CAJA)
check('… y el panel la envía a /login',p.status===307&&p.location?.includes('/login'),`${p.status} ${p.location}`)
r=await action('iniciarSesion',['caja1','Caja1234*'],'','/login')
check('cuenta inactiva no puede iniciar sesión',r.result.ok===false,err(r))


console.log('\n== Cerrar sesión ==')
const salida=await fetch(BASE+'/',{method:'POST',redirect:'manual',headers:{'Next-Action':ids.cerrarSesion,'Content-Type':'text/plain;charset=UTF-8',Accept:'text/x-component',Origin:BASE,Cookie:RECEP},body:'[]'})
const sc=salida.headers.get('set-cookie')??''
check('cerrarSesion borra la cookie de sesión',/gym_session=;/.test(sc)&&(/Max-Age=0/i.test(sc)||/Expires=Thu, 01 Jan 1970/i.test(sc)),sc)

console.log(`\n${total-fallos}/${total} pruebas pasaron`)
await cerrar(fallos?1:0)
