const assert = require('node:assert/strict');
const { once } = require('node:events');
const http = require('node:http');
const test = require('node:test');

for (const name of ['GROQ_API_KEY', 'GEMINI_API_KEY', 'DATABASE_URL', 'DB_HOST', 'DB_USER', 'DB_NAME']) {
    process.env[name] = '';
}
process.env.AI_PROVIDER = 'groq';
process.env.GROQ_MODEL = 'openai/gpt-oss-20b';
process.env.GEMINI_MODEL = 'gemini-3.5-flash-lite';
process.env.GROQ_STT_MODEL = 'whisper-large-v3-turbo';

const { createApp } = require('../src/server');

const chat = {
    userLanguage: 'pt',
    userTranslation: 'I would like a coffee.',
    correction: '',
    reply: 'Of course! Would you like milk?',
    translation: 'Claro! Você quer leite?',
    suggestions: [{ en: 'Yes, please.', pt: 'Sim, por favor.' }]
};
const phrase = {
    original: 'Eu queria um café.',
    english: 'I would like a coffee.',
    casual: 'I’ll have a coffee.',
    polite: 'May I have a coffee, please?',
    tip: 'I would like faz pedidos educados.'
};
const voice = { audio: Buffer.alloc(1500, 12).toString('base64'), mimeType: 'audio/webm;codecs=opus' };

async function start(server, t) {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => new Promise(resolve => server.close(resolve)));
    return 'http://127.0.0.1:' + server.address().port;
}

test('API conecta os fluxos de prática aos provedores', async t => {
    let rejectGroq = false;
    let groqCalls = 0;
    let geminiCalls = 0;
    let lastChatRequest;
    let lastTranscriptionRequest;
    const defaultTranscription = { text: phrase.original, segments: [{ no_speech_prob: 0.1 }] };
    let transcription = defaultTranscription;
    const mockProvider = http.createServer(async (req, res) => {
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        const body = Buffer.concat(chunks).toString();
        res.setHeader('Content-Type', 'application/json');

        if (req.url === '/openai/v1/audio/transcriptions') {
            assert.match(body, /whisper-large-v3-turbo/);
            assert.match(body, /audio\.webm/);
            lastTranscriptionRequest = body;
            res.end(JSON.stringify(transcription));
        } else if (req.url === '/openai/v1/chat/completions') {
            groqCalls += 1;
            lastChatRequest = JSON.parse(body);
            if (rejectGroq) {
                res.statusCode = 503;
                res.end(JSON.stringify({ error: { message: 'Provedor indisponível' } }));
            } else {
                const answer = body.includes('say it in English') ? phrase : chat;
                res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(answer) } }] }));
            }
        } else if (req.url.startsWith('/v1beta/models/gemini-3.5-flash-lite:generateContent')) {
            geminiCalls += 1;
            const input = JSON.parse(body);
            const answer = input.generationConfig.responseMimeType ? JSON.stringify(chat) : 'Hello!';
            res.end(JSON.stringify({ candidates: [{ content: { role: 'model', parts: [{ text: answer }] } }] }));
        } else {
            res.statusCode = 404;
            res.end('{}');
        }
    });

    const providerUrl = await start(mockProvider, t);
    process.env.GROQ_BASE_URL = providerUrl;
    process.env.GOOGLE_GEMINI_BASE_URL = providerUrl;

    const baseUrl = await start(http.createServer(createApp()), t);
    async function post(path, body, status = 200) {
        const response = await fetch(baseUrl + '/api/' + path, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        const data = await response.json();
        assert.equal(response.status, status, JSON.stringify(data));
        return data;
    }

    const health = await fetch(baseUrl + '/api/health');
    assert.deepEqual(await health.json(), { ok: true, providers: [], transcription: false });
    assert.match((await post('chat', { message: 'Hello!' }, 503)).error, /GROQ_API_KEY/);
    assert.match((await post('chat', { message: '   ' }, 400)).error, /mensagem/);
    assert.equal((await post('voice', {}, 400)).code, 'NO_AUDIO');
    assert.equal((await post('transcribe', voice, 503)).code, 'STT_UNAVAILABLE');

    process.env.GROQ_API_KEY = 'groq-local-test';
    process.env.GEMINI_API_KEY = 'gemini-local-test';

    const history = Array.from({ length: 26 }, (_, i) => ({
        role: i % 2 ? 'model' : 'user',
        content: 'historic turn ' + i
    }));
    history.push({ role: 'user', content: phrase.original });
    assert.deepEqual(await post('chat', { message: phrase.original, history }), { ...chat, response: chat.reply });
    assert.equal(lastChatRequest.messages.at(-1).content, phrase.original);
    assert.equal(lastChatRequest.messages.filter(turn => turn.content === phrase.original).length, 1);
    assert.equal(lastChatRequest.messages.some(turn => turn.content === 'historic turn 0'), false);
    assert.equal(lastChatRequest.model, 'openai/gpt-oss-20b');
    assert.doesNotMatch(lastChatRequest.messages[0].content, /speech-to-text transcript/);

    const translated = await post('translate', { text: phrase.original });
    assert.equal(translated.english, phrase.english);
    assert.equal(translated.alternatives.length, 2);
    assert.equal((await post('translate', { text: 'a'.repeat(601) }, 400)).english, undefined);
    assert.deepEqual(await post('transcribe', voice), { text: phrase.original });
    assert.deepEqual(await post('voice', voice), { heard: phrase.original, ...chat });
    assert.match(lastChatRequest.messages[0].content, /speech-to-text transcript/);

    const tea = { ...voice, language: 'en', history: [{ role: 'model', content: 'What do you like to drink?' }] };
    transcription = { text: 'A cup of tea.', language: 'english', segments: [{ avg_logprob: -0.15 }] };
    assert.equal((await post('voice', tea)).heard, 'A cup of tea.');
    assert.match(lastTranscriptionRequest, /name="language"\r\n\r\nen\r\n/);
    assert.match(lastTranscriptionRequest, /What do you like to drink\?/);

    const beforeReview = groqCalls;
    transcription = { text: 'Akürb auf Ziel.', language: 'german', segments: [{ avg_logprob: -0.2 }] };
    const wrongLanguage = await post('voice', tea, 422);
    assert.equal(wrongLanguage.code, 'REVIEW_TRANSCRIPT');
    assert.equal(wrongLanguage.heard, transcription.text);

    transcription = { text: 'A cake of tea.', language: 'english', segments: [{ avg_logprob: -1.02 }] };
    assert.equal((await post('voice', tea, 422)).code, 'REVIEW_TRANSCRIPT');
    assert.equal(groqCalls, beforeReview);

    transcription = { ...defaultTranscription, language: 'portuguese' };
    assert.equal((await post('voice', { ...voice, language: 'pt' })).heard, phrase.original);
    assert.match(lastTranscriptionRequest, /name="language"\r\n\r\npt\r\n/);
    transcription = defaultTranscription;


    rejectGroq = true;
    const previousGroqCalls = groqCalls;
    assert.equal((await post('chat', { message: 'Hello!' })).reply, chat.reply);
    assert.equal(groqCalls, previousGroqCalls + 1);
    assert.equal(geminiCalls, 1);
    assert.deepEqual(await post('gemini', { message: 'Hello!' }), { response: 'Hello!' });

    process.env.GEMINI_API_KEY = '';
    assert.equal((await post('voice', voice, 502)).heard, phrase.original);
});

test('não apresenta a própria transcrição como tradução', () => {
    const { normalizeAiResponse } = require('../src/utils/aiJson');
    const heard = 'I am little Buzzy.';
    const result = normalizeAiResponse({ ...chat, userTranslation: heard }, heard);
    assert.equal(result.userTranslation, '');
});

test('conserva a explicação quando há uma correção útil', () => {
    const { normalizeAiResponse } = require('../src/utils/aiJson');
    const response = {
        ...chat,
        userLanguage: 'en',
        correction: 'He goes to work every day.',
        correctionTip: 'Com he, use goes.'
    };
    assert.equal(normalizeAiResponse(response, 'He go to work every day.').correctionTip, response.correctionTip);
    const englishTip = { ...response, correctionTip: 'Use goes for third person singular.' };
    assert.equal(normalizeAiResponse(englishTip, 'He go to work every day.').correctionTip, 'Use “goes” em vez de “go”.');
    assert.equal(normalizeAiResponse(response, 'He goes to work every day.').correctionTip, undefined);
});
