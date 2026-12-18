const Groq = require('groq-sdk');

let client;
async function synthesizeSpeech(text, signal) {
    client ??= new Groq({ apiKey: process.env.GROQ_API_KEY, timeout: 6500, maxRetries: 0 });
    const response = await client.audio.speech.create({
        model: 'canopylabs/orpheus-v1-english',
        voice: process.env.GROQ_TTS_VOICE || 'troy',
        input: text,
        response_format: 'wav'
    }, { signal });
    return Buffer.from(await response.arrayBuffer());
}

module.exports = { synthesizeSpeech };
