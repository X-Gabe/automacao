SELECT 
  p.id, p.titulo, p.status, p.formato_preferido, p.data_criacao,
  a.nome_arquivo, a.caminho_arquivo, a.tipo_arquivo, a.data_upload
FROM 
  publicacoes p
LEFT JOIN 
  arquivos_publicacao a ON p.id = a.id_publicacao
WHERE 
  to_tsvector('portuguese', COALESCE(p.titulo, '') || ' ' || COALESCE(p.descricao, '')) @@ to_tsquery('portuguese', plainto_tsquery('advogados'))
ORDER BY 
  p.data_criacao DESC;
