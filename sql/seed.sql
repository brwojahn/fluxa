USE fluxa;

START TRANSACTION;

-- Dados fictícios para desenvolvimento local. Execute schema.sql primeiro.
INSERT INTO fornecedores (codigo, nome)
SELECT '001', 'Fazenda Serra Alta' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM fornecedores WHERE codigo = '001');

INSERT INTO fornecedores (codigo, nome)
SELECT '002', 'Cooperativa Vale Verde' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM fornecedores WHERE codigo = '002');

INSERT INTO fornecedores (codigo, nome)
SELECT '003', 'Sítio Pedra Branca' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM fornecedores WHERE codigo = '003');

INSERT INTO fornecedores (codigo, nome)
SELECT '004', 'Fazenda Santa Rita' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM fornecedores WHERE codigo = '004');

INSERT INTO fornecedores (codigo, nome)
SELECT '005', 'Cooperativa Mantiqueira' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM fornecedores WHERE codigo = '005');

INSERT INTO fornecedores (codigo, nome)
SELECT '006', 'Sítio Boa Vista' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM fornecedores WHERE codigo = '006');

INSERT INTO clientes (nome, pais, email)
SELECT 'Cliente Demonstração', 'Brasil', 'cliente.demo@example.com' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM clientes WHERE email = 'cliente.demo@example.com');

INSERT INTO clientes (nome, pais, email)
SELECT 'Importadora Exemplo', 'Alemanha', 'importadora.demo@example.com' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM clientes WHERE email = 'importadora.demo@example.com');

INSERT INTO amostras
  (codigo, fornecedor_id, classificacao, data_recebimento, quantidade_recebida, localizacao, observacoes)
SELECT '001-1', f.id, 'Arábica - bebida especial', '2026-11-03', 1.000, 'Estante A1', 'Lote de demonstração'
FROM fornecedores f
WHERE f.codigo = '001'
  AND NOT EXISTS (SELECT 1 FROM amostras WHERE codigo = '001-1');

INSERT INTO amostras
  (codigo, fornecedor_id, classificacao, data_recebimento, quantidade_recebida, localizacao, observacoes)
SELECT '002-1', f.id, 'Arábica - bebida fina', '2026-11-06', 2.500, 'Estante B2', 'Lote de demonstração'
FROM fornecedores f
WHERE f.codigo = '002'
  AND NOT EXISTS (SELECT 1 FROM amostras WHERE codigo = '002-1');

INSERT INTO envios
  (amostra_id, cliente_id, pais_destino, data_envio, quantidade_enviada, referencia, observacoes)
SELECT a.id, c.id, c.pais, '2025-02-01', 0.250, 'PEDIDO-DEMO-001', 'Envio de demonstração'
FROM amostras a
JOIN clientes c ON c.email = 'cliente.demo@example.com'
WHERE a.codigo = '001-1'
  AND NOT EXISTS (
    SELECT 1 FROM envios e
    WHERE e.amostra_id = a.id AND e.cliente_id = c.id AND e.referencia = 'PEDIDO-DEMO-001'
  );

COMMIT;
