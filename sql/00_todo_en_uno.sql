-- GYM-CONTROL · script completo (01 + 02 + 03 + 04). Ejecutar en pgAdmin sobre la base gym_control.

-- >>>>>>>>>> 01_esquema.sql
-- =====================================================================
-- GYM-CONTROL · 01_esquema.sql
-- Modelo relacional obtenido del Modelo Entidad-Relación Extendido.
-- Ejecutar sobre la base de datos gym_control (PostgreSQL 14+).
-- =====================================================================

-- Necesaria para la restricción de exclusión (RN-02: sin traslapes).
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- Hora de Colombia para current_date / now()
DO $$ BEGIN
  EXECUTE format('ALTER DATABASE %I SET timezone TO %L', current_database(), 'America/Bogota');
END $$;
SET timezone TO 'America/Bogota';

DROP TABLE IF EXISTS asistencia, pago, membresia, plan, cuenta_usuario,
                     empleado, socio, persona_telefono, persona CASCADE;

-- ---------------------------------------------------------------------
-- PERSONA (superclase). Dirección (compuesto) -> calle, ciudad.
-- edad (derivado) NO se almacena: se calcula en la vista v_persona.
-- telefono (multivaluado) -> tabla persona_telefono.
-- ---------------------------------------------------------------------
CREATE TABLE persona (
  id_persona        SERIAL       PRIMARY KEY,
  tipo_documento    VARCHAR(5)   NOT NULL
                    CHECK (tipo_documento IN ('CC','TI','CE','PAS')),
  numero_documento  VARCHAR(20)  NOT NULL,
  nombres           VARCHAR(60)  NOT NULL,
  apellidos         VARCHAR(60)  NOT NULL,
  correo            VARCHAR(120) CHECK (correo ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  fecha_nacimiento  DATE         CHECK (fecha_nacimiento <= current_date),
  calle             VARCHAR(120),
  ciudad            VARCHAR(60),
  CONSTRAINT uq_persona_documento UNIQUE (tipo_documento, numero_documento)  -- RF-01.2
);

CREATE TABLE persona_telefono (
  id_persona  INT         NOT NULL REFERENCES persona(id_persona) ON DELETE CASCADE,
  telefono    VARCHAR(20) NOT NULL CHECK (telefono ~ '^[0-9+ ]{7,20}$'),
  PRIMARY KEY (id_persona, telefono)
);

-- ---------------------------------------------------------------------
-- Especialización ES: SOCIO y EMPLEADO (comparten la PK de PERSONA).
-- ---------------------------------------------------------------------
CREATE TABLE socio (
  id_persona           INT         PRIMARY KEY REFERENCES persona(id_persona) ON DELETE CASCADE,
  fecha_inscripcion    DATE        NOT NULL DEFAULT current_date,
  estado               VARCHAR(10) NOT NULL DEFAULT 'activo'
                       CHECK (estado IN ('activo','inactivo')),
  -- RNF-06: constancia de la autorización de tratamiento de datos
  autoriza_datos       BOOLEAN     NOT NULL CHECK (autoriza_datos),
  fecha_autorizacion   TIMESTAMP(0) NOT NULL DEFAULT now()
);

CREATE TABLE empleado (
  id_persona          INT  PRIMARY KEY REFERENCES persona(id_persona) ON DELETE CASCADE,
  fecha_contratacion  DATE NOT NULL DEFAULT current_date
);

-- ---------------------------------------------------------------------
-- CUENTA_USUARIO. Relación "posee" EMPLEADO 1 : 1 CUENTA_USUARIO
-- -> FK id_persona UNIQUE y NOT NULL.
-- ---------------------------------------------------------------------
CREATE TABLE cuenta_usuario (
  id_usuario       SERIAL       PRIMARY KEY,
  nombre_usuario   VARCHAR(40)  NOT NULL UNIQUE,
  contrasena_hash  VARCHAR(100) NOT NULL,                     -- RNF-02 (bcrypt)
  estado           VARCHAR(10)  NOT NULL DEFAULT 'activa'
                   CHECK (estado IN ('activa','inactiva')),
  rol              VARCHAR(15)  NOT NULL
                   CHECK (rol IN ('administrador','recepcionista')),
  id_persona       INT          NOT NULL UNIQUE REFERENCES empleado(id_persona)
);

-- ---------------------------------------------------------------------
-- PLAN
-- ---------------------------------------------------------------------
CREATE TABLE plan (
  id_plan        SERIAL        PRIMARY KEY,
  nombre         VARCHAR(60)   NOT NULL UNIQUE,
  descripcion    VARCHAR(255),
  duracion_dias  INT           NOT NULL CHECK (duracion_dias > 0),
  precio         NUMERIC(12,2) NOT NULL CHECK (precio >= 0),
  activo         BOOLEAN       NOT NULL DEFAULT TRUE
);

-- ---------------------------------------------------------------------
-- MEMBRESIA. "contrata" SOCIO 1:N y "define" PLAN 1:N -> dos FK.
-- estado_vigencia (derivado) se calcula en la vista v_membresia.
-- ---------------------------------------------------------------------
CREATE TABLE membresia (
  id_membresia       SERIAL        PRIMARY KEY,
  id_socio           INT           NOT NULL REFERENCES socio(id_persona),
  id_plan            INT           NOT NULL REFERENCES plan(id_plan),
  fecha_inicio       DATE          NOT NULL,
  fecha_vencimiento  DATE          NOT NULL,
  valor_pactado      NUMERIC(12,2) NOT NULL CHECK (valor_pactado >= 0),  -- RN-04
  estado_pago        VARCHAR(10)   NOT NULL DEFAULT 'pendiente'
                     CHECK (estado_pago IN ('pendiente','pagado')),      -- RN-03
  CONSTRAINT ck_membresia_fechas CHECK (fecha_vencimiento >= fecha_inicio),
  -- RN-02 / RF-03.2: un socio no puede tener dos membresías traslapadas
  CONSTRAINT ex_membresia_sin_traslape EXCLUDE USING gist (
    id_socio WITH =,
    daterange(fecha_inicio, fecha_vencimiento, '[]') WITH &&
  )
);

-- ---------------------------------------------------------------------
-- PAGO. "genera" MEMBRESIA 1:1 PAGO -> FK id_membresia UNIQUE (RF-04.2)
-- "registra" CUENTA_USUARIO 1:N PAGO -> FK id_usuario (RN-06)
-- ---------------------------------------------------------------------
CREATE TABLE pago (
  id_pago       SERIAL        PRIMARY KEY,
  id_membresia  INT           NOT NULL UNIQUE REFERENCES membresia(id_membresia),
  id_usuario    INT           NOT NULL REFERENCES cuenta_usuario(id_usuario),
  fecha         DATE          NOT NULL DEFAULT current_date,
  monto         NUMERIC(12,2) NOT NULL CHECK (monto > 0),
  metodo        VARCHAR(15)   NOT NULL
                CHECK (metodo IN ('efectivo','tarjeta','transferencia'))
);

-- ---------------------------------------------------------------------
-- ASISTENCIA (entidad débil). Dueña: MEMBRESIA ("utiliza" 1:N).
-- PK = id_membresia + discriminador fecha_hora_entrada.
-- "registra" CUENTA_USUARIO 1:N ASISTENCIA -> FK id_usuario (RN-06)
-- ---------------------------------------------------------------------
CREATE TABLE asistencia (
  id_membresia        INT          NOT NULL REFERENCES membresia(id_membresia),
  fecha_hora_entrada  TIMESTAMP(0) NOT NULL DEFAULT now(),
  hora_salida         TIME(0),
  id_usuario          INT          NOT NULL REFERENCES cuenta_usuario(id_usuario),
  PRIMARY KEY (id_membresia, fecha_hora_entrada),
  CONSTRAINT ck_asistencia_salida
    CHECK (hora_salida IS NULL OR hora_salida > fecha_hora_entrada::time)
);

-- Índices para las búsquedas frecuentes
CREATE INDEX ix_membresia_socio   ON membresia(id_socio);
CREATE INDEX ix_pago_usuario      ON pago(id_usuario);
CREATE INDEX ix_asistencia_fecha  ON asistencia(fecha_hora_entrada);

-- >>>>>>>>>> 02_reglas_negocio.sql
-- =====================================================================
-- GYM-CONTROL · 02_reglas_negocio.sql
-- Funciones y triggers que hacen cumplir las reglas de negocio en la BD.
-- (El backend también valida; esto es la última línea de defensa.)
-- =====================================================================

-- ---------------------------------------------------------------------
-- MEMBRESIA: calcula vencimiento y valor pactado (RF-03.1, RN-04)
-- y rechaza planes desactivados o socios inactivos.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_membresia_antes_insertar()
RETURNS TRIGGER AS $$
DECLARE
  v_plan  plan%ROWTYPE;
  v_estado_socio VARCHAR;
BEGIN
  SELECT * INTO v_plan FROM plan WHERE id_plan = NEW.id_plan;
  IF NOT v_plan.activo THEN
    RAISE EXCEPTION 'El plan "%" está desactivado y no se puede contratar.', v_plan.nombre;
  END IF;

  SELECT estado INTO v_estado_socio FROM socio WHERE id_persona = NEW.id_socio;
  IF v_estado_socio <> 'activo' THEN
    RAISE EXCEPTION 'El cliente está inactivo y no puede contratar membresías.';
  END IF;

  -- Vencimiento = inicio + duración - 1 (el día de inicio cuenta)
  NEW.fecha_vencimiento := NEW.fecha_inicio + (v_plan.duracion_dias - 1);
  -- Precio congelado al momento de contratar (RN-04)
  NEW.valor_pactado := v_plan.precio;
  NEW.estado_pago := 'pendiente';
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tg_membresia_antes_insertar
BEFORE INSERT ON membresia
FOR EACH ROW EXECUTE FUNCTION fn_membresia_antes_insertar();

-- Las membresías no se editan: una renovación es una membresía nueva (RN-01).
CREATE OR REPLACE FUNCTION fn_membresia_proteger()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.id_socio <> OLD.id_socio OR NEW.id_plan <> OLD.id_plan
     OR NEW.fecha_inicio <> OLD.fecha_inicio
     OR NEW.fecha_vencimiento <> OLD.fecha_vencimiento
     OR NEW.valor_pactado <> OLD.valor_pactado THEN
    RAISE EXCEPTION 'Una membresía no se modifica; para renovar se crea una nueva.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tg_membresia_proteger
BEFORE UPDATE ON membresia
FOR EACH ROW EXECUTE FUNCTION fn_membresia_proteger();

-- ---------------------------------------------------------------------
-- PAGO: un único pago completo por membresía (RN-03, RF-04.1, RF-04.2)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_pago_antes_insertar()
RETURNS TRIGGER AS $$
DECLARE
  v_m membresia%ROWTYPE;
BEGIN
  SELECT * INTO v_m FROM membresia WHERE id_membresia = NEW.id_membresia FOR UPDATE;
  IF v_m.estado_pago = 'pagado' THEN
    RAISE EXCEPTION 'La membresía % ya tiene un pago registrado.', NEW.id_membresia;
  END IF;
  IF NEW.monto <> v_m.valor_pactado THEN
    RAISE EXCEPTION 'El pago debe ser completo: el valor pactado es % y se recibió %. No se aceptan abonos.',
      v_m.valor_pactado, NEW.monto;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tg_pago_antes_insertar
BEFORE INSERT ON pago
FOR EACH ROW EXECUTE FUNCTION fn_pago_antes_insertar();

CREATE OR REPLACE FUNCTION fn_pago_despues_insertar()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE membresia SET estado_pago = 'pagado' WHERE id_membresia = NEW.id_membresia;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tg_pago_despues_insertar
AFTER INSERT ON pago
FOR EACH ROW EXECUTE FUNCTION fn_pago_despues_insertar();

-- ---------------------------------------------------------------------
-- ASISTENCIA: solo con membresía pagada y vigente en la fecha (RN-05,
-- RF-05.1) e informando el motivo del rechazo (RF-05.2).
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_asistencia_antes_insertar()
RETURNS TRIGGER AS $$
DECLARE
  v_m membresia%ROWTYPE;
  v_fecha DATE := NEW.fecha_hora_entrada::date;
BEGIN
  SELECT * INTO v_m FROM membresia WHERE id_membresia = NEW.id_membresia;
  IF v_m.estado_pago <> 'pagado' THEN
    RAISE EXCEPTION 'La membresía está pendiente de pago.';
  END IF;
  IF v_fecha < v_m.fecha_inicio THEN
    RAISE EXCEPTION 'La membresía aún no ha iniciado (inicia el %).', to_char(v_m.fecha_inicio, 'DD/MM/YYYY');
  END IF;
  IF v_fecha > v_m.fecha_vencimiento THEN
    RAISE EXCEPTION 'La membresía venció el %.', to_char(v_m.fecha_vencimiento, 'DD/MM/YYYY');
  END IF;
  IF EXISTS (SELECT 1 FROM asistencia
             WHERE id_membresia = NEW.id_membresia
               AND fecha_hora_entrada::date = v_fecha
               AND hora_salida IS NULL) THEN
    RAISE EXCEPTION 'El cliente ya tiene una asistencia abierta hoy (sin hora de salida).';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tg_asistencia_antes_insertar
BEFORE INSERT ON asistencia
FOR EACH ROW EXECUTE FUNCTION fn_asistencia_antes_insertar();

-- ---------------------------------------------------------------------
-- Un usuario inactivo no puede registrar pagos ni asistencias.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_usuario_activo()
RETURNS TRIGGER AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM cuenta_usuario
                 WHERE id_usuario = NEW.id_usuario AND estado = 'activa') THEN
    RAISE EXCEPTION 'La cuenta de usuario que registra está inactiva.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER tg_pago_usuario_activo
BEFORE INSERT ON pago
FOR EACH ROW EXECUTE FUNCTION fn_usuario_activo();

CREATE TRIGGER tg_asistencia_usuario_activo
BEFORE INSERT ON asistencia
FOR EACH ROW EXECUTE FUNCTION fn_usuario_activo();

-- >>>>>>>>>> 03_vistas.sql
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

-- >>>>>>>>>> 04_datos_prueba.sql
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
