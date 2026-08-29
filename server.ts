import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

let aiClient: GoogleGenAI | null = null;
function getAIClient(): GoogleGenAI {
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return aiClient;
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  // Increase body limit for image payloads
  app.use(express.json({ limit: '30mb' }));
  app.use(express.urlencoded({ extended: true, limit: '30mb' }));

  // API Health check
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'GrodChat Server', time: new Date().toISOString() });
  });

  // Admin Verification Endpoint (Secure server-side validation)
  app.post('/api/admin/verify', (req, res) => {
    const { password } = req.body;
    const expectedPassword = (process.env.ADMIN_PASSWORD || '9472').trim();
    if (password && String(password).trim() === expectedPassword) {
      const token = `grod_adm_${Date.now()}_${Math.random().toString(36).substring(2, 10)}`;
      return res.json({ success: true, token });
    }
    return res.status(401).json({ success: false, error: 'Yetkisiz erişim: Hatalı admin şifresi.' });
  });

  // ImgBB Upload Proxy Endpoint (Protected server-side key)
  app.post('/api/upload', async (req, res) => {
    try {
      const apiKey = process.env.IMGBB_API_KEY;
      if (!apiKey) {
        return res.status(500).json({
          success: false,
          error: 'IMGBB_API_KEY sunucuda tanımlanmamış. Lütfen ortam değişkenlerini kontrol edin.',
        });
      }

      const { image, name } = req.body;
      if (!image || typeof image !== 'string') {
        return res.status(400).json({
          success: false,
          error: 'Geçerli bir görsel verisi sağlanmadı.',
        });
      }

      // Clean base64 header if present (e.g. data:image/jpeg;base64,...)
      let base64Data = image;
      if (image.includes(';base64,')) {
        base64Data = image.split(';base64,')[1];
      }

      if (!base64Data || base64Data.length < 50) {
        return res.status(400).json({
          success: false,
          error: 'Görsel verisi bozuk veya çok küçük.',
        });
      }

      // Send to ImgBB API
      const formParams = new URLSearchParams();
      formParams.append('image', base64Data);
      if (name) {
        formParams.append('name', String(name).slice(0, 80));
      }

      const imgbbResponse = await fetch(
        `https://api.imgbb.com/1/upload?key=${encodeURIComponent(apiKey.trim())}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: formParams.toString(),
        }
      );

      const data = await imgbbResponse.json();

      if (!imgbbResponse.ok || !data || !data.success) {
        const errorDetail = data?.error?.message || 'Fotoğraf yüklenemedi.';
        return res.status(imgbbResponse.status || 400).json({
          success: false,
          error: errorDetail,
        });
      }

      const directUrl = data.data?.display_url || data.data?.url || data.data?.image?.url;
      return res.json({
        success: true,
        url: directUrl,
        width: data.data?.width,
        height: data.data?.height,
        size: data.data?.size,
        title: data.data?.title,
      });
    } catch (err: any) {
      console.error('Server upload handler error:', err);
      return res.status(500).json({
        success: false,
        error: err.message || 'Fotoğraf yüklenirken beklenmedik bir sunucu hatası oluştu.',
      });
    }
  });

  // Ensure audio uploads directory exists
  const AUDIO_UPLOADS_DIR = path.join('/tmp', 'grodchat_audio');
  if (!fs.existsSync(AUDIO_UPLOADS_DIR)) {
    fs.mkdirSync(AUDIO_UPLOADS_DIR, { recursive: true });
  }

  // Voice Message Audio Upload Endpoint
  app.post('/api/audio/upload', async (req, res) => {
    try {
      const { audio, ext, mimeType } = req.body;
      if (!audio || typeof audio !== 'string') {
        return res.status(400).json({ success: false, error: 'Geçerli bir ses verisi sağlanmadı.' });
      }

      let base64Data = audio;
      if (audio.includes(';base64,')) {
        base64Data = audio.split(';base64,')[1];
      }

      const buffer = Buffer.from(base64Data, 'base64');
      if (buffer.length === 0) {
        return res.status(400).json({ success: false, error: 'Ses verisi boş.' });
      }

      const extension = ext || 'webm';
      const filename = `voice_${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${extension}`;
      const filePath = path.join(AUDIO_UPLOADS_DIR, filename);

      await fs.promises.writeFile(filePath, buffer);

      return res.json({
        success: true,
        url: `/api/audio/${filename}`,
        size: buffer.length,
        mimeType: mimeType || `audio/${extension}`,
      });
    } catch (err: any) {
      console.error('Audio upload handler error:', err);
      return res.status(500).json({
        success: false,
        error: err.message || 'Ses kaydedilirken bir hata oluştu.',
      });
    }
  });

  // Serve Voice Message Audio Files with Range Support
  app.get('/api/audio/:filename', (req, res) => {
    try {
      const filename = req.params.filename;
      if (!filename || filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
        return res.status(400).send('Geçersiz dosya adı.');
      }

      const filePath = path.join(AUDIO_UPLOADS_DIR, filename);
      if (!fs.existsSync(filePath)) {
        return res.status(404).send('Ses dosyası bulunamadı.');
      }

      const stat = fs.statSync(filePath);
      const fileSize = stat.size;
      const range = req.headers.range;

      let contentType = 'audio/webm';
      if (filename.endsWith('.mp4') || filename.endsWith('.m4a')) contentType = 'audio/mp4';
      else if (filename.endsWith('.ogg')) contentType = 'audio/ogg';
      else if (filename.endsWith('.mp3')) contentType = 'audio/mpeg';
      else if (filename.endsWith('.wav')) contentType = 'audio/wav';

      if (range) {
        const parts = range.replace(/bytes=/, '').split('-');
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
        const chunksize = end - start + 1;
        const file = fs.createReadStream(filePath, { start, end });
        const head = {
          'Content-Range': `bytes ${start}-${end}/${fileSize}`,
          'Accept-Ranges': 'bytes',
          'Content-Length': chunksize,
          'Content-Type': contentType,
        };
        res.writeHead(206, head);
        file.pipe(res);
      } else {
        const head = {
          'Content-Length': fileSize,
          'Content-Type': contentType,
          'Accept-Ranges': 'bytes',
        };
        res.writeHead(200, head);
        fs.createReadStream(filePath).pipe(res);
      }
    } catch (err) {
      console.error('Serve audio file error:', err);
      if (!res.headersSent) {
        res.status(500).send('Ses dosyası sunulurken bir hata oluştu.');
      }
    }
  });

  // GrodXG AI Chat Streaming Endpoint (Server-Side Groq API)
  app.post('/api/ai/chat-stream', async (req, res) => {
    try {
      const { prompt, history } = req.body;
      if (!prompt || typeof prompt !== 'string') {
        return res.status(400).json({ success: false, error: 'Mesaj metni gereklidir.' });
      }

      const apiKey = process.env.GROQ_API_KEY;
      if (!apiKey || !apiKey.trim()) {
        return res.status(500).json({
          success: false,
          error: 'GrodXG AI şu anda kullanılamıyor. (GROQ_API_KEY sunucuda tanımlanmamış)',
        });
      }

      const modelName = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';

      // Format conversation history for Groq / OpenAI completions format
      const formattedMessages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
        {
          role: 'system',
          content: `Sen GrodChat platformunun resmi ve doğrulanmış yapay zekâ asistanı GrodXG AI'sın.
GrodChat, kullanıcıların gerçek zamanlı mesajlaştığı modern bir platformdur.
Kullanıcılara her zaman Türkçe, yardımsever, saygılı, net ve zeki bir dille cevap ver.
Cevaplarında Markdown biçimlendirmelerini (örneğin **kalın yazı**, listeler, kod blokları vb.) düzgün ve okunaklı biçimde kullan.
GrodXG AI olarak kullanıcılara samimi ve çözüm odaklı rehberlik et.`,
        },
      ];

      if (Array.isArray(history) && history.length > 0) {
        // Take up to the last 12 messages for relevant context
        for (const item of history.slice(-12)) {
          if (!item.text) continue;
          const role = item.senderId === 'grodxg-ai-bot' || item.senderUsername === 'GrodXG_AI' ? 'assistant' : 'user';
          formattedMessages.push({
            role,
            content: item.text,
          });
        }
      }

      // Append current user prompt
      formattedMessages.push({
        role: 'user',
        content: prompt.trim(),
      });

      const groqResponse = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey.trim()}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: modelName,
          messages: formattedMessages,
          stream: true,
          temperature: 0.7,
        }),
      });

      if (!groqResponse.ok) {
        const errData: any = await groqResponse.json().catch(() => ({}));
        const errMsg = errData?.error?.message || `Groq API hatası (${groqResponse.status})`;
        console.error('Groq API Error Response:', errMsg);
        return res.status(groqResponse.status || 500).json({
          success: false,
          error: `GrodXG AI şu anda yanıt veremiyor: ${errMsg}`,
        });
      }

      // Set Server-Sent Events headers
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      const reader = groqResponse.body?.getReader();
      if (!reader) {
        return res.status(500).json({ success: false, error: 'Groq API yanıt akışı başlatılamadı.' });
      }

      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith(':')) continue;
          if (trimmed === 'data: [DONE]') {
            res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
            continue;
          }
          if (trimmed.startsWith('data: ')) {
            const jsonStr = trimmed.slice(6);
            try {
              const parsed = JSON.parse(jsonStr);
              const chunkText = parsed.choices?.[0]?.delta?.content;
              if (chunkText) {
                res.write(`data: ${JSON.stringify({ text: chunkText })}\n\n`);
              }
            } catch (e) {
              // Ignore incomplete line chunks
            }
          }
        }
      }

      if (buffer.trim() === 'data: [DONE]') {
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      } else if (buffer.trim().startsWith('data: ')) {
        try {
          const parsed = JSON.parse(buffer.trim().slice(6));
          const chunkText = parsed.choices?.[0]?.delta?.content;
          if (chunkText) {
            res.write(`data: ${JSON.stringify({ text: chunkText })}\n\n`);
          }
        } catch (e) {
          // ignore
        }
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (err: any) {
      console.error('GrodXG AI Groq streaming handler error:', err);
      if (!res.headersSent) {
        return res.status(500).json({
          success: false,
          error: err.message || 'AI yanıtı üretilirken bir sunucu hatası oluştu.',
        });
      } else {
        res.write(`data: ${JSON.stringify({ error: err.message || 'AI akışı sırasında hata oluştu.' })}\n\n`);
        res.end();
      }
    }
  });

  // Vite development middleware vs production static files
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GrodChat Full-Stack Server running on port ${PORT}`);
  });
}

startServer();
