const OPENINGS = {
    'diário': [
        {
            text: 'Are you busy today?',
            translation: 'Você está ocupado hoje?',
            suggestions: [
                { en: 'I’m a little busy.', pt: 'Estou um pouco ocupado.' },
                { en: 'I have some free time.', pt: 'Tenho um tempo livre.' }
            ]
        },
        {
            text: 'Do you prefer coffee or tea?',
            translation: 'Você prefere café ou chá?',
            suggestions: [
                { en: 'I prefer coffee.', pt: 'Prefiro café.' },
                { en: 'I like tea, especially in the morning.', pt: 'Gosto de chá, principalmente de manhã.' }
            ]
        },
        {
            text: 'How are you feeling today?',
            translation: 'Como você está se sentindo hoje?',
            suggestions: [
                { en: 'I feel good.', pt: 'Estou me sentindo bem.' },
                { en: 'I feel a little tired today.', pt: 'Estou me sentindo um pouco cansado hoje.' }
            ]
        }
    ],
    viagem: [
        {
            text: 'What would you like to order?',
            translation: 'O que você gostaria de pedir?',
            suggestions: [
                { en: 'I’d like some water, please.', pt: 'Eu gostaria de um pouco de água, por favor.' },
                { en: 'I’d like a sandwich and a coffee, please.', pt: 'Eu gostaria de um sanduíche e um café, por favor.' }
            ]
        },
        {
            text: 'What city would you like to visit?',
            translation: 'Qual cidade você gostaria de visitar?',
            suggestions: [
                { en: 'I’d like to visit London.', pt: 'Eu gostaria de visitar Londres.' },
                { en: 'I’d like to visit New York with my family.', pt: 'Eu gostaria de visitar Nova York com a minha família.' }
            ]
        }
    ],
    trabalho: [
        {
            text: 'What are you working on today?',
            translation: 'No que você está trabalhando hoje?',
            suggestions: [
                { en: 'I’m working on a report.', pt: 'Estou trabalhando em um relatório.' },
                { en: 'I’m working on a project with my team.', pt: 'Estou trabalhando em um projeto com minha equipe.' }
            ]
        },
        {
            text: 'What time can we meet?',
            translation: 'A que horas podemos nos reunir?',
            suggestions: [
                { en: 'I’m free at ten.', pt: 'Estou livre às dez.' },
                { en: 'I’m free at three this afternoon.', pt: 'Estou livre às três desta tarde.' }
            ]
        }
    ]
};

export function withDailyOpening(turns, topic, date = new Date()) {
    const day = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
    const lastOpening = turns.findLast(turn => Number.isInteger(turn.dailyDay));
    if (lastOpening && lastOpening.dailyDay >= day) return turns;

    const openings = Object.hasOwn(OPENINGS, topic) ? OPENINGS[topic] : OPENINGS['diário'];
    const index = ((day % openings.length) + openings.length) % openings.length;
    const priorTurns = turns.length === 1 && turns[0].id === 'greeting' ? [] : turns;
    return [...priorTurns, {
        ...openings[index],
        id: 'daily-' + day,
        dailyDay: day,
        role: 'ai',
        status: 'done'
    }];
}
