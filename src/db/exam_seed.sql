CREATE TABLE investigadores (id INTEGER PRIMARY KEY, nombre TEXT COLLATE NOCASE, departamento TEXT COLLATE NOCASE, nivel_acceso INTEGER);
CREATE TABLE archivos (id INTEGER PRIMARY KEY, codigo TEXT COLLATE NOCASE, titulo TEXT COLLATE NOCASE, seccion TEXT COLLATE NOCASE);
CREATE TABLE registros (id INTEGER PRIMARY KEY, investigador_id INTEGER, archivo_id INTEGER, fecha_hora TEXT, accion TEXT COLLATE NOCASE);
CREATE TABLE transferencias (id INTEGER PRIMARY KEY, investigador_id INTEGER, fecha TEXT, monto INTEGER, origen TEXT COLLATE NOCASE);

INSERT INTO investigadores VALUES
(1,'Sofía Méndez','Historia',2),
(2,'Mateo Ríos','Restauración',3),
(3,'Valeria Luna','Catalogación',2),
(4,'Tomás Vega','Seguridad',3),
(5,'Nadia Solís','Digitalización',1);

INSERT INTO archivos VALUES
(1,'COD-01','Códice de Obsidiana','Cámara Fría'),
(2,'MAP-07','Mapa del Puerto 1790','Cartografía'),
(3,'ACT-12','Actas del Cabildo','Hemeroteca');

INSERT INTO registros VALUES
(1,1,2,'2026-04-02 16:10:00','CONSULTA'),
(2,3,3,'2026-04-02 18:20:00','CONSULTA'),
(3,2,1,'2026-04-02 21:05:00','RETIRO'),
(4,4,1,'2026-04-02 21:00:00','DESACTIVAR_ALARMA'),
(5,5,2,'2026-04-02 19:00:00','ESCANEO'),
(6,2,1,'2026-04-01 10:00:00','CONSULTA');

INSERT INTO transferencias VALUES
(1,1,'2026-04-01',20000,'Beca'),
(2,2,'2026-04-03',190000,'Cuenta Extranjera'),
(3,4,'2026-04-03',65000,'Cuenta Extranjera'),
(4,3,'2026-04-01',18000,'Beca');
