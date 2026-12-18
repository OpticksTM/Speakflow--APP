import { useEffect, useState } from 'react';
import logo from '../assets/speakflow.webp';

const SCENARIOS = [
    {
        id: 'cafe', category: 'Dia a dia', title: 'No café',
        goal: 'Peça um café e pague no cartão.',
        turns: [
            ['Hi! What can I get for you?', 'Oi! O que você vai querer?', 'Peça um café, por favor.', 'I’d like a coffee, please.'],
            ['Is that for here or to go?', 'É para tomar aqui ou para viagem?', 'Diga que é para viagem.', 'To go, please.'],
            ['How would you like to pay?', 'Como você quer pagar?', 'Pergunte se pode pagar no cartão.', 'Can I pay by card?']
        ]
    },
    {
        id: 'airport', category: 'Viagem', title: 'No aeroporto',
        goal: 'Faça o check-in e encontre seu portão.',
        turns: [
            ['Hello. Where are you flying today?', 'Olá. Para onde você vai hoje?', 'Diga que está indo para Londres.', 'I’m flying to London.'],
            ['Do you have any bags to check?', 'Você tem alguma bagagem para despachar?', 'Diga que tem uma mala.', 'Yes, I have one suitcase.'],
            ['Here’s your boarding pass.', 'Aqui está seu cartão de embarque.', 'Pergunte onde fica o portão B12.', 'Where is gate B12?']
        ]
    },
    {
        id: 'work', category: 'Trabalho', title: 'Na reunião',
        goal: 'Dê uma atualização curta sobre seu trabalho.',
        turns: [
            ['How is the project going?', 'Como está indo o projeto?', 'Diga que o projeto está dentro do prazo.', 'The project is on schedule.'],
            ['What are you working on now?', 'Em que você está trabalhando agora?', 'Diga que está terminando o relatório.', 'I’m finishing the report.'],
            ['When can you send it?', 'Quando você pode enviar?', 'Diga que pode enviar amanhã de manhã.', 'I can send it tomorrow morning.']
        ]
    }
];

const STORAGE_KEY = 'speakflow_practice_v1';
const primaryButton = 'cursor-pointer rounded-xl bg-cyan-300 px-4 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-200';
const secondaryButton = 'cursor-pointer rounded-xl border border-slate-600 px-4 py-3 text-sm font-medium text-slate-100 transition-colors hover:bg-white/10';

function readCompleted() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
        return Array.isArray(saved) ? saved : [];
    } catch {
        return [];
    }
}

export default function Practice({ onExit }) {
    const [scenario, setScenario] = useState(null);
    const [step, setStep] = useState(0);
    const [showAnswer, setShowAnswer] = useState(false);
    const [showTranslation, setShowTranslation] = useState(false);
    const [audioError, setAudioError] = useState('');
    const [completed, setCompleted] = useState(readCompleted);
    const synth = window.speechSynthesis;

    useEffect(() => () => synth?.cancel(), [synth]);

    function play(text) {
        setAudioError('');
        if (!synth || typeof SpeechSynthesisUtterance === 'undefined') {
            setAudioError('A leitura em voz alta está indisponível neste navegador.');
            return;
        }
        synth.cancel();
        const speech = new SpeechSynthesisUtterance(text);
        speech.lang = 'en-US';
        speech.rate = 0.85;
        const englishVoices = synth.getVoices().filter(voice => voice.lang.toLowerCase().startsWith('en'));
        speech.voice = englishVoices.find(voice => voice.localService && voice.lang === 'en-US')
            || englishVoices.find(voice => voice.localService)
            || englishVoices.find(voice => voice.lang === 'en-US')
            || englishVoices[0] || null;
        speech.onerror = ({ error }) => {
            if (error !== 'canceled' && error !== 'interrupted') {
                setAudioError('A voz em inglês está indisponível. Você pode continuar lendo as frases.');
            }
        };
        synth.speak(speech);
    }

    function openScenario(next) {
        synth?.cancel();
        setScenario(next);
        setStep(0);
        setShowAnswer(false);
        setShowTranslation(false);
        setAudioError('');
    }

    function advance() {
        synth?.cancel();
        setStep(step + 1);
        setShowAnswer(false);
        setShowTranslation(false);
        setAudioError('');
        if (step + 1 === scenario.turns.length && !completed.includes(scenario.id)) {
            const next = [...completed, scenario.id];
            setCompleted(next);
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
            } catch {
                // O treino pode continuar quando o armazenamento estiver indisponível.
            }
        }
    }

    const turn = scenario?.turns[step];
    const title = !scenario ? 'Treino guiado' : turn ? scenario.title : 'Treino concluído';

    return (
        <section className="mt-2 w-full max-w-3xl self-start overflow-hidden sm:mt-0 sm:self-center rounded-2xl border border-sky-900/70 bg-[#0b1728] text-slate-100 shadow-2xl">
            <header className="flex items-center justify-between gap-4 border-b border-sky-950 bg-[#0e2035] px-4 py-3 sm:px-7">
                <img src={logo} width="768" height="177" alt="SpeakFlow" className="h-auto w-32 rounded-md sm:w-40" />
                <button type="button" onClick={onExit} className={secondaryButton}>Voltar à conversa</button>
            </header>

            <div className="p-5 sm:p-8">
                {scenario && (
                    <button type="button" onClick={() => openScenario(null)} className="mb-5 cursor-pointer text-sm font-medium text-cyan-200 underline decoration-cyan-200/40 underline-offset-4 hover:text-white">
                        Todos os cenários
                    </button>
                )}
                <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
                {!scenario && (
                    <>
                        <p className="mt-3 max-w-lg text-slate-300">Ouça uma pergunta, responda em voz alta e compare com uma resposta em inglês.</p>
                        <ul className="mt-7 grid gap-3 sm:grid-cols-3">
                            {SCENARIOS.map(item => (
                                <li key={item.id}>
                                    <button
                                        type="button"
                                        onClick={() => openScenario(item)}
                                        className="flex h-full w-full cursor-pointer flex-col items-start gap-2 rounded-xl border border-sky-900 bg-[#10233a] p-4 text-left transition-colors hover:border-cyan-400 sm:min-h-40"
                                    >
                                        <span className="text-xs font-semibold text-cyan-200">{item.category}</span>
                                        <span className="text-lg font-semibold">{item.title}</span>
                                        <span className="text-sm text-slate-300">{item.goal}</span>
                                        {completed.includes(item.id) && <span className="text-xs font-medium text-emerald-300">Concluído</span>}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </>
                )}

                {turn && (
                    <>
                        <p aria-live="polite" className="mt-2 text-sm text-slate-300">Etapa {step + 1} de {scenario.turns.length}</p>
                        <progress className="mt-3 block h-1.5 w-full appearance-none overflow-hidden rounded-full bg-slate-700 [&::-moz-progress-bar]:bg-cyan-300 [&::-webkit-progress-bar]:bg-slate-700 [&::-webkit-progress-value]:bg-cyan-300" aria-label="Progresso do treino" value={step + 1} max={scenario.turns.length} />
                        <div className="mt-6 rounded-2xl border border-sky-900 bg-[#10233a] p-4 sm:p-6">
                            <p lang="en" className="text-xl font-medium sm:text-2xl">{turn[0]}</p>
                            {showTranslation && <p className="mt-2 text-sm text-slate-300">{turn[1]}</p>}
                            <div className="mt-4 flex flex-wrap gap-2">
                                <button type="button" onClick={() => play(turn[0])} className={secondaryButton}>Ouvir a pergunta</button>
                                <button type="button" onClick={() => setShowTranslation(!showTranslation)} className={secondaryButton}>
                                    {showTranslation ? 'Ocultar tradução' : 'Ver tradução'}
                                </button>
                            </div>
                        </div>
                        <p className="mt-6 text-slate-100"><strong>Sua vez.</strong> {turn[2]}</p>
                        {showAnswer && (
                            <div className="mt-3 rounded-xl border border-cyan-700/60 bg-cyan-950/50 p-4">
                                <p lang="en" aria-live="polite" className="text-lg font-semibold text-cyan-100">{turn[3]}</p>
                                <button type="button" onClick={() => play(turn[3])} className="mt-2 cursor-pointer py-2 text-sm font-medium underline underline-offset-4">Ouvir a resposta</button>
                            </div>
                        )}
                        {audioError && <p role="status" className="mt-3 text-sm text-amber-200">{audioError}</p>}
                        <div className="mt-5">
                            <button type="button" onClick={showAnswer ? advance : () => setShowAnswer(true)} className={primaryButton}>
                                {!showAnswer ? 'Mostrar resposta' : step + 1 === scenario.turns.length ? 'Concluir treino' : 'Próxima etapa'}
                            </button>
                        </div>
                    </>
                )}

                {scenario && !turn && (
                    <>
                        <p role="status" className="mt-3 text-slate-300">Você praticou {scenario.turns.length} respostas em inglês.</p>
                        <button type="button" onClick={() => openScenario(scenario)} className={primaryButton + ' mt-6'}>Repetir cenário</button>
                    </>
                )}
            </div>
        </section>
    );
}
