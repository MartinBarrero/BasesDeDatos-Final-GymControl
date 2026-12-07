// Recrea la base gym_control ejecutando ../sql/01..04 en orden.
// Uso: npm run db:setup   (lee DATABASE_URL de .env.local)
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import pg from 'pg'

const here=path.dirname(fileURLToPath(import.meta.url))
const envFile=path.join(here,'..','.env.local')
if(fs.existsSync(envFile))process.loadEnvFile(envFile)
const url=process.env.DATABASE_URL
if(!url){console.error('Falta DATABASE_URL. Copia .env.local.example como .env.local y completa la clave.');process.exit(1)}

const files=['01_esquema.sql','02_reglas_negocio.sql','03_vistas.sql','04_datos_prueba.sql']
const sqlDir=path.join(here,'..','..','sql')

// Si la base no existe, se crea conectándose a la base "postgres".
async function ensureDatabase(){
 const target=new URL(url)
 const dbName=decodeURIComponent(target.pathname.slice(1))
 const probe=new pg.Client({connectionString:url})
 try{await probe.connect();await probe.end();return}
 catch(e){if(e.code!=='3D000')throw e}
 const admin=new URL(url);admin.pathname='/postgres'
 const c=new pg.Client({connectionString:admin.toString()})
 await c.connect()
 // Un identificador no admite parámetros: se escapa con comillas dobles.
 await c.query(`CREATE DATABASE "${dbName.replaceAll('"','""')}" ENCODING 'UTF8'`)
 await c.end()
 console.log(`Base de datos "${dbName}" creada.`)
}

async function main(){
 await ensureDatabase()
 const client=new pg.Client({connectionString:url})
 await client.connect()
 try{
  for(const f of files){
   const sql=fs.readFileSync(path.join(sqlDir,f),'utf8')
   process.stdout.write(`Ejecutando ${f}... `)
   await client.query(sql)
   console.log('ok')
  }
  console.log('Base de datos lista.')
 }finally{
  await client.end()
 }
}

main().catch(e=>{console.error('\nError:',e.message);process.exit(1)})
