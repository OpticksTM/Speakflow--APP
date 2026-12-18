const path = require('node:path');
const express = require('express');
const cors = require('cors');
require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });

const db = require('./config/db');
const { pilotAccess } = require('./config/pilotAccess');
const { createTables } = require('./models/initDb');
const { getGroqChatCompletion, getGroqTranslation } = require('./services/groqService');
const { getGeminiChatCompletion, getGeminiTranslation, getGeminiText } = require('./services/geminiService');
const { transcribeAudio, TranscriptionError } = require('./services/transcribeService');
const { synthesizeSpeech } = require('./services/ttsService');

const providers = {
    gemini: { key: 'GEMINI_API_KEY', chat: getGeminiChatCompletion, translate: getGeminiTranslation },
    groq: { key: 'GROQ_API_KEY', chat: getGroqChatCompletion, translate: getGroqTranslation }
};

class RequestError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

function readText(value) {
    return typeof value === 'string' ? value.trim() : '';
}

function readContext(body) {
    const config = body.config || {};
    const startScenario = body.startScenario === true;
    return {
        persona: body.persona || config.persona,
        topic: body.topic || config.topic,
        level: body.level || config.level,
        history: startScenario ? [] : body.history || config.history,
        startScenario
    };
}

function transcriptionPrompt(body) {
    if (body.language === 'pt') return 'Conversa do dia a dia em português brasileiro.';
    if (body.language !== 'en') return undefined;

    const { history } = readContext(body);
    const previous = Array.isArray(history)
        ? history.slice(-12).findLast(turn => ['assistant', 'model', 'ai'].includes(turn?.role))
        : undefined;
    const context = readText(previous?.content || previous?.text).replace(/\s+/g, ' ').slice(0, 160);
    return context ? 'Everyday English conversation. ' + context : 'Everyday English conversation.';
}

function configuredProviders() {
    return Object.keys(providers).filter(name => Boolean(process.env[providers[name].key]));
}

function sendAiError(res, error, heard) {
    const known = error instanceof RequestError;
    if (!known) console.warn('Falha na IA:', error.name, error.status || error.code || '');
    return res.status(known ? error.status : 502).json({
        error: known ? error.message : 'A IA não conseguiu responder agora. Tente novamente.',
        ...(heard ? { heard } : {})
    });
}

let tablesReady;
function ensureTables() {
    tablesReady ??= createTables().catch(error => {
        tablesReady = null;
        throw error;
    });
    return tablesReady;
}

async function saveConversation(userId, provider, prompt, result) {
    if (!db.enabled) return;
    try {
        await ensureTables();
        await db.query(
            'INSERT INTO conversations (user_id, ai_model, prompt, response) VALUES ($1, $2, $3, $4)',
            [userId ?? 1, provider, prompt, typeof result === 'string' ? result : JSON.stringify(result)]
        );
    } catch (error) {
        console.warn('Não foi possível salvar a conversa:', error.code || error.name);
    }
}

async function callAi(operation, text, body, { voiceTranscript = false } = {}) {
    const active = configuredProviders();
    const requested = readText(body.provider || body.config?.provider).toLowerCase();
    if (requested && !Object.hasOwn(providers, requested)) {
        throw new RequestError(400, 'Provedor de IA inválido.');
    }
    if (active.length === 0) {
        throw new RequestError(503, 'Configure GROQ_API_KEY ou GEMINI_API_KEY no backend.');
    }

    const preference = requested || process.env.AI_PROVIDER || 'groq';
    if (active.includes(preference)) {
        active.splice(active.indexOf(preference), 1);
        active.unshift(preference);
    }

    const context = { ...readContext(body), voiceTranscript };
    let lastError;
    for (const provider of active) {
        try {
            const answer = await providers[provider][operation](text, context);
            const result = operation === 'chat' && context.startScenario ? { ...answer, scenarioStarted: true } : answer;
            void saveConversation(body.userId, provider, text, result);
            return result;
        } catch (error) {
            lastError = error;
            console.warn('Provedor indisponível:', provider, error.status || error.code || error.name);
        }
    }
    throw lastError;
}

function sendTranscriptionError(res, error) {
    if (error instanceof TranscriptionError) {
        return res.status(error.status).json({
            error: error.message,
            code: error.code,
            ...(error.heard ? { heard: error.heard } : {})
        });
    }
    console.warn('Falha na transcrição:', error.name, error.status || error.code || '');
    return res.status(502).json({ error: 'Não foi possível transcrever o áudio. Tente novamente.' });
}

function createApp() {
    const app = express();
    if (process.env.SPEAKFLOW_PILOT_PASSWORD) app.use(pilotAccess(process.env.SPEAKFLOW_PILOT_PASSWORD));
    if (process.env.CORS_ORIGIN) app.use(cors({ origin: process.env.CORS_ORIGIN }));

    const textJson = express.json({ limit: '128kb' });
    const audioJson = express.json({ limit: '12mb' });

    app.get('/api/health', (req, res) => {
        res.json({ ok: true, providers: configuredProviders(), transcription: Boolean(process.env.GROQ_API_KEY) });
    });

    app.post('/api/speech', textJson, async (req, res) => {
        const input = readText(req.body?.text);
        if (!input || Array.from(input).length > 200) {
            return res.status(400).json({ error: 'Envie uma frase de até 200 caracteres.' });
        }
        if (!process.env.GROQ_API_KEY) {
            return res.status(503).json({ error: 'A voz neural precisa de uma chave da Groq.' });
        }
        const controller = new AbortController();
        res.on('close', () => {
            if (!res.writableEnded) controller.abort();
        });

        try {
            const audio = await synthesizeSpeech(input, controller.signal);
            if (res.destroyed) return;
            return res.type('audio/wav').set('Cache-Control', 'no-store').send(audio);
        } catch (error) {
            if (res.destroyed) return;
            return sendAiError(res, error);
        }
    });

    app.post('/api/chat', textJson, async (req, res) => {
        const body = req.body || {};
        const message = readText(body.message);
        if (!message || message.length > 2000) {
            return res.status(400).json({ error: 'Envie uma mensagem de até 2.000 caracteres.' });
        }
        try {
            const result = await callAi('chat', message, body);
            return res.json({ ...result, response: result.reply });
        } catch (error) {
            return sendAiError(res, error);
        }
    });

    app.post('/api/translate', textJson, async (req, res) => {
        const body = req.body || {};
        const text = readText(body.text);
        if (!text || text.length > 600) {
            return res.status(400).json({ error: 'Envie um texto de até 600 caracteres.' });
        }
        try {
            return res.json(await callAi('translate', text, body));
        } catch (error) {
            return sendAiError(res, error);
        }
    });

    app.post('/api/transcribe', audioJson, async (req, res) => {
        try {
            return res.json(await transcribeAudio(req.body || {}));
        } catch (error) {
            return sendTranscriptionError(res, error);
        }
    });

    app.post('/api/voice', audioJson, async (req, res) => {
        const body = req.body || {};
        const startedAt = performance.now();
        let heard;
        try {
            ({ text: heard } = await transcribeAudio(
                { audio: body.audio, mimeType: body.mimeType, language: body.language },
                { prompt: transcriptionPrompt(body), review: true }
            ));
        } catch (error) {
            return sendTranscriptionError(res, error);
        }
        const transcribedAt = performance.now();
        try {
            const answer = await callAi('chat', heard, body, { voiceTranscript: true });
            const transcribeMs = Math.round(transcribedAt - startedAt);
            const replyMs = Math.round(performance.now() - transcribedAt);
            res.set('Server-Timing', 'transcribe;dur=' + transcribeMs + ', reply;dur=' + replyMs);
            return res.json({ heard, ...answer });
        } catch (error) {
            return sendAiError(res, error, heard);
        }
    });

    app.post('/api/gemini', textJson, async (req, res) => {
        const message = readText(req.body?.message);
        if (!message || message.length > 2000) {
            return res.status(400).json({ error: 'Envie uma mensagem de até 2.000 caracteres.' });
        }
        if (!process.env.GEMINI_API_KEY) {
            return res.status(503).json({ error: 'Configure GEMINI_API_KEY no backend.' });
        }
        try {
            const response = await getGeminiText(message);
            void saveConversation(req.body.userId, 'gemini', message, response);
            return res.json({ response });
        } catch (error) {
            return sendAiError(res, error);
        }
    });

    app.get('/api/conversations/:userId', async (req, res) => {
        if (!db.enabled) return res.status(503).json({ error: 'O histórico do servidor requer PostgreSQL.' });
        try {
            await ensureTables();
            const result = await db.query(
                'SELECT id, ai_model, prompt, response, created_at FROM conversations WHERE user_id = $1 ORDER BY created_at DESC',
                [req.params.userId]
            );
            return res.json({ total: result.rows.length, conversations: result.rows });
        } catch (error) {
            console.warn('Falha ao buscar histórico:', error.code || error.name);
            return res.status(500).json({ error: 'Não foi possível recuperar o histórico.' });
        }
    });

    app.use('/api', (req, res) => res.status(404).json({ error: 'Rota da API desconhecida.' }));
    app.use(express.static(path.join(__dirname, '../../frontend/dist')));
    app.use((error, req, res, next) => {
        if (res.headersSent) return next(error);
        if (error.type === 'entity.too.large') {
            const audio = ['/api/voice', '/api/transcribe'].includes(req.path);
            return res.status(413).json(audio
                ? { error: 'Áudio muito longo. Fale frases mais curtas.', code: 'AUDIO_TOO_LARGE' }
                : { error: 'Requisição muito grande.' });
        }
        if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'JSON inválido.' });
        console.warn('Erro no servidor:', error.name, error.code || '');
        return res.status(500).json({ error: 'Erro interno do servidor.' });
    });

    return app;
}

if (require.main === module) {
    const port = Number(process.env.PORT || 3000);
    const host = process.env.HOST || '127.0.0.1';
    const server = createApp().listen(port, host);
    server.once('listening', () => console.log('SpeakFlow em http://' + host + ':' + port));
    server.once('error', error => {
        console.error('Não foi possível iniciar o SpeakFlow:', error.code || error.name);
        process.exitCode = 1;
    });
}

module.exports = { createApp };
