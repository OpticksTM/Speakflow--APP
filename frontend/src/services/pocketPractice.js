const STORAGE_KEY = 'speakflow_pocket_practice_v1';
const REVIEW_INTERVALS = [3, 7, 14, 30];

export function practiceDay(date = new Date()) {
    return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}

export function loadPocketPractice(fallback = { sessions: [], phrases: [] }) {
    try {
        const stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY));
        if (!stored) return fallback;
        return {
            sessions: Array.isArray(stored.sessions)
                ? stored.sessions.filter(session => Number.isInteger(session?.day) && typeof session.phraseId === 'string')
                : [],
            phrases: Array.isArray(stored?.phrases) ? stored.phrases.filter(phrase =>
                typeof phrase?.id === 'string' && typeof phrase.en === 'string' &&
                typeof phrase.pt === 'string' && Number.isInteger(phrase.dueDay)
            ) : []
        };
    } catch {
        return fallback;
    }
}

export function persistPocketPractice(progress) {
    try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
        // Continua praticável nesta aba se o armazenamento do dispositivo estiver indisponível.
    }
}

export function phraseId(english) {
    return english.trim().toLowerCase().replace(/[’‘]/g, "'").replace(/[.!?]+$/g, '').trim();
}

export function savePocketPhrase(progress, day, phrase) {
    if (!phrase?.en || !phrase.pt) return progress;
    const id = phraseId(phrase.en);
    if (!id || progress.phrases.some(item => item.id === id)) return progress;
    const phrases = [...progress.phrases, { id, ...phrase, dueDay: day + 1, recalls: 0 }].slice(-100);
    return { ...progress, phrases };
}

export function finishPocketPractice(progress, day, phrase) {
    if (progress.sessions.some(session => session.day === day) || !phrase?.en || !phrase.pt) return progress;
    const saved = savePocketPhrase(progress, day, phrase);
    return { ...saved, sessions: [...saved.sessions, { day, phraseId: phraseId(phrase.en) }].slice(-60) };
}

export function reviewPocketPhrase(progress, id, day, remembered) {
    return {
        ...progress,
        phrases: progress.phrases.map(phrase => {
            if (phrase.id !== id || phrase.dueDay > day) return phrase;
            const recalls = Number.isInteger(phrase.recalls) ? Math.max(0, phrase.recalls) : 0;
            const nextInterval = REVIEW_INTERVALS[Math.min(recalls, REVIEW_INTERVALS.length - 1)];
            return {
                ...phrase,
                dueDay: day + (remembered ? nextInterval : 1),
                recalls: remembered ? recalls + 1 : 0
            };
        })
    };
}

export function phraseFromPractice(turns, opening) {
    const lastScenario = turns.findLastIndex(turn => turn.scenarioStarted && turn.status === 'done');
    for (let index = turns.length - 1; index > lastScenario; index--) {
        const turn = turns[index];
        const en = (turn.correction || turn.english)?.trim();
        const pt = turn.portuguese?.trim();
        if (turn.role === 'user' && turn.status === 'done' && en?.includes(' ') && pt) return { en, pt };
    }

    if (lastScenario >= 0) {
        return turns[lastScenario + 1]?.suggestions?.find(phrase => phrase.en.includes(' ') && phrase.pt);
    }
    return opening?.suggestions?.find(phrase => phrase.en && phrase.pt);
}
