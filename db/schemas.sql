-- Tabela principal de publicações
CREATE TABLE publicacoes (
  id SERIAL PRIMARY KEY,
  titulo VARCHAR(255) NOT NULL,
  status VARCHAR(30) DEFAULT 'aguardando', -- 'aguardando', 'aprovado', 'revisao'
  descricao TEXT,                         -- resumo geral ou descrição para busca
  formato_preferido VARCHAR(10) NOT NULL DEFAULT 'pdf', -- formato escolhido pelo usuário
  data_criacao TIMESTAMP DEFAULT NOW()
);

-- Tabela para armazenar o arquivo em diferentes formatos (binário ou URL)
CREATE TABLE arquivos_publicacao (
  id SERIAL PRIMARY KEY,
  id_publicacao INTEGER REFERENCES publicacoes(id) ON DELETE CASCADE,
  nome_arquivo VARCHAR(255),
  caminho_arquivo TEXT,      -- caminho ou URL para download no backend
  tipo_arquivo VARCHAR(10), -- pdf, docx, txt, etc
  data_upload TIMESTAMP DEFAULT NOW()
);

-- Alternativa para armazenar binários no banco (opcional)
-- Usar BYTEA em vez de caminho_arquivo para salvar conteúdo diretamente
-- caminho_arquivo pode ser NULL nesse caso

-- Índice para buscas por título
CREATE INDEX idx_titulo ON publicacoes USING gin(to_tsvector('portuguese', titulo));

-- Índice para texto de descrição/resumo
CREATE INDEX idx_descricao ON publicacoes USING gin(to_tsvector('portuguese', descricao));
