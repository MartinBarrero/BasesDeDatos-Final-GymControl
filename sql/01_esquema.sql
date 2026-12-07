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
