export type Persona = {id_persona:number; tipo_documento:'CC'|'TI'|'CE'|'PAS'; numero_documento:string; nombres:string; apellidos:string; correo:string; fecha_nacimiento:string; calle:string; ciudad:string; telefonos:string[]; edad:number}
export type Socio = Persona & {fecha_inscripcion:string; estado:'activo'|'inactivo'; autoriza_datos:boolean}
export type Empleado = Persona & {fecha_contratacion:string}
export type CuentaUsuario = {id_usuario:number; nombre_usuario:string; estado:'activa'|'inactiva'; rol:'administrador'|'recepcionista'; id_persona:number}
export type Plan = {id_plan:number; nombre:string; descripcion:string; duracion_dias:number; precio:number; activo:boolean}
export type Membresia = {id_membresia:number; id_socio:number; id_plan:number; fecha_inicio:string; fecha_vencimiento:string; valor_pactado:number; estado_pago:'pendiente'|'pagado'; estado_vigencia:'vigente'|'vencida'|'futura'; plan_nombre:string; socio_nombre:string; numero_documento:string}
export type Pago = {id_pago:number; id_membresia:number; id_usuario:number; fecha:string; monto:number; metodo:'efectivo'|'tarjeta'|'transferencia'; socio_nombre:string; plan_nombre:string; registrado_por:string}
export type Asistencia = {id_membresia:number; fecha_hora_entrada:string; hora_salida:string|null; id_usuario:number; socio_nombre:string; numero_documento:string; plan_nombre:string; registrado_por:string}
