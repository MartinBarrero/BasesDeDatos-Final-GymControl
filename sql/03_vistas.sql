-- =====================================================================
-- GYM-CONTROL · 03_vistas.sql
-- Atributos derivados del MER (edad, estado_vigencia) y consultas útiles.
-- =====================================================================

-- edad (atributo derivado de PERSONA)
CREATE OR REPLACE VIEW v_persona AS
SELECT p.*,
       date_part('year', age(current_date, p.fecha_nacimiento))::int AS edad,
       (SELECT string_agg(t.telefono, ', ' ORDER BY t.telefono)
          FROM persona_telefono t WHERE t.id_persona = p.id_persona) AS telefonos
FROM persona p;

-- estado_vigencia (atributo derivado de MEMBRESIA)
CREATE OR REPLACE VIEW v_membresia AS
SELECT m.*,
       CASE
         WHEN current_date < m.fecha_inicio      THEN 'futura'
         WHEN current_date > m.fecha_vencimiento THEN 'vencida'
         ELSE 'vigente'
       END AS estado_vigencia,
       pl.nombre AS plan_nombre,
       pe.tipo_documento, pe.numero_documento,
       pe.nombres || ' ' || pe.apellidos AS socio_nombre
FROM membresia m
JOIN plan pl     ON pl.id_plan = m.id_plan
JOIN persona pe  ON pe.id_persona = m.id_socio;

-- Socios con datos de persona
CREATE OR REPLACE VIEW v_socio AS
SELECT s.id_persona, s.fecha_inscripcion, s.estado, s.autoriza_datos, s.fecha_autorizacion,
       vp.tipo_documento, vp.numero_documento, vp.nombres, vp.apellidos, vp.correo,
       vp.fecha_nacimiento, vp.edad, vp.calle, vp.ciudad, vp.telefonos
FROM socio s
JOIN v_persona vp ON vp.id_persona = s.id_persona;

-- Asistencias con socio, plan y usuario que registró
CREATE OR REPLACE VIEW v_asistencia AS
SELECT a.*, vm.socio_nombre, vm.tipo_documento, vm.numero_documento, vm.plan_nombre,
       vm.id_socio, cu.nombre_usuario AS registrado_por
FROM asistencia a
JOIN v_membresia vm    ON vm.id_membresia = a.id_membresia
JOIN cuenta_usuario cu ON cu.id_usuario = a.id_usuario;

-- Pagos con socio y usuario que registró
CREATE OR REPLACE VIEW v_pago AS
SELECT pg.*, vm.socio_nombre, vm.numero_documento, vm.plan_nombre, vm.valor_pactado,
       cu.nombre_usuario AS registrado_por
FROM pago pg
JOIN v_membresia vm    ON vm.id_membresia = pg.id_membresia
JOIN cuenta_usuario cu ON cu.id_usuario = pg.id_usuario;
