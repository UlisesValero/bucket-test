import express from "express"
import multer from "multer"
import dotenv from "dotenv"
import path from 'path'
import { S3Client, PutObjectCommand, GetObjectCommand, ListObjectsV2Command, DeleteObjectCommand } from "@aws-sdk/client-s3";

dotenv.config()
const app = express()
app.use(express.json())

const allowedTypes = ["image/jpeg", "image/png", "application/pdf"]

const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (req, file, cb) => {
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Formato de archivo no permitido"), false)
    }
  },
  limits: { fileSize: 5 * 1024 * 1024 },
})

const s3 = new S3Client({ region: process.env.AWS_REGION })

//REVISAR 
app.post("/upload", upload.single("file"), async (req, res) => {
  const userId = req.body.userId || "anon"
  const timestamp = Date.now()

  try {
    let key, body, contentType

    if (req.file) {
      const extension = path.extname(req.file.originalname).toLowerCase()
      const allowedExtension = [".jpg", ".jpeg", ".png", ".pdf"]
      if (!allowedExtension.includes(extension)) {
        return res.status(400).json({ error: "Extensión de archivo no permitida" })
      }
      const safeFileName = req.file.originalname.replace(/[^a-z0-9.\-_]/gi, "_")
      key = `usuarios/${userId}/${timestamp}_${safeFileName}`
      body = req.file.buffer
      contentType = req.file.mimetype
    } else if (req.body.value) {
        const fileName = req.body.name || "data"
      key = `usuarios/${userId}/${timestamp}_${fileName}.json`
      body = JSON.stringify(req.body.value, null, 2)
      contentType = "application/json"

    } else {
      return res.status(400).json({ error: "No se envió archivo ni JSON" })
    }

    const params = {
      Bucket: process.env.S3_BUCKET_NAME,
      Key: key,
      Body: body,
      ContentType: contentType,
    };

    const result = await s3.send(new PutObjectCommand(params))
    res.json({ message: "Subida correcta", key, result })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: "Error al subir archivo/JSON" })
  }
})

//REVISAR 
app.post("/upload/:uid", upload.single("file"), async (req, res) => {
  const userId = req.params.uid
  const timestamp = Date.now()

  try {
    let key, body, contentType

    if (req.file) {
      const extension = path.extname(req.file.originalname).toLowerCase()
      const allowedExtension = [".jpg", ".jpeg", ".png", ".pdf"]
      if (!allowedExtension.includes(extension)) {
        return res.status(400).json({ error: "Extensión de archivo no permitida" })
      }
      const safeFileName = req.file.originalname.replace(/[^a-z0-9.\-_]/gi, "_")
      key = `usuarios/${userId}/${timestamp}_${safeFileName}`
      body = req.file.buffer
      contentType = req.file.mimetype
    } else if (req.body.value) {
        const fileName = req.body.name || "data"
      key = `usuarios/${userId}/${timestamp}_${fileName}.json`
      body = JSON.stringify(req.body.value, null, 2)
      contentType = "application/json"

    } else {
      return res.status(400).json({ error: "No se envió archivo ni JSON" })
    }

    const params = {
      Bucket: process.env.S3_BUCKET_NAME,
      Key: key,
      Body: body,
      ContentType: contentType,
    };

    const result = await s3.send(new PutObjectCommand(params))
    res.json({ message: "Subida correcta", key, result })
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: "Error al subir archivo/JSON" })
  }
})

//UNIFICAR LOS "GET"
//TRAE UNICAMENTE LAS CARPETAS DENTRO DEL BUCKET (En este caso, los usuarios)
app.get("/folders", async (req, res) => {
  try {
    const result = await s3.send(new ListObjectsV2Command({
      Bucket: process.env.S3_BUCKET_NAME,
      Prefix: "usuarios/",
      Delimiter: "/",
    }))

    const folders = result.CommonPrefixes?.map(p => p.Prefix) || []
    res.json(folders)
  } catch (err) {
    console.error(err)
    res.status(500).json({ error: "Error al listar carpetas" })
  }
})

//TRAE TODOS LOS ARCHIVOS QUE HAYAN DENTRO DE LAS CARPETAS DEL BUCKET
app.get("/files", async (req, res) => {
    try {
        const result = await s3.send(new ListObjectsV2Command({
            Bucket: process.env.S3_BUCKET_NAME,
        }));

        res.json(result.Contents?.map(obj => obj.Key) || []);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Error al listar archivos" });
    }
});

// 📥 Descargar archivo
app.get("/download/:key", async (req, res) => {
    try {
        const { Body } = await s3.send(new GetObjectCommand({
            Bucket: process.env.S3_BUCKET_NAME,
            Key: req.params.key,
        }));

        Body.pipe(res);
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Error al descargar archivo" });
    }
});

// 🗑️ Eliminar archivo
app.delete("/delete/:key", async (req, res) => {
    try {
        await s3.send(new DeleteObjectCommand({
            Bucket: process.env.S3_BUCKET_NAME,
            Key: req.params.key,
        }));

        res.json({ message: `Archivo ${req.params.key} eliminado` });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Error al eliminar archivo" });
    }
});

app.listen(process.env.PORT, () => {
    console.log(`✅ Servidor corriendo en http://localhost:${process.env.PORT}`);
});
