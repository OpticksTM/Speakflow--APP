const Groq = require('groq-sdk');
const { buildSystemInstruction, buildTurns } = require('../utils/prompt');
const { parseAiJson, normalizeAiResponse } = require('../utils/aiJson');
const { buildTranslateInstruction, normalizeTranslation } = require('../utils/translate');

const DEFAULT_MODEL = 'openai/gpt-oss-20b';

let client;
async function generateJson(messages, temperature) {
    client ??= new Groq({ apiKey: process.env.GROQ_API_KEY, timeout: 10000, maxRetries: 0 });
    const model = process.env.GROQ_MODEL || DEFAULT_MODEL;
    const response = await client.chat.completions.create({
        model,
        messages,
        temperature,
        max_completion_tokens: 1024,
        ...(model.startsWith('openai/gpt-oss-') ? { reasoning_effort: 'low' } : {}),
        response_format: { type: 'json_object' }
    });

    return parseAiJson(response.choices?.[0]?.message?.content);
}

async function getGroqChatCompletion(message, context) {
    const data = await generateJson([
        { role: 'system', content: buildSystemInstruction(context) },
        ...buildTurns(context.history, message)
    ], 0.7);
    return normalizeAiResponse(data, message);
}

async function getGroqTranslation(text, context) {
    const data = await generateJson([
        { role: 'system', content: buildTranslateInstruction(context) },
        { role: 'user', content: text }
    ], 0.3);
    return normalizeTranslation(data, text);
}

module.exports = { getGroqChatCompletion, getGroqTranslation };
