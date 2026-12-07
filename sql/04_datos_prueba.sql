-- =====================================================================
-- GYM-CONTROL · 04_datos_prueba.sql
-- Datos ficticios. Las fechas se calculan desde HOY para que siempre
-- haya membresías vigentes, vencidas, futuras y pendientes.
-- Usuarios:  admin / Admin123*   (administrador)
--            recepcion / Recep123* (recepcionista)
-- =====================================================================
SET timezone TO 'America/Bogota';

-- Empleados ------------------------------------------------------------
INSERT INTO persona (id_persona, tipo_documento, numero_documento, nombres, apellidos, correo, fecha_nacimiento, calle, ciudad) VALUES
 (1, 'CC', '1000000001', 'Laura',  'Gómez Restrepo', 'laura.gomez@gymcontrol.co', '1990-03-15', 'Cra 7 # 20-15', 'Pereira'),
 (2, 'CC', '1000000002', 'Andrés', 'Ríos Cardona',   'andres.rios@gymcontrol.co', '1998-08-02', 'Cl 14 # 5-40',  'Pereira');

INSERT INTO empleado (id_persona, fecha_contratacion) VALUES
 (1, current_date - 400),
 (2, current_date - 120);

INSERT INTO cuenta_usuario (nombre_usuario, contrasena_hash, estado, rol, id_persona) VALUES
 ('admin',     '$2b$10$O4u4GO5vutlLlAIIr3Kige8U3zI4PzHosLmecbtpaBBlrG.5nOxNm', 'activa', 'administrador', 1),
 ('recepcion', '$2b$10$O.Lzki4NKGFnPwB0AEAaTOiPWA4R5A7Nb9l.6hJCB0LSTDF1mq/XO', 'activa', 'recepcionista', 2);

-- Socios ---------------------------------------------------------------
INSERT INTO persona (id_persona, tipo_documento, numero_documento, nombres, apellidos, correo, fecha_nacimiento, calle, ciudad) VALUES
 (3,  'CC', '1088000003', 'Camila',    'Herrera Ospina',  'camila.herrera@mail.com',  '2001-05-21', 'Cra 8 # 25-30',  'Pereira'),
 (4,  'CC', '1088000004', 'Santiago',  'Mejía López',     'santiago.mejia@mail.com',  '1995-11-03', 'Cl 19 # 6-12',   'Pereira'),
 (5,  'TI', '1088000005', 'Valentina', 'Castaño Ruiz',    'vale.castano@mail.com',    '2009-02-14', 'Av 30 de Agosto # 40-10', 'Pereira'),
 (6,  'CC', '1088000006', 'Juan',      'Pérez Arango',    'juan.perez@mail.com',      '1987-07-30', 'Cl 50 # 12-05',  'Dosquebradas'),
 (7,  'CC', '1088000007', 'Daniela',   'Morales Quintero','daniela.morales@mail.com', '1999-09-09', 'Cra 12 # 8-77',  'Pereira'),
 (8,  'CE', 'E00000008',  'Mateo',     'Silva Duque',     'mateo.silva@mail.com',     '1993-01-25', 'Cl 22 # 9-01',   'Santa Rosa de Cabal'),
 (9,  'CC', '1088000009', 'Sofía',     'Ramírez Vélez',   'sofia.ramirez@mail.com',   '2000-12-12', 'Cra 4 # 17-60',  'Pereira'),
 (10, 'CC', '1088000010', 'Felipe',    'Torres Giraldo',  'felipe.torres@mail.com',   '1985-04-18', 'Cl 70 # 23-11',  'Dosquebradas');

SELECT setval('persona_id_persona_seq', (SELECT max(id_persona) FROM persona));

INSERT INTO persona_telefono (id_persona, telefono) VALUES
 (1,'3001112233'),(2,'3104445566'),
 (3,'3157778899'),(3,'6063334455'),(4,'3201234567'),(5,'3112223344'),
 (6,'3009876543'),(7,'3185556677'),(8,'3016667788'),(9,'3123334455'),(10,'3149990011');

INSERT INTO socio (id_persona, fecha_inscripcion, estado, autoriza_datos, fecha_autorizacion) VALUES
 (3,  current_date - 200, 'activo', TRUE, now() - interval '200 days'),
 (4,  current_date - 150, 'activo', TRUE, now() - interval '150 days'),
 (5,  current_date - 90,  'activo', TRUE, now() - interval '90 days'),
 (6,  current_date - 60,  'activo', TRUE, now() - interval '60 days'),
 (7,  current_date - 45,  'activo', TRUE, now() - interval '45 days'),
 (8,  current_date - 30,  'activo', TRUE, now() - interval '30 days'),
 (9,  current_date - 10,  'activo', TRUE, now() - interval '10 days'),
 (10, current_date - 5,   'inactivo', TRUE, now() - interval '5 days');

-- Planes ---------------------------------------------------------------
INSERT INTO plan (nombre, descripcion, duracion_dias, precio, activo) VALUES
 ('Mensual',     'Acceso ilimitado durante 30 días',  30,  120000, TRUE),
 ('Trimestral',  'Acceso ilimitado durante 90 días',  90,  320000, TRUE),
 ('Semestral',   'Acceso ilimitado durante 180 días', 180, 600000, TRUE),
 ('Pase diario', 'Acceso por un solo día',            1,   15000,  TRUE),
 ('Anual 2025',  'Plan promocional descontinuado',    365, 1000000, TRUE);

-- Membresías (el trigger calcula vencimiento y valor pactado) ------------
INSERT INTO membresia (id_socio, id_plan, fecha_inicio) VALUES
 (3, 1, current_date - 70),   -- 1 Camila: mensual vencida (pagada)
 (3, 2, current_date - 40),   -- 2 Camila: trimestral vigente (pagada)  -> renovación
 (4, 1, current_date - 10),   -- 3 Santiago: mensual vigente (pagada)
 (5, 1, current_date - 5),    -- 4 Valentina: mensual vigente PENDIENTE de pago
 (6, 1, current_date - 50),   -- 5 Juan: mensual VENCIDA (pagada)
 (7, 3, current_date - 20),   -- 6 Daniela: semestral vigente (pagada)
 (8, 1, current_date + 5),    -- 7 Mateo: mensual FUTURA (pagada)
 (9, 5, current_date - 3);    -- 8 Sofía: plan anual (pagada), luego se desactiva el plan

-- Ahora el plan anual se desactiva: la membresía 8 se conserva (RF-02.2)
UPDATE plan SET activo = FALSE WHERE nombre = 'Anual 2025';

-- Pagos (monto = valor pactado; el trigger marca la membresía como pagada)
INSERT INTO pago (id_membresia, id_usuario, fecha, monto, metodo)
SELECT m.id_membresia, 2, m.fecha_inicio, m.valor_pactado, x.metodo
FROM membresia m
JOIN (VALUES (1,'efectivo'),(2,'tarjeta'),(3,'transferencia'),(5,'efectivo'),
             (6,'tarjeta'),(7,'transferencia'),(8,'tarjeta')) AS x(id, metodo)
  ON x.id = m.id_membresia;

-- Asistencias (solo pasan las que cumplen RN-05) -------------------------
INSERT INTO asistencia (id_membresia, fecha_hora_entrada, hora_salida, id_usuario) VALUES
 (1, (current_date - 65) + time '06:10', '07:30', 2),
 (1, (current_date - 60) + time '18:05', '19:20', 2),
 (2, (current_date - 35) + time '06:00', '07:15', 2),
 (2, (current_date - 2)  + time '17:40', '19:00', 2),
 (3, (current_date - 8)  + time '07:00', '08:10', 1),
 (3, (current_date - 1)  + time '19:00', '20:05', 2),
 (5, (current_date - 45) + time '12:15', '13:30', 2),
 (6, (current_date - 15) + time '05:45', '07:00', 2),
 (8, (current_date - 2)  + time '16:20', '17:50', 1);
