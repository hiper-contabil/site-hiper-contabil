-- Calculadora da Reforma Tributária. Os registros chegam já cifrados (npm run calculadora).
CREATE TABLE IF NOT EXISTS calc_config(id INTEGER PRIMARY KEY CHECK(id=1), dados TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS calc_itens(id TEXT PRIMARY KEY, iv TEXT NOT NULL, cifra TEXT NOT NULL);
-- consultas erradas: por endereço e do site inteiro
CREATE TABLE IF NOT EXISTS calc_tentativas(chave TEXT PRIMARY KEY, n INTEGER NOT NULL, ate INTEGER NOT NULL);
