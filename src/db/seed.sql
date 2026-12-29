CREATE TABLE empleados (id INTEGER PRIMARY KEY, nombre TEXT COLLATE NOCASE, puesto TEXT COLLATE NOCASE, salario INTEGER, estatura_cm INTEGER);
CREATE TABLE salas (id INTEGER PRIMARY KEY, nombre TEXT COLLATE NOCASE, piso INTEGER);
CREATE TABLE accesos (id INTEGER PRIMARY KEY, empleado_id INTEGER, sala_id INTEGER, fecha_hora TEXT);
CREATE TABLE llamadas (id INTEGER PRIMARY KEY, origen_id INTEGER, destino_id INTEGER, fecha_hora TEXT, duracion_seg INTEGER);
CREATE TABLE depositos (id INTEGER PRIMARY KEY, empleado_id INTEGER, fecha TEXT, monto INTEGER, concepto TEXT COLLATE NOCASE);

INSERT INTO empleados VALUES
(1,'Ana Robles','Directora',52000,165),
(2,'Bruno Salas','Guardia',14000,183),
(3,'Carla Ibarra','Restauradora',28000,170),
(4,'Diego Montes','Guardia',14500,176),
(5,'Elena Cruz','Curadora',34000,168),
(6,'Fabián Ortega','Técnico de seguridad',24000,181),
(7,'Gloria Peña','Limpieza',11000,158),
(8,'Hugo Lara','Guía',13000,174);

INSERT INTO salas VALUES (1,'Vestíbulo',1),(2,'Sala Maya',1),(3,'Taller',2),(4,'Bóveda',0),(5,'Cuarto de cámaras',0);

INSERT INTO accesos VALUES
(1,1,1,'2026-03-14 18:05:00'),
(2,3,3,'2026-03-14 19:40:00'),
(3,7,2,'2026-03-14 20:15:00'),
(4,4,1,'2026-03-14 21:00:00'),
(5,6,5,'2026-03-14 22:02:00'),
(6,2,2,'2026-03-14 22:10:00'),
(7,5,4,'2026-03-14 22:17:00'),
(8,4,2,'2026-03-14 22:40:00'),
(9,3,4,'2026-03-13 11:00:00'),
(10,8,1,'2026-03-15 09:00:00');

INSERT INTO llamadas VALUES
(1,1,3,'2026-03-14 17:00:00',120),
(2,5,6,'2026-03-14 21:55:00',45),
(3,6,5,'2026-03-14 22:15:00',20),
(4,4,2,'2026-03-14 22:30:00',60),
(5,5,6,'2026-03-14 23:05:00',180),
(6,8,7,'2026-03-15 08:00:00',90);

INSERT INTO depositos VALUES
(1,1,'2026-03-01',52000,'Nómina'),
(2,5,'2026-03-01',34000,'Nómina'),
(3,6,'2026-03-01',24000,'Nómina'),
(4,5,'2026-03-16',250000,'Asesoría'),
(5,6,'2026-03-16',80000,'Préstamo'),
(6,3,'2026-03-10',6000,'Curso');
