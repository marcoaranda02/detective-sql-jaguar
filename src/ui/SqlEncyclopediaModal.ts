interface EncyclopediaEntry {
  command: string;
  category:
    | 'Lectura'
    | 'Filtros'
    | 'JOINs'
    | 'Agregados'
    | 'Subconsultas y CTE'
    | 'DML y Transacciones'
    | 'DDL y Rendimiento'
    | 'Funciones y Ventanas';
  summary: string;
  howItWorks: string;
  syntax: string;
  example: string;
  commonMistake: string;
  tsqlNote?: string;
}

const ENCYCLOPEDIA_ENTRIES: EncyclopediaEntry[] = [
  {
    command: 'SELECT ... FROM',
    category: 'Lectura',
    summary: 'Elige qué columnas mostrar y de qué tabla leer los datos.',
    howItWorks:
      'SQL primero localiza la tabla indicada en FROM y luego proyecta únicamente las columnas listadas después de SELECT (o todas si usas *).',
    syntax: 'SELECT col1, col2 FROM nombre_tabla;',
    example: 'SELECT titulo, autor FROM libros;',
    commonMistake: 'Escribir comas extra antes de FROM (ej. SELECT nombre, FROM tabla).',
  },
  {
    command: 'DISTINCT',
    category: 'Lectura',
    summary: 'Elimina filas repetidas del resultado.',
    howItWorks:
      'Se coloca inmediatamente después de SELECT para devolver cada valor (o combinación de columnas) una sola vez.',
    syntax: 'SELECT DISTINCT columna FROM tabla;',
    example: 'SELECT DISTINCT pais FROM autores;',
    commonMistake: 'Poner DISTINCT en medio de las columnas en vez de justo después de SELECT.',
  },
  {
    command: 'SHOW TABLES / DESCRIBE',
    category: 'Lectura',
    summary: 'Inspecciona qué tablas existen y qué columnas tiene cada una.',
    howItWorks:
      'SHOW TABLES lista todas las tablas disponibles; DESCRIBE tabla (o DESC tabla) muestra el nombre, tipo y clave primaria de cada columna.',
    syntax: 'SHOW TABLES;\nDESCRIBE nombre_tabla;',
    example: 'DESCRIBE libros;',
    commonMistake: 'Olvidar el nombre de la tabla en DESCRIBE o usar PRAGMA (exclusivo de SQLite).',
    tsqlNote: 'En SQL Server se consultan INFORMATION_SCHEMA.TABLES / sp_help.',
  },
  {
    command: 'WHERE',
    category: 'Filtros',
    summary: 'Filtra qué filas pasan al resultado según una o más condiciones.',
    howItWorks:
      'Evalúa la condición fila por fila ANTES de agrupar u ordenar. Los textos deben ir entre comillas simples (\'...\') y los números sin comillas.',
    syntax: "SELECT * FROM tabla WHERE columna = 'valor';",
    example: "SELECT titulo FROM libros WHERE idioma = 'Español' AND paginas > 200;",
    commonMistake: 'Olvidar comillas simples en textos o intentar usar SUM()/COUNT() dentro de WHERE (para agregados se usa HAVING).',
  },
  {
    command: 'AND / OR / Paréntesis',
    category: 'Filtros',
    summary: 'Combina múltiples condiciones lógicas en WHERE.',
    howItWorks:
      'AND exige que se cumplan ambas condiciones; OR exige al menos una. AND tiene mayor prioridad que OR, así que siempre agrupa los OR con paréntesis cuando los mezcles con AND.',
    syntax: 'WHERE (cond1 OR cond2) AND cond3',
    example: "SELECT * FROM mensajes WHERE (emisor_id = 3 OR receptor_id = 3) AND fecha LIKE '2026-05-01%';",
    commonMistake: 'Omitir paréntesis alrededor de OR al combinarlo con AND, lo que devuelve filas de otras fechas.',
  },
  {
    command: 'BETWEEN',
    category: 'Filtros',
    summary: 'Filtra valores dentro de un rango inclusivo (incluye ambos extremos).',
    howItWorks:
      'Equivale a escribir columna >= inicio AND columna <= fin. Funciona tanto con números como con fechas en formato ISO (YYYY-MM-DD HH:MM:SS).',
    syntax: "WHERE fecha_hora BETWEEN '2026-05-01 10:00:00' AND '2026-05-01 12:00:00'",
    example: 'SELECT * FROM productos WHERE precio BETWEEN 100 AND 500;',
    commonMistake: 'Poner primero el límite mayor y luego el menor (siempre va el menor primero).',
  },
  {
    command: 'IN / LIKE',
    category: 'Filtros',
    summary: 'IN comprueba si un valor pertenece a una lista; LIKE busca patrones de texto.',
    howItWorks:
      "IN ('A','B') reemplaza varios OR sobre la misma columna. En LIKE, el comodín % representa cero o más caracteres cualesquiera.",
    syntax: "WHERE col IN ('v1','v2') OR col2 LIKE 'prefijo%'",
    example: "SELECT nombre FROM socios WHERE nivel IN ('Oro','Plata') OR nombre LIKE 'M%';",
    commonMistake: 'Usar = en vez de LIKE cuando usas el comodín %.',
  },
  {
    command: 'IS NULL / IS NOT NULL',
    category: 'Filtros',
    summary: 'Detecta celdas vacías (ausencia de valor).',
    howItWorks:
      'NULL no es igual a nada (ni siquiera a otro NULL), por lo que = NULL nunca funciona; siempre se debe comprobar con IS NULL o IS NOT NULL.',
    syntax: 'WHERE columna IS NULL',
    example: 'SELECT c.nombre FROM clientes c LEFT JOIN pedidos p ON p.cliente_id = c.id WHERE p.id IS NULL;',
    commonMistake: 'Escribir WHERE d.id = NULL en lugar de WHERE d.id IS NULL.',
  },
  {
    command: 'ORDER BY',
    category: 'Lectura',
    summary: 'Ordena las filas del resultado de forma ascendente (ASC) o descendente (DESC).',
    howItWorks:
      'Se coloca al final de la consulta. Por defecto ordena de menor a mayor (ASC); añade DESC para mayor a menor.',
    syntax: 'SELECT * FROM tabla ORDER BY columna ASC|DESC;',
    example: 'SELECT titulo, paginas FROM libros ORDER BY paginas DESC;',
    commonMistake: 'Colocar ORDER BY antes de WHERE o GROUP BY.',
  },
  {
    command: 'INNER JOIN (JOIN ... ON)',
    category: 'JOINs',
    summary: 'Une filas de dos tablas que coinciden en una clave relacionada.',
    howItWorks:
      'Cruza cada fila de la tabla A con las filas de la tabla B donde la condición ON sea verdadera. Si una fila no tiene pareja, se descarta. Usa alias cortos (a, b) para escribir menos.',
    syntax: 'SELECT a.col, b.col FROM tabla_a a JOIN tabla_b b ON b.id = a.b_id;',
    example: 'SELECT c.nombre, p.fecha FROM pedidos p JOIN clientes c ON c.id = p.cliente_id;',
    commonMistake: 'Olvidar la cláusula ON (genera un producto cartesiano) o no poner prefijo de alias cuando ambas tablas tienen una columna con el mismo nombre (ej. id o nombre).',
  },
  {
    command: 'Doble JOIN (auto-referencia / dos roles)',
    category: 'JOINs',
    summary: 'Une la misma tabla padre dos veces usando dos alias distintos.',
    howItWorks:
      'Cuando una tabla tiene dos claves foráneas hacia la misma tabla (por ejemplo origen_id y destino_id), haces dos JOIN con alias distintos (o y d) para obtener ambos nombres en la misma fila.',
    syntax: 'FROM eventos ev JOIN personas o ON o.id = ev.origen_id JOIN personas d ON d.id = ev.destino_id',
    example: 'SELECT o.nombre, d.nombre, t.fecha FROM transferencias t JOIN cuentas o ON o.id = t.origen_id JOIN cuentas d ON d.id = t.destino_id;',
    commonMistake: 'Usar el mismo alias en ambos JOIN o unir ambas columnas en una sola condición AND.',
  },
  {
    command: 'LEFT JOIN',
    category: 'JOINs',
    summary: 'Conserva todas las filas de la tabla izquierda aunque no tengan pareja en la derecha.',
    howItWorks:
      'Si no existe coincidencia en la tabla derecha, las columnas derechas aparecen como NULL. Combinado con WHERE der.id IS NULL sirve para encontrar «quién NO tiene registros».',
    syntax: 'SELECT i.nombre FROM izq i LEFT JOIN der d ON d.izq_id = i.id WHERE d.id IS NULL;',
    example: 'SELECT a.nombre FROM autores a LEFT JOIN libros l ON l.autor_id = a.id WHERE l.id IS NULL;',
    commonMistake: 'Usar INNER JOIN en vez de LEFT JOIN al buscar registros ausentes.',
  },
  {
    command: 'COUNT / SUM / AVG / MIN / MAX',
    category: 'Agregados',
    summary: 'Calculan resúmenes numéricos sobre un conjunto de filas.',
    howItWorks:
      'COUNT(*) cuenta filas; SUM(col) suma valores; AVG(col) promedia; MIN/MAX devuelven el mínimo y el máximo. Se combinan con GROUP BY para calcular un valor por grupo.',
    syntax: 'SELECT grupo, COUNT(*), SUM(monto) FROM tabla GROUP BY grupo;',
    example: 'SELECT autor_id, COUNT(*), AVG(paginas) FROM libros GROUP BY autor_id;',
    commonMistake: 'Mezclar columnas sin agrupar con funciones agregadas sin incluirlas en GROUP BY.',
  },
  {
    command: 'GROUP BY y HAVING',
    category: 'Agregados',
    summary: 'GROUP BY agrupa filas; HAVING filtra los grupos ya agregados.',
    howItWorks:
      'Orden real de ejecución: FROM → WHERE (filtra filas individuales) → GROUP BY (forma grupos) → HAVING (filtra grupos usando SUM/COUNT) → SELECT → ORDER BY.',
    syntax: 'SELECT col, SUM(x) FROM tabla WHERE filtro GROUP BY col HAVING SUM(x) > 100;',
    example: 'SELECT vendedor_id, SUM(importe) FROM ventas GROUP BY vendedor_id HAVING SUM(importe) > 50000;',
    commonMistake: 'Escribir WHERE SUM(monto) > 100000 en lugar de HAVING SUM(monto) > 100000.',
  },
  {
    command: 'CASE WHEN ... THEN ... ELSE ... END',
    category: 'Agregados',
    summary: 'Crea columnas calculadas con lógica condicional (si / entonces / si no).',
    howItWorks:
      'Evalúa cada condición WHEN en orden y devuelve el valor THEN de la primera que se cumpla, o ELSE si ninguna coincide.',
    syntax: "CASE WHEN condicion THEN 'etiqueta1' ELSE 'etiqueta2' END",
    example: "SELECT titulo, CASE WHEN paginas >= 300 THEN 'largo' ELSE 'corto' END FROM libros;",
    commonMistake: 'Olvidar cerrar el bloque con la palabra clave END.',
  },
  {
    command: 'Subconsulta (IN / escalar / correlacionada)',
    category: 'Subconsultas y CTE',
    summary: 'Una consulta SELECT anidada dentro de otra consulta.',
    howItWorks:
      'En WHERE id IN (SELECT ...) filtra con una lista dinámica; en SELECT (SELECT SUM(...)) calcula un valor por fila; si referencia una columna externa (b.emp_id = a.emp_id) es correlacionada.',
    syntax: 'SELECT nombre FROM tabla WHERE id IN (SELECT ref_id FROM otra WHERE ...);',
    example: 'SELECT nombre FROM socios WHERE id IN (SELECT socio_id FROM pagos WHERE monto > 1000);',
    commonMistake: 'Devolver más de una columna dentro de una subconsulta usada con IN (...).',
  },
  {
    command: 'NOT EXISTS',
    category: 'Subconsultas y CTE',
    summary: 'Comprueba que NO exista ninguna fila relacionada en una subconsulta.',
    howItWorks:
      'Es más seguro que NOT IN cuando puede haber valores NULL y se detiene en cuanto encuentra la primera coincidencia.',
    syntax: 'SELECT * FROM a WHERE NOT EXISTS (SELECT 1 FROM b WHERE b.a_id = a.id);',
    example: 'SELECT nombre FROM autores a WHERE NOT EXISTS (SELECT 1 FROM libros l WHERE l.autor_id = a.id);',
    commonMistake: 'Olvidar la condición que conecta la subconsulta con la tabla externa (WHERE b.a_id = a.id).',
  },
  {
    command: 'WITH / WITH RECURSIVE (CTE)',
    category: 'Subconsultas y CTE',
    summary: 'Define tablas temporales con nombre al inicio de la consulta.',
    howItWorks:
      'WITH t AS (...) hace más legible una consulta compleja. WITH RECURSIVE permite generar secuencias o recorrer jerarquías uniendo un caso base y un paso recursivo con UNION ALL.',
    syntax: 'WITH resumen AS (SELECT ...) SELECT * FROM resumen;',
    example: 'WITH RECURSIVE seq(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM seq WHERE n < 5) SELECT n FROM seq;',
    commonMistake: 'Olvidar la condición de parada WHERE en una CTE recursiva.',
  },
  {
    command: 'INSERT / UPDATE / DELETE',
    category: 'DML y Transacciones',
    summary: 'Agregan, modifican o eliminan registros en una tabla (Capítulos 2–5).',
    howItWorks:
      'INSERT INTO agrega filas nuevas; UPDATE ... SET ... WHERE modifica filas existentes; DELETE FROM ... WHERE borra filas. UPDATE y DELETE sin WHERE están bloqueados por seguridad.',
    syntax: "INSERT INTO t VALUES (...);\nUPDATE t SET col = 'x' WHERE id = 1;\nDELETE FROM t WHERE id = 1;",
    example: "UPDATE socios SET estado = 'Activo' WHERE id = 4;",
    commonMistake: 'Olvidar el WHERE en UPDATE o DELETE.',
  },
  {
    command: 'START TRANSACTION / SAVEPOINT / ROLLBACK / COMMIT',
    category: 'DML y Transacciones',
    summary: 'Agrupa cambios para confirmarlos juntos o deshacerlos de forma segura (ACID).',
    howItWorks:
      'START TRANSACTION inicia un bloque; SAVEPOINT p1 crea un punto intermedio; ROLLBACK TO SAVEPOINT p1 deshace solo lo posterior a p1; ROLLBACK deshace todo; COMMIT confirma permanentemente.',
    syntax: 'START TRANSACTION; ... SAVEPOINT p1; ... ROLLBACK TO SAVEPOINT p1; COMMIT;',
    example: "START TRANSACTION; UPDATE cuentas SET saldo = 0 WHERE id = 2; ROLLBACK;",
    commonMistake: 'Ejecutar COMMIT antes de revisar o olvidar el nombre del SAVEPOINT al volver atrás.',
    tsqlNote: 'En SQL Server (T-SQL) se usa BEGIN TRANSACTION, SAVE TRANSACTION p1 y ROLLBACK TRANSACTION p1.',
  },
  {
    command: 'CREATE TABLE / ALTER TABLE / CREATE VIEW',
    category: 'DDL y Rendimiento',
    summary: 'Crean o modifican la estructura de tablas y vistas.',
    howItWorks:
      'CREATE TABLE define columnas y restricciones (PRIMARY KEY, NOT NULL, CHECK, FOREIGN KEY); ALTER TABLE ADD COLUMN añade columnas; CREATE VIEW guarda una consulta reutilizable.',
    syntax: 'CREATE TABLE t (id INT PRIMARY KEY, nombre VARCHAR(80) NOT NULL, valor INT CHECK (valor > 0));',
    example: 'ALTER TABLE salas ADD COLUMN capacidad INT DEFAULT 50;',
    commonMistake: 'No respetar el orden de creación o referenciar una tabla inexistente en FOREIGN KEY.',
  },
  {
    command: 'EXPLAIN / CREATE INDEX',
    category: 'DDL y Rendimiento',
    summary: 'Analiza cómo busca el motor y acelera consultas con índices B-Tree.',
    howItWorks:
      'EXPLAIN muestra si el motor hace un recorrido completo (SCAN, lento) o usa un índice (SEARCH USING INDEX, rápido). Evita envolver columnas indexadas en funciones como YEAR(fecha) y usa rangos (>= y <).',
    syntax: 'CREATE INDEX idx_col ON tabla(columna);\nEXPLAIN SELECT * FROM tabla WHERE columna = 5;',
    example: "SELECT * FROM ventas WHERE fecha >= '2026-01-01' AND fecha < '2027-01-01';",
    commonMistake: 'Crear el índice en una columna distinta a la usada en WHERE o aplicar YEAR() sobre la columna.',
  },
  {
    command: 'RANK() / LAG() OVER (...)',
    category: 'Funciones y Ventanas',
    summary: 'Funciones de ventana que clasifican o comparan filas sin colapsarlas.',
    howItWorks:
      'RANK() OVER (ORDER BY col DESC) asigna posiciones conservando todas las filas; LAG(col) OVER (ORDER BY fecha) trae el valor de la fila inmediatamente anterior.',
    syntax: 'SELECT col, RANK() OVER (ORDER BY col DESC) FROM tabla;',
    example: 'SELECT id, hora, LAG(hora) OVER (ORDER BY hora) FROM eventos;',
    commonMistake: 'Olvidar la cláusula OVER (ORDER BY ...) obligatoria en funciones de ventana.',
  },
];

const QUICK_QA: { q: string; a: string }[] = [
  {
    q: '¿WHERE vs HAVING?',
    a: 'WHERE filtra filas individuales ANTES de agrupar. HAVING filtra grupos DESPUÉS de GROUP BY (por ejemplo HAVING SUM(monto) > 100000).',
  },
  {
    q: '¿INNER JOIN vs LEFT JOIN?',
    a: 'INNER JOIN solo devuelve filas que tienen pareja en ambas tablas. LEFT JOIN conserva TODAS las filas de la izquierda y rellena con NULL si no hay pareja (útil con WHERE derecha.id IS NULL).',
  },
  {
    q: '¿Por qué falla = NULL?',
    a: 'En SQL, NULL significa «desconocido», así que NULL = NULL no es verdadero. Usa siempre IS NULL o IS NOT NULL.',
  },
  {
    q: '¿Por qué reescribir YEAR(fecha) = 2026?',
    a: 'Aplicar una función a una columna impide usar su índice B-Tree. Escribir fecha >= \'2026-01-01\' AND fecha < \'2027-01-01\' permite búsqueda por índice.',
  },
];

/**
 * Renders the free-to-use interactive SQL Encyclopedia & Quick Assistant modal
 * (never deducts points!).
 */
export function renderSqlEncyclopedia(container: HTMLElement): void {
  const categories = ['Todas', ...Array.from(new Set(ENCYCLOPEDIA_ENTRIES.map((e) => e.category)))];
  let selectedCat = 'Todas';
  let query = '';

  const draw = () => {
    const qLower = query.trim().toLowerCase();
    const filtered = ENCYCLOPEDIA_ENTRIES.filter((entry) => {
      const catOk = selectedCat === 'Todas' || entry.category === selectedCat;
      if (!catOk) return false;
      if (!qLower) return true;
      return (
        entry.command.toLowerCase().includes(qLower) ||
        entry.summary.toLowerCase().includes(qLower) ||
        entry.howItWorks.toLowerCase().includes(qLower) ||
        entry.example.toLowerCase().includes(qLower)
      );
    });

    const catButtons = categories
      .map(
        (c) =>
          `<button type="button" class="btn ${selectedCat === c ? 'btn-primary' : ''}" data-enc-cat="${escapeHtml(c)}" style="padding:4px 9px; font-size:0.76rem;">${escapeHtml(c)}</button>`,
      )
      .join('');

    const qaButtons = QUICK_QA.map(
      (qa, idx) =>
        `<button type="button" class="btn btn-amber" data-enc-qa="${idx}" style="padding:4px 9px; font-size:0.76rem;">💡 ${escapeHtml(qa.q)}</button>`,
    ).join('');

    const cardsHtml =
      filtered.length === 0
        ? '<p style="color:var(--text-muted);">No se encontraron comandos con ese filtro. Prueba con SELECT, JOIN, GROUP BY, WHERE o ROLLBACK.</p>'
        : filtered
            .map(
              (e) => `
              <article class="schema-card" style="padding:12px; display:grid; gap:6px;">
                <div style="display:flex; justify-content:space-between; align-items:baseline; gap:8px;">
                  <h3 style="margin:0; color:var(--jade); font-size:0.95rem;">${escapeHtml(e.command)}</h3>
                  <span style="font-size:0.72rem; color:var(--amber);">${escapeHtml(e.category)}</span>
                </div>
                <div style="font-size:0.84rem; font-weight:600; color:var(--text);">${escapeHtml(e.summary)}</div>
                <div style="font-size:0.81rem; color:var(--text-muted);">${escapeHtml(e.howItWorks)}</div>
                <pre class="lesson-code" style="margin:2px 0;">${escapeHtml(e.syntax)}\n\n-- Ejemplo (sobre otros datos):\n${escapeHtml(e.example)}</pre>
                <div style="font-size:0.78rem; color:#ffbe98;"><strong>Error común:</strong> ${escapeHtml(e.commonMistake)}</div>
                ${e.tsqlNote ? `<div style="font-size:0.77rem; color:var(--info);"><strong>En SQL Server (T-SQL):</strong> ${escapeHtml(e.tsqlNote)}</div>` : ''}
              </article>
            `,
            )
            .join('');

    container.innerHTML = `
      <div style="display:grid; gap:10px;">
        <div class="progress-pill" style="justify-self:start;">✓ Consulta gratuita: usar la Enciclopedia SQL nunca resta puntos</div>

        <input id="enc-search" type="search" value="${escapeHtml(query)}" placeholder="Buscar comando o concepto (ej. JOIN, HAVING, NULL, BETWEEN, SAVEPOINT)..." style="width:100%; padding:9px 12px; border-radius:8px; background:#090d14; color:var(--text); border:1px solid var(--border); font-size:0.9rem;" />

        <div style="display:flex; gap:6px; flex-wrap:wrap;">${qaButtons}</div>
        <div id="enc-qa-answer" class="feedback-banner" style="margin:0;"></div>

        <div style="display:flex; gap:6px; flex-wrap:wrap;">${catButtons}</div>

        <div style="display:grid; gap:10px; max-height:46vh; overflow-y:auto; padding-right:4px;">
          ${cardsHtml}
        </div>
      </div>
    `;

    const searchInput = container.querySelector('#enc-search') as HTMLInputElement | null;
    if (searchInput) {
      searchInput.focus();
      searchInput.setSelectionRange(searchInput.value.length, searchInput.value.length);
      searchInput.addEventListener('input', () => {
        query = searchInput.value;
        draw();
      });
    }

    container.querySelectorAll<HTMLButtonElement>('[data-enc-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        selectedCat = btn.dataset.encCat ?? 'Todas';
        draw();
      });
    });

    const qaBox = container.querySelector('#enc-qa-answer');
    container.querySelectorAll<HTMLButtonElement>('[data-enc-qa]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const qa = QUICK_QA[Number(btn.dataset.encQa ?? 0)];
        if (qa && qaBox) {
          qaBox.className = 'feedback-banner visible ok';
          qaBox.textContent = `${qa.q} → ${qa.a}`;
        }
      });
    });
  };

  draw();
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
