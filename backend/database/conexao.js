const path = require('node:path');

if (process.env.DB_DRIVER === 'mysql') {
  const mysql = require('mysql2/promise');
  const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'fluxa',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    dateStrings: true,
  });

  async function testarConexao() {
    const connection = await pool.getConnection();
    try { await connection.query('SELECT 1'); } finally { connection.release(); }
  }

  module.exports = { pool, testarConexao };
} else {
  const fs = require('node:fs');
  const { DatabaseSync } = require('node:sqlite');
  const dbPath = process.env.SQLITE_PATH || path.join(__dirname, '..', 'data', 'fluxa.sqlite');
  fs.mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');

  const oldDemoSchema = db.prepare("SELECT 1 AS present FROM sqlite_master WHERE type = 'table' AND name = 'fornecedores'").get();
  if (oldDemoSchema) {
    db.exec(`UPDATE amostras SET codigo = substr(codigo, 5) WHERE codigo LIKE 'FOR-%';
      UPDATE fornecedores SET codigo = substr(codigo, 5) WHERE codigo LIKE 'FOR-%';
      UPDATE fornecedores SET nome = CASE codigo
        WHEN '001' THEN 'Fazenda Serra Alta' WHEN '002' THEN 'Cooperativa Vale Verde' ELSE nome END;
      UPDATE amostras SET data_recebimento = '2026-11-03' WHERE codigo = '001-1';
      UPDATE amostras SET data_recebimento = '2026-11-06' WHERE codigo = '002-1';`);
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS perfis (id INTEGER PRIMARY KEY, nome TEXT NOT NULL UNIQUE);
    CREATE TABLE IF NOT EXISTS usuarios (
      id INTEGER PRIMARY KEY, nome TEXT NOT NULL, email TEXT NOT NULL UNIQUE,
      senha_hash TEXT NOT NULL, perfil_id INTEGER NOT NULL REFERENCES perfis(id),
      ativo INTEGER NOT NULL DEFAULT 1, criado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      atualizado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS fornecedores (
      id INTEGER PRIMARY KEY, codigo TEXT NOT NULL UNIQUE, nome TEXT NOT NULL,
      criado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS clientes (
      id INTEGER PRIMARY KEY, nome TEXT NOT NULL, pais TEXT, email TEXT,
      criado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS amostras (
      id INTEGER PRIMARY KEY, codigo TEXT NOT NULL UNIQUE,
      fornecedor_id INTEGER NOT NULL REFERENCES fornecedores(id), classificacao TEXT,
      data_recebimento TEXT NOT NULL, quantidade_recebida NUMERIC NOT NULL CHECK(quantidade_recebida > 0),
      localizacao TEXT, observacoes TEXT, registrado_por INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
      criado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS envios (
      id INTEGER PRIMARY KEY, amostra_id INTEGER NOT NULL REFERENCES amostras(id),
      cliente_id INTEGER NOT NULL REFERENCES clientes(id), pais_destino TEXT, data_envio TEXT NOT NULL,
      quantidade_enviada NUMERIC NOT NULL CHECK(quantidade_enviada > 0), referencia TEXT,
      responsavel_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL, observacoes TEXT,
      criado_em TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    INSERT OR IGNORE INTO perfis(id, nome) VALUES (1, 'administrador'), (2, 'funcionario');
    INSERT OR IGNORE INTO fornecedores(codigo, nome) VALUES
      ('001', 'Fazenda Serra Alta'), ('002', 'Cooperativa Vale Verde'),
      ('003', 'Sítio Pedra Branca'), ('004', 'Fazenda Santa Rita'),
      ('005', 'Cooperativa Mantiqueira'), ('006', 'Sítio Boa Vista');
    INSERT INTO clientes(nome, pais, email)
      SELECT 'Cliente Demonstração', 'Brasil', 'cliente.demo@example.com'
      WHERE NOT EXISTS (SELECT 1 FROM clientes WHERE email = 'cliente.demo@example.com');
    INSERT INTO clientes(nome, pais, email)
      SELECT 'Importadora Exemplo', 'Alemanha', 'importadora.demo@example.com'
      WHERE NOT EXISTS (SELECT 1 FROM clientes WHERE email = 'importadora.demo@example.com');
    INSERT INTO amostras(codigo, fornecedor_id, classificacao, data_recebimento, quantidade_recebida, localizacao, observacoes)
      SELECT '001-1', id, 'Arábica - bebida especial', '2026-11-03', 1.000, 'Estante A1', 'Lote de demonstração'
      FROM fornecedores WHERE codigo = '001' AND NOT EXISTS (SELECT 1 FROM amostras WHERE codigo = '001-1');
    INSERT INTO amostras(codigo, fornecedor_id, classificacao, data_recebimento, quantidade_recebida, localizacao, observacoes)
      SELECT '002-1', id, 'Arábica - bebida fina', '2026-11-06', 2.500, 'Estante B2', 'Lote de demonstração'
      FROM fornecedores WHERE codigo = '002' AND NOT EXISTS (SELECT 1 FROM amostras WHERE codigo = '002-1');
    INSERT INTO envios(amostra_id, cliente_id, pais_destino, data_envio, quantidade_enviada, referencia, observacoes)
      SELECT a.id, c.id, c.pais, '2026-11-14', 0.250, 'PEDIDO-DEMO-001', 'Envio de demonstração'
      FROM amostras a JOIN clientes c ON c.email = 'cliente.demo@example.com'
      WHERE a.codigo = '001-1' AND NOT EXISTS
      (SELECT 1 FROM envios e WHERE e.amostra_id = a.id AND e.cliente_id = c.id AND e.referencia = 'PEDIDO-DEMO-001');
  `);

  const demoSamples = [
    ['001-1', '001', 'Arábica · bebida especial', '2026-11-03', 1.0, 'Estante A1'],
    ['001-2', '001', 'Arábica · natural', '2026-10-18', 1.75, 'Estante A2'],
    ['001-3', '001', 'Arábica · cereja descascado', '2026-11-21', 2.2, 'Estante A3'],

    ['002-1', '002', 'Arábica · bebida fina', '2026-11-06', 2.5, 'Estante B2'],
    ['002-2', '002', 'Arábica · fermentação controlada', '2026-10-24', 3.0, 'Estante B1'],
    ['002-3', '002', 'Catuaí · bebida fina', '2026-11-17', 1.4, 'Estante B3'],
    ['003-1', '003', 'Arábica · honey', '2026-10-12', 2.0, 'Estante C1'],
    ['003-2', '003', 'Bourbon amarelo · natural', '2026-11-09', 1.25, 'Estante C2'],
    ['004-1', '004', 'Arábica · cereja descascado', '2026-10-30', 2.75, 'Estante D1'],
    ['004-2', '004', 'Mundo Novo · natural', '2026-11-25', 1.8, 'Estante D2'],
    ['005-1', '005', 'Arábica · bebida especial', '2026-10-06', 3.5, 'Estante E1'],
    ['005-2', '005', 'Catuaí vermelho · honey', '2026-11-12', 2.1, 'Estante E2'],
    ['006-1', '006', 'Arábica · fermentado', '2026-10-21', 1.6, 'Estante F1'],
    ['006-2', '006', 'Bourbon · bebida fina', '2026-11-28', 2.4, 'Estante F2'],
  ];
  const addSample = db.prepare(`INSERT OR IGNORE INTO amostras
    (codigo, fornecedor_id, classificacao, data_recebimento, quantidade_recebida, localizacao, observacoes)
    SELECT ?, f.id, ?, ?, ?, ?, 'Registro fictício para demonstração'
    FROM fornecedores f WHERE f.codigo = ?`);
  for (const [code, supplier, type, date, quantity, location] of demoSamples) {
    addSample.run(code, type, date, quantity, location, supplier);
  }

  const demoClients = [
    ['Cliente Demonstração', 'Brasil', 'cliente.demo@example.com'],
    ['Importadora Exemplo', 'Alemanha', 'importadora.demo@example.com'],
    ['Tostadores Aurora', 'Brasil', 'compras@aurora.example.com'],
    ['Café do Atlântico', 'Portugal', 'origens@atlantico.example.com'],
    ['Nord Roast GmbH', 'Alemanha', 'green@nordroast.example.com'],
    ['Maison du Grain', 'França', 'achat@maisongrain.example.com'],
    ['Pacific Coffee Lab', 'Japão', 'sourcing@pacificlab.example.com'],
    ['Andes Specialty', 'Chile', 'cafe@andesspecialty.example.com'],
  ];
  const addClient = db.prepare(`INSERT INTO clientes(nome, pais, email)
    SELECT ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM clientes WHERE email = ?)`);
  for (const [name, country, email] of demoClients) addClient.run(name, country, email, email);

  const demoShipments = [
    ['001-1', 'cliente.demo@example.com', '2026-11-14', .250, 'PEDIDO-DEMO-001'],
    ['001-2', 'compras@aurora.example.com', '2026-11-18', .500, 'PEDIDO-DEMO-002'],
    ['002-1', 'green@nordroast.example.com', '2026-11-20', .750, 'PEDIDO-DEMO-003'],

    ['002-2', 'origens@atlantico.example.com', '2026-11-22', 1.0, 'PEDIDO-DEMO-004'],
    ['003-1', 'achat@maisongrain.example.com', '2026-11-23', .300, 'PEDIDO-DEMO-005'],
    ['004-1', 'sourcing@pacificlab.example.com', '2026-11-26', .625, 'PEDIDO-DEMO-006'],
    ['005-1', 'cafe@andesspecialty.example.com', '2026-11-29', .450, 'PEDIDO-DEMO-007'],
    ['006-1', 'compras@aurora.example.com', '2026-11-30', .200, 'PEDIDO-DEMO-008'],
  ];
  const addShipment = db.prepare(`INSERT INTO envios
    (amostra_id, cliente_id, pais_destino, data_envio, quantidade_enviada, referencia, observacoes)
    SELECT a.id, c.id, c.pais, ?, ?, ?, 'Envio fictício para demonstração'
    FROM amostras a, clientes c WHERE a.codigo = ? AND c.email = ?
    AND NOT EXISTS (SELECT 1 FROM envios WHERE referencia = ?)`);
  for (const [sample, email, date, quantity, reference] of demoShipments) {
    addShipment.run(date, quantity, reference, sample, email, reference);
  }

  function sqliteError(error) {
    if (error.code === 'ERR_SQLITE_CONSTRAINT_UNIQUE') error.code = 'ER_DUP_ENTRY';
    if (error.code === 'ERR_SQLITE_CONSTRAINT_FOREIGNKEY') error.code = 'ER_NO_REFERENCED_ROW_2';
    if (error.code === 'ERR_SQLITE_CONSTRAINT_TRIGGER') error.code = 'ER_ROW_IS_REFERENCED_2';
    return error;
  }

  function run(sql, params = []) {
    const normalized = sql.replace(/\s+FOR UPDATE\b/gi, '');
    if (/^\s*SELECT\s+GET_LOCK\(/i.test(normalized)) return [{ adquirido: 1 }];
    if (/^\s*SELECT\s+RELEASE_LOCK\(/i.test(normalized)) return [{ released: 1 }];
    try {
      const statement = db.prepare(normalized);
      if (/^\s*(SELECT|PRAGMA|WITH)\b/i.test(normalized)) return statement.all(...params);
      const result = statement.run(...params);
      return { insertId: Number(result.lastInsertRowid), affectedRows: result.changes };
    } catch (error) { throw sqliteError(error); }
  }

  const connection = {
    execute: async (sql, params) => {
      const result = run(sql, params);
      return Array.isArray(result) ? [result, []] : [result, undefined];
    },
    query: async (sql, params) => {
      const result = run(sql, params);
      return Array.isArray(result) ? [result, []] : [result, undefined];
    },
    beginTransaction: async () => db.exec('BEGIN'),
    commit: async () => db.exec('COMMIT'),
    rollback: async () => db.exec('ROLLBACK'),
    release: () => {},
  };
  const pool = {
    execute: connection.execute,
    query: connection.query,
    getConnection: async () => connection,
    end: async () => db.close(),
  };

  module.exports = { pool, testarConexao: async () => db.prepare('SELECT 1').get() };
}
