const { GoogleGenAI, ThinkingLevel } = require('@google/genai');
const { buildSystemInstruction, buildTurns } = require('../utils/prompt');
const { parseAiJson, normalizeAiResponse } = require('../utils/aiJson');
const { buildTranslateInstruction, normalizeTranslation } = require('../utils/translate');

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';

let client;
async function generate(contents, config = {}) {
    client ??= new GoogleGenAI({
        apiKey: process.env.GEMINI_API_KEY,
        httpOptions: { timeout: 10000, retryOptions: { attempts: 1 } }
    });

    const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;
    const response = await client.models.generateContent({
        model,
        contents,
        config: {
            maxOutputTokens: 1024,
            ...(model === DEFAULT_MODEL ? { thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL } } : {}),
            ...config
        }
    });
    return response.text;
}

async function getGeminiChatCompletion(message, context) {
    const contents = buildTurns(context.history, message).map(({ role, content }) => ({
        role: role === 'assistant' ? 'model' : 'user',
        parts: [{ text: content }]
    }));

    const raw = await generate(contents, {
        systemInstruction: buildSystemInstruction(context),
        responseMimeType: 'application/json'
    });
    return normalizeAiResponse(parseAiJson(raw), message);
}

async function getGeminiTranslation(text, context) {
    const raw = await generate(text, {
        systemInstruction: buildTranslateInstruction(context),
        responseMimeType: 'application/json'
    });
    return normalizeTranslation(parseAiJson(raw), text);
}

module.exports = { getGeminiChatCompletion, getGeminiTranslation, getGeminiText: generate };
