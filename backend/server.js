const express = require("express");
const multer = require("multer");
const pdfParse = require("pdf-parse");
const axios = require("axios");
const fs = require("fs");
const path = require("path");
const { Document, Packer, Paragraph } = require("docx");
const PDFDocument = require("pdfkit");

const upload = multer({ dest: "uploads/" });
const app = express();
app.use(express.json());

const OUTPUTS_DIR = path.join(__dirname, "outputs");
if (!fs.existsSync(OUTPUTS_DIR)) fs.mkdirSync(OUTPUTS_DIR);

let statusAtual = {
  etapa: "Pronto para novo envio",
  progresso: 0,
  mensagem: "Aguardando upload do arquivo",
};

app.get("/api/status", (req, res) => {
  res.json(statusAtual);
});

async function gerarDocx(titulo, palavrasChave, topicos, caminho) {
  const doc = new Document();
  doc.addSection({
    children: [
      new Paragraph({ text: titulo, heading: "Heading1" }),
      new Paragraph({ text: "Palavras-chave: " + palavrasChave.join(", ") }),
      ...topicos.map((top, i) => new Paragraph({ text: `${i + 1}. ${top}` })),
    ]
  });
  const buffer = await Packer.toBuffer(doc);
  fs.writeFileSync(caminho, buffer);
}

async function gerarPdf(titulo, palavrasChave, topicos, caminho) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument();
    const stream = fs.createWriteStream(caminho);
    doc.pipe(stream);
    doc.fontSize(22).text(titulo, { underline: true });
    doc.moveDown();
    doc.fontSize(14).text("Palavras-chave: " + palavrasChave.join(", "));
    doc.moveDown();
    topicos.forEach((topico, i) => doc.text(`${i + 1}. ${topico}`));
    doc.end();
    stream.on("finish", resolve);
    stream.on("error", reject);
  });
}

async function gerarTxt(titulo, palavrasChave, topicos, caminho) {
  const content = [
    titulo,
    "",
    "Palavras-chave: " + palavrasChave.join(", "),
    "",
    "Tópicos:",
    ...topicos.map((t, i) => `${i + 1}. ${t}`),
  ].join("\n");
  fs.writeFileSync(caminho, content);
}

// Endpoint principal: recebe arquivo e inicia processo
app.post("/api/upload", upload.single("pdf"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Nenhum arquivo enviado", type: "no_file" });

  const { alteracoes = "", formato = "pdf" } = req.body;

  try {
    statusAtual = { etapa: "Recebendo arquivo", progresso: 10, mensagem: "Arquivo recebido no backend." };
    const dataBuffer = fs.readFileSync(req.file.path);
    statusAtual = { etapa: "Extraindo texto do PDF", progresso: 30, mensagem: "Extração de texto em andamento." };
    const data = await pdfParse(dataBuffer);
    const textoExtraido = data.text;

    if (!textoExtraido || textoExtraido.trim().length < 10)
      return res.status(400).json({ error: "PDF vazio ou ilegível.", type: "empty_pdf" });

    statusAtual = { etapa: "Enviando para IA (n8n)", progresso: 50, mensagem: "Processamento pela inteligência artificial." };
    const n8nResponse = await axios.post(
      "https://n8n.iatizeiro.online/webhook-test/novo-artigo",
      {
        texto: textoExtraido,
        alteracoes,
        formato
      }
    );
    const resultado = n8nResponse.data;

    statusAtual = { etapa: "Gerando arquivo final", progresso: 75, mensagem: "Gerando arquivo para download." };
    const nomeArquivo = `publicacao_${Date.now()}.${formato}`;
    const caminhoArquivo = path.join(OUTPUTS_DIR, nomeArquivo);

    if (formato === "pdf") {
      await gerarPdf(resultado.titulo_otimizado, resultado.palavras_chave, resultado.topicos, caminhoArquivo);
    } else if (formato === "docx") {
      await gerarDocx(resultado.titulo_otimizado, resultado.palavras_chave, resultado.topicos, caminhoArquivo);
    } else {
      await gerarTxt(resultado.titulo_otimizado, resultado.palavras_chave, resultado.topicos, caminhoArquivo);
    }
    fs.unlinkSync(req.file.path);

    statusAtual = { etapa: "Concluído", progresso: 100, mensagem: "Processo finalizado com sucesso." };

    res.json({
      resumo: resultado,
      arquivo_url: `/download/${nomeArquivo}`
    });
  } catch (error) {
    statusAtual = { etapa: "Erro", progresso: 0, mensagem: "Erro no processamento.", error: error.message };
    console.error("Erro upload:", error);
    res.status(500).json({ error: error.message, type: "server" });
  }
});

// Endpoint para download do arquivo gerado
app.get("/download/:filename", (req, res) => {
  const filename = req.params.filename;
  const filepath = path.join(OUTPUTS_DIR, filename);
  res.download(filepath, (err) => {
    if (err) res.status(404).send("Arquivo não encontrado.");
  });
});

app.listen(3001, () => console.log("Backend rodando na porta 3001"));
