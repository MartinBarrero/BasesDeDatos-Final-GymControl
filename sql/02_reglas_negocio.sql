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
