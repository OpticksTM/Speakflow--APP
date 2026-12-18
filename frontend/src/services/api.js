// frontend/src/services/api.js

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';
const REQUEST_TIMEOUT_MS = 35000;

export async function getAiHealth(signal) {
    const response = await fetch(API_BASE_URL + '/health', { cache: 'no-store', signal });
    if (!response.ok) throw new Error('O backend não respondeu à verificação.');
    const data = await response.json();
    if (data?.ok !== true || !Array.isArray(data.providers)) throw new Error('A verificação retornou uma resposta inválida.');
    return data;
}

// POST em JSON com timeout e mensagens de erro úteis. Devolve o JSON puro da raiz.
// Em caso de erro, o Error traz: code (ex.: "NO_SPEECH"), status e data (corpo da resposta).
async function postJson(path, payload) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
        const response = await fetch(`${API_BASE_URL}${path}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify(payload)
        });

        let data = null;
        try {
            data = await response.json();
        } catch {
            data = null;
        }

        if (!response.ok) {
            const base = (data && (data.error || data.erro)) || `Erro ${response.status} ao comunicar com a IA`;
            const details = data && data.details ? ` (${String(data.details).slice(0, 160)})` : '';
            const error = new Error(base + details);
            error.code = data && data.code;
            error.status = response.status;
            error.data = data;
            throw error;
        }

        if (!data || typeof data !== 'object') {
            throw new Error('Resposta inválida do servidor.');
        }

        return data;
    } catch (error) {
        if (error.name === 'AbortError') {
            throw new Error('A IA demorou demais para responder. Tente novamente.');
        }
        if (error instanceof TypeError) {
            throw new Error('Não foi possível conectar ao servidor. O backend está rodando?');
        }
        throw error;
    } finally {
        clearTimeout(timeoutId);
    }
}

// Chat livre (texto). Devolve:
// { userLanguage, userTranslation, correction, reply, translation, suggestions: [{ en, pt }] }
export async function sendChatMessage({ message, history = [], persona, topic, level, provider, startScenario, config = {} }) {
    return postJson('/chat', {
        message,
        history,
        startScenario,
        provider: provider || config.provider,
        persona: persona || config.persona || 'alex',
        topic: topic || config.topic || 'diário',
        level: level || config.level || 'iniciante'
    });
}

// Voz -> conversa. O servidor usa o idioma selecionado para transcrever e responder.
// Devolve o mesmo formato do chat, mais "heard" (o que foi ouvido).
export async function sendVoiceMessage({ audio, mimeType, language, history = [], persona, topic, level, provider, startScenario, config = {} }) {
    return postJson('/voice', {
        audio,
        mimeType,
        language,
        history,
        startScenario,
        provider: provider || config.provider,
        persona: persona || config.persona || 'alex',
        topic: topic || config.topic || 'diário',
        level: level || config.level || 'iniciante'
    });
}

// Só transcreve (usado no treino "Repetir"). Devolve { text }.
export async function transcribeAudio({ audio, mimeType, language }) {
    return postJson('/transcribe', { audio, mimeType, language });
}

// Frase rápida (português -> inglês). Devolve:
// { original, english, alternatives: [{ label, en }], tip }
export async function translatePhrase({ text, topic, level, provider, config = {} }) {
    return postJson('/translate', {
        text,
        provider: provider || config.provider,
        topic: topic || config.topic || 'diário',
        level: level || config.level || 'iniciante'
    });
}

export async function requestCoachSpeech(text, signal) {
    const response = await fetch(API_BASE_URL + '/speech', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
        signal
    });
    if (!response.ok || !response.headers.get('Content-Type')?.startsWith('audio/')) {
        throw new Error('A voz neural não está disponível.');
    }
    return response.blob();
}
