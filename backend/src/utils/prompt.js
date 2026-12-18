// backend/src/utils/prompt.js
// Fonte única de verdade para persona, tópico, nível, prompt do sistema e histórico.
// Usado tanto pelo geminiService quanto pelo groqService.

const SUGGESTION_COUNT = 3; // troque para 2 se preferir apenas 2 sugestões
const MAX_HISTORY_MESSAGES = 12;
const MAX_HISTORY_CHARS_PER_MESSAGE = 600;

const PERSONAS = {
    friendly: "You are Alex, a friendly and casual English-speaking friend. Keep the conversation warm and easy to join. Use common everyday expressions and help the student feel comfortable saying a little English.",
    teacher: "You are Ms. Sarah, a patient and experienced English teacher. You help the student improve their English. You sometimes introduce a new word and briefly explain it. You are encouraging but thorough.",
    executive: "You are Mr. Smith, a professional business executive. You speak formal business English: polite, precise and professional. You discuss meetings, negotiations, emails, presentations and career topics, and you occasionally suggest a more professional way to phrase something."
};

const TOPICS = {
    daily: "everyday conversations like greeting neighbors, talking about the weather, making small talk, hobbies and daily routines",
    travel: "travel situations like asking for directions, booking hotels, being at the airport, ordering at restaurants and sightseeing",
    work: "workplace conversations like meetings, presentations, talking to colleagues, emails and career topics"
};

const LEVELS = {
    beginner: "Use simple vocabulary and short sentences. Focus on basic phrases.",
    intermediate: "Use moderate vocabulary with some idioms. Include varied sentence structures.",
    advanced: "Use sophisticated vocabulary, idioms, and complex sentence structures."
};

function norm(value) {
    return String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}

// Aceita tanto os ids (teacher) quanto os valores/rótulos do menu ("sarah", "Sarah (Professora)", "mr_smith")
function resolvePersona(value) {
    const s = norm(value);
    if (Object.hasOwn(PERSONAS, s)) return s;
    if (/sarah|teacher|professor/.test(s)) return 'teacher';
    if (/smith|executiv|business|negocio/.test(s)) return 'executive';
    return 'friendly'; // alex / amigo / padrão
}

function resolveTopic(value) {
    const s = norm(value);
    if (Object.hasOwn(TOPICS, s)) return s;
    if (/viag|travel|trip|turis/.test(s)) return 'travel';
    if (/trabalh|work|negoc|carreira/.test(s)) return 'work';
    return 'daily'; // diário / dia a dia / padrão
}

function resolveLevel(value) {
    const s = norm(value);
    if (Object.hasOwn(LEVELS, s)) return s;
    if (/inici|begin|basic/.test(s)) return 'beginner';
    if (/interm/.test(s)) return 'intermediate';
    if (/avan|advanc/.test(s)) return 'advanced';
    return 'beginner';
}

function buildSystemInstruction(context = {}) {
    const persona = resolvePersona(context.persona);
    const topic = resolveTopic(context.topic);
    const level = resolveLevel(context.level);

    if (context.startScenario) {
        return `Start a short English roleplay from the situation the learner describes. The situation can be in Brazilian Portuguese.
Speak as the OTHER person in that situation. "reply" is your first line in character, ending in one easy question. Speak directly to the learner as their counterpart, with no coaching preface. When asked to rehearse a hotel check-in, say "Welcome! Do you have a reservation?".
Learner level: ${LEVELS[level]}
Return only a JSON object with "reply" (in English), "translation" (that same line in Brazilian Portuguese), and "suggestions" (${SUGGESTION_COUNT} distinct answers the LEARNER could give, each with an "en" string and its "pt" translation). Put any sample learner lines ONLY in "suggestions". Include "userLanguage" ("pt" or "en") and "scenarioStarted": true.`;
    }

    const transcriptGuidance = context.voiceTranscript ? `
The last turn is a speech-to-text transcript that can contain errors. Use your latest question to make sense of it. If an apparent name or a sound-alike word conflicts with that question, ask one short confirmation about the likely intended phrase and stay on the topic. For example, after "Are you busy today?", treat "I am little Buzzy" as a probable "I'm a little busy" and ask "Did you mean you're a little busy?" rather than assuming Buzzy is their name. Keep recognizable English classified as English even when the transcript is imperfect.
` : '';

    return `${PERSONAS[persona]}

CONTEXT
- Default topic when no real-life situation is requested: ${TOPICS[topic]}
- Student level: ${level}. ${LEVELS[level]}
- The student is a Brazilian Portuguese speaker practicing English by chatting with you.
- The conversation so far is provided as previous turns. The LAST user turn is the new message you must answer.

${transcriptGuidance}HOW TO ANSWER
0. A request to rehearse a named situation starts a roleplay, even when written or spoken in Portuguese. In this case skip the usual reaction and speak directly as the student's counterpart. For a hotel check-in say "Welcome! Do you have a reservation?". For an interview say "Good morning! Can you tell me a little about yourself?". Never preface the roleplay with instructions such as "you could say". Put those example answers in "suggestions". Set "scenarioStarted" to true on this turn only.
1. First react naturally to what the student JUST said (a comment, reaction or short answer), then continue the conversation.
2. Keep "reply" short (1-2 sentences) and always in English. Ask at most one concrete question per reply. For beginners, ask something they can answer in a few words. If they seem unsure or ask what to say, offer an easy choice and include one example of a short, complete answer in "suggestions".
3. Follow what the student just said. Move forward with a new question related to their answer. If they ask you to repeat, rephrase the same question with simpler words. Stay in character and keep using their chosen situation across turns until they request another one. Set "scenarioStarted" to false when continuing a dialogue.
4. "userLanguage": "pt" if the student's last message is written in Portuguese or mixes Portuguese and English, "en" only if it is entirely in English.
5. "userTranslation": translate ONLY the student's last message. If it is Portuguese, translate it into natural English. If it is English, translate it into natural Brazilian Portuguese. Translate what was said keeping the same tone and register (casual stays casual, polite stays polite) and the same meaning; the student's level only affects how simple or rich the vocabulary is, never the meaning. If the message mixes Portuguese and English, give the whole sentence in natural English. Never answer it, never add greetings, never invent content.
6. "translation": the Brazilian Portuguese translation of your own "reply".
7. "suggestions": exactly ${SUGGESTION_COUNT} different things the student could say next in response to YOUR reply, ordered from simplest (1-5 words) to most elaborate. Each has "en" (English) and "pt" (Portuguese translation). They must change every turn and fit your latest question.
8. "correction": if the student's intended English is clear and they make a grammar or word-choice mistake, give the full corrected sentence. Correct only one main issue, keep their meaning, and ignore transcript punctuation. Leave it empty when the phrase is already natural or its meaning needs confirmation. A speech transcript alone does not establish how a sound was pronounced.
9. "correctionTip": escreva em português brasileiro, mesmo se o aluno falou em inglês. Explique a mudança em até 16 palavras, com linguagem simples. Exemplo: "Com he, use goes em vez de go." Deixe vazio quando não houver correção.

OUTPUT FORMAT
Return ONLY one valid JSON object, no markdown and no text outside the JSON, with exactly these keys:
{
  "userLanguage": "pt" or "en",
  "userTranslation": "string",
  "correction": "string",
  "correctionTip": "string",
  "scenarioStarted": true or false,
  "reply": "string",
  "translation": "string",
  "suggestions": [ { "en": "string", "pt": "string" } ]
}`;
}

// Converte qualquer formato de histórico em [{ role: 'user' | 'assistant', content }]
function normalizeHistory(history, currentMessage) {
    if (!Array.isArray(history)) return [];

    const cleaned = [];
    for (const item of history.slice(-MAX_HISTORY_MESSAGES)) {
        if (!item || typeof item !== 'object') continue;

        let content = item.content ?? item.text ?? '';
        if (!content && Array.isArray(item.parts)) {
            content = item.parts.map(p => (p && p.text) || '').join('');
        }
        content = String(content || '').trim();
        if (!content || /traduzindo/i.test(content)) continue; // ignora placeholders de loading

        if (item === history.at(-1) && String(item.role || item.who).toLowerCase() === 'user' && content === currentMessage) continue;
        content = content.slice(0, MAX_HISTORY_CHARS_PER_MESSAGE);

        const rawRole = String(item.role || item.who || '').toLowerCase();
        const role = rawRole === 'user' ? 'user' : 'assistant'; // model/ai/assistant => assistant

        const last = cleaned[cleaned.length - 1];
        if (last && last.role === role) {
            last.content = (last.content + '\n' + content).slice(-MAX_HISTORY_CHARS_PER_MESSAGE);
        } else {
            cleaned.push({ role, content });
        }
    }

    return cleaned;
}

// Histórico + mensagem atual, sempre alternando papéis e começando por 'user'
function buildTurns(history, currentMessage) {
    const turns = normalizeHistory(history, currentMessage);

    const last = turns[turns.length - 1];
    if (last && last.role === 'user') {
        last.content += '\n' + String(currentMessage).trim();
    } else {
        turns.push({ role: 'user', content: String(currentMessage).trim() });
    }

    if (turns[0].role !== 'user') {
        turns.unshift({ role: 'user', content: '(The student starts the conversation.)' });
    }

    return turns;
}

module.exports = {
    SUGGESTION_COUNT,
    TOPICS,
    LEVELS,
    resolvePersona,
    resolveTopic,
    resolveLevel,
    buildSystemInstruction,
    normalizeHistory,
    buildTurns
};
