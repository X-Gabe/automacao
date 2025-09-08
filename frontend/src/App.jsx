import React, { useState, useEffect } from "react";
import {
  Container, Typography, Box, Button, TextField, Paper,
  Select, MenuItem, FormControl, InputLabel, CircularProgress,
  Stepper, Step, StepLabel, Alert
} from "@mui/material";
import UploadFileIcon from '@mui/icons-material/UploadFile';
import DownloadIcon from '@mui/icons-material/Download';

const etapas = [
  "Aguardando envio",
  "Recebendo arquivo",
  "Extraindo texto do PDF",
  "Enviando para IA",
  "Gerando arquivo",
  "Concluído",
  "Erro",
];

export default function App() {
  const [file, setFile] = useState(null);
  const [formato, setFormato] = useState("pdf");
  const [alteracoes, setAlteracoes] = useState("");
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState({ etapa: "Aguardando envio", progresso: 0, mensagem: "" });
  const [resumo, setResumo] = useState(null);
  const [downloadUrl, setDownloadUrl] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let interval;
    if (loading) {
      interval = setInterval(async () => {
        try {
          const res = await fetch("http://localhost:3001/api/status");
          const data = await res.json();
          setStatus(data);
          if (data.progresso === 100 || data.etapa === "Erro") {
            setLoading(false);
            if (data.etapa === "Erro") {
              setError(data.mensagem || "Erro no processamento");
              setResumo(null);
            }
          }
        } catch {
          setLoading(false);
          setError("Falha ao obter status");
        }
      }, 1500);
    }
    return () => clearInterval(interval);
  }, [loading]);

  async function handleUpload(e) {
    e.preventDefault();
    if (!file) return;

    setLoading(true);
    setResumo(null);
    setError("");
    setDownloadUrl("");
    setStatus({ etapa: "Recebendo arquivo", progresso: 10, mensagem: "Iniciando upload" });

    const formData = new FormData();
    formData.append("pdf", file);
    formData.append("alteracoes", alteracoes);
    formData.append("formato", formato);

    try {
      const res = await fetch("http://localhost:3001/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Erro desconhecido");
        setLoading(false);
      } else {
        setResumo(data.resumo);
        setDownloadUrl(data.arquivo_url);
        setStatus({ etapa: "Concluído", progresso: 100, mensagem: "Processo concluído" });
      }
    } catch (e) {
      setError("Erro na comunicação com o servidor.");
      setLoading(false);
    }
  }

  function handleReset() {
    setFile(null);
    setAlteracoes("");
    setResumo(null);
    setError("");
    setDownloadUrl("");
    setLoading(false);
    setStatus({ etapa: "Aguardando envio", progresso: 0, mensagem: "" });
  }

  const etapaIndex = etapas.indexOf(status.etapa);
  const activeStep = etapaIndex >= 0 ? etapaIndex : 0;

  return (
    <Container maxWidth="sm" sx={{ marginTop: 5, marginBottom: 5 }}>
      <Paper sx={{ padding: 3, borderRadius: 3}}>
        <Typography variant="h4" textAlign="center" gutterBottom>Automação Jurídica Inteligente</Typography>
        <Stepper activeStep={activeStep} alternativeLabel sx={{ marginBottom: 3 }}>
          {etapas.map(label => (
            <Step key={label}>
              <StepLabel>{label}</StepLabel>
            </Step>
          ))}
        </Stepper>

        <Typography variant="subtitle1" sx={{ marginBottom: 2, textAlign: "center" }}>{status.mensagem}</Typography>

        {error && <Alert severity="error" sx={{ marginBottom: 2 }}>{error}</Alert>}

        {!loading && !resumo && (
          <Box component="form" onSubmit={handleUpload} sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <Button variant="contained" component="label" startIcon={<UploadFileIcon />}>
              {file ? file.name : "Escolher arquivo PDF"}
              <input type="file" hidden accept="application/pdf" onChange={e => setFile(e.target.files[0])} />
            </Button>
            <TextField label="Solicite alterações (opcional)" multiline minRows={2}
              value={alteracoes} onChange={e => setAlteracoes(e.target.value)} />
            <FormControl>
              <InputLabel>Formato</InputLabel>
              <Select value={formato} label="Formato" onChange={e => setFormato(e.target.value)}>
                <MenuItem value="pdf">PDF</MenuItem>
                <MenuItem value="docx">DOCX</MenuItem>
                <MenuItem value="txt">TXT</MenuItem>
              </Select>
            </FormControl>
            <Button type="submit" variant="contained" disabled={!file}>Enviar</Button>
          </Box>
        )}

        {resumo && (
          <>
            <Typography variant="h6" gutterBottom>Resultado</Typography>
            <Paper sx={{ padding: 2, marginBottom: 3, backgroundColor: "#f0f3ff" }}>
              <b>Título: </b>{resumo.titulo_otimizado}<br />
              <b>Palavras-chave: </b>{resumo.palavras_chave?.join(", ")}<br />
              <b>Tópicos:</b>
              <ul>
                {resumo.topicos?.map((t,i) => <li key={i}>{t}</li>)}
              </ul>
            </Paper>
            <Button variant="outlined" href={`http://localhost:3001${downloadUrl}`} target="_blank" sx={{ marginRight: 2 }} startIcon={<DownloadIcon />} download>
              Baixar Arquivo
            </Button>
            <Button variant="contained" color="success" onClick={handleReset}>
              Novo envio
            </Button>
          </>
        )}
      </Paper>
    </Container>
  );
}
