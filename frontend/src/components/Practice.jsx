import { useEffect, useRef, useState } from 'react';
import Brand from './Brand';
import MascotPeek from './MascotPeek';
import useCoachVoice from '../services/useCoachVoice';
import usePracticeReply from '../services/usePracticeReply';

const SCENARIOS = [
    {
        id: 'cafe', title: 'No café', role: 'Barista', summary: 'Pedido para tomar aqui ou levar',
        request: 'Quero conversar com um barista para fazer um pedido no café.',
        turns: [
            ['Hi! What can I get for you?', 'Oi! O que você vai querer?', [['A coffee, please.', 'Um café, por favor.'], ['Could I have a cappuccino, please?', 'Pode me trazer um cappuccino, por favor?']]],
            ['Is that for here or to go?', 'É para tomar aqui ou para viagem?', [['For here, please.', 'Para tomar aqui, por favor.'], ['To go, please.', 'Para levar, por favor.']]],
            ['How would you like to pay?', 'Como você quer pagar?', [['Can I pay by card?', 'Posso pagar no cartão?'], ['I’ll pay in cash.', 'Vou pagar em dinheiro.']]]
        ]
    },
    {
        id: 'airport', title: 'No aeroporto', role: 'Atendente', summary: 'Check-in, bagagem e portão',
        request: 'Quero fazer o check-in de um voo e conversar com o atendente no aeroporto.',
        turns: [
            ['Hello. Where are you flying today?', 'Olá. Para onde você vai hoje?', [['I’m flying to London.', 'Vou para Londres.'], ['I’m going to New York.', 'Vou para Nova York.']]],
            ['Do you have any bags to check?', 'Você tem alguma bagagem para despachar?', [['Yes, I have one suitcase.', 'Sim, tenho uma mala.'], ['No, just a carry-on.', 'Não, só uma mala de mão.']]],
            ['Here’s your boarding pass. Anything else?', 'Aqui está seu cartão de embarque. Mais alguma coisa?', [['Where is gate B12?', 'Onde fica o portão B12?'], ['What time does boarding start?', 'Que horas começa o embarque?']]]
        ]
    },
    {
        id: 'work', title: 'Na reunião', role: 'Colega de equipe', summary: 'Andamento, tarefas e prazos',
        request: 'Quero conversar com um colega de equipe sobre o andamento do meu projeto numa reunião.',
        turns: [
            ['How is the project going?', 'Como está indo o projeto?', [['The project is on schedule.', 'O projeto está no prazo.'], ['We need a little more time.', 'Precisamos de mais um pouco de tempo.']]],
            ['What are you working on now?', 'Em que você está trabalhando agora?', [['I’m finishing the report.', 'Estou terminando o relatório.'], ['I’m reviewing the numbers.', 'Estou conferindo os números.']]],
            ['When can you send it?', 'Quando você pode enviar?', [['I can send it tomorrow morning.', 'Posso enviar amanhã de manhã.'], ['By the end of the day.', 'Até o fim do dia.']]]
        ]
    }
];

const STORAGE_KEY = 'speakflow_practice_v1';
const tap = 'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sf-mint disabled:cursor-default disabled:opacity-45';
const quiet = tap + ' text-sf-muted hover:bg-white/7 hover:text-sf-cream';
const primary = tap + ' min-h-13 bg-sf-mint font-semibold text-sf-night hover:bg-sf-mint-soft';
const secondary = tap + ' border border-sf-edge text-sf-cream hover:bg-white/7';
const icons = {
    back: 'm15 18-6-6 6-6',
    next: 'm9 18 6-6-6-6',
    arrow: 'M4 12h15m-6-6 6 6-6 6',
    external: 'M7 17 17 7M7 7h10v10',
    mic: 'M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z M19 10v2a7 7 0 0 1-14 0v-2 M12 19v3',
    speaker: 'M11 5 6 9H3v6h3l5 4V5z M15.5 8.5a5 5 0 0 1 0 7 M18.5 5.5a9 9 0 0 1 0 13',
    stop: 'M7 7h10v10H7z',
    check: 'm5 12 4 4L19 6'
};

function Icon({ name, className = 'size-5' }) {
    return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
            <path d={icons[name]} />
        </svg>
    );
}

function readCompleted() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
        return Array.isArray(saved) ? saved : [];
    } catch {
        return [];
    }
}

export default function Practice({ settings, onExit, onLive }) {
    const [scenario, setScenario] = useState(null);
    const [step, setStep] = useState(0);
    const [showIdeas, setShowIdeas] = useState(false);
    const [showTranslation, setShowTranslation] = useState(false);
    const [completed, setCompleted] = useState(readCompleted);
    const scrollRef = useRef(null);
    const headingRef = useRef(null);
    const ideasRef = useRef(null);
    const reply = usePracticeReply();
    const { speak, stop, speechActive } = useCoachVoice(settings.coachVoice);
    const turn = scenario?.turns[step];
    const busy = reply.phase !== 'idle';
    const listening = reply.phase === 'listening';
    const mascotPhase = busy ? reply.phase : speechActive ? 'speaking' : 'idle';
    const voiceStatus = {
        starting: 'Abrindo o microfone…',
        listening: 'Ouvindo em inglês. Toque para enviar.',
        processing: 'Reconhecendo sua resposta…'
    }[reply.phase];

    useEffect(() => {
        if (scrollRef.current) scrollRef.current.scrollTop = 0;
        if (scenario) headingRef.current?.focus({ preventScroll: true });
    }, [scenario, step]);

    useEffect(() => {
        if (showIdeas) ideasRef.current?.scrollIntoView({ block: 'nearest' });
    }, [showIdeas]);

    function resetTurn() {
        stop();
        reply.reset();
        setShowIdeas(false);
        setShowTranslation(false);
    }

    function openScenario(next) {
        resetTurn();
        setScenario(next);
        setStep(0);
    }

    function advance() {
        resetTurn();
        const nextStep = step + 1;
        setStep(nextStep);
        if (nextStep === scenario.turns.length && !completed.includes(scenario.id)) {
            const next = [...completed, scenario.id];
            setCompleted(next);
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
            } catch {
                // O progresso ainda fica disponível nesta sessão.
            }
        }
    }

    function toggleMicrophone() {
        if (listening) {
            reply.stop();
        } else {
            stop();
            void reply.record();
        }
    }

    return (
        <section className="fixed inset-0 flex h-dvh w-full flex-col overflow-hidden bg-sf-panel text-sf-cream sm:static sm:h-[min(43rem,94dvh)] sm:max-w-2xl sm:rounded-3xl sm:border sm:border-sf-edge/70 sm:shadow-[0_24px_90px_#071016b3]">
            <header className="flex shrink-0 items-center justify-between gap-2 border-b border-white/8 px-4 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] sm:px-6">
                <Brand />
                <div className="flex items-center gap-1.5 sm:gap-3">
                    <MascotPeek phase={mascotPhase} />
                    <button type="button" aria-label="Voltar à conversa" onClick={onExit} className={quiet + ' size-11 shrink-0 px-0 sm:w-auto sm:px-3'}>
                        <Icon name="back" />
                        <span className="hidden sm:inline">Conversa</span>
                    </button>
                </div>
            </header>

            <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-8 sm:py-7">
                {!scenario && (
                    <>
                        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Cenários</h1>
                        <ul className="mt-5 grid gap-3 sm:mt-7">
                            {SCENARIOS.map(item => (
                                <li key={item.id}>
                                    <button
                                        type="button"
                                        onClick={() => openScenario(item)}
                                        className="flex w-full cursor-pointer items-center gap-3 rounded-2xl border border-white/10 bg-sf-surface px-4 py-4 text-left hover:border-sf-mint/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sf-mint sm:px-5"
                                    >
                                        <span className="min-w-0 grow">
                                            <span className="block text-lg font-semibold">{item.title}</span>
                                            <span className="mt-1 block text-sm text-sf-muted">{item.summary}</span>
                                        </span>
                                        {completed.includes(item.id) && <span aria-label="Concluído" role="img" className="text-sf-mint"><Icon name="check" /></span>}
                                        <Icon name="next" className="size-4 shrink-0 text-sf-mint" />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </>
                )}

                {turn && (
                    <>
                        <div className="flex items-center justify-between gap-2">
                            <button type="button" onClick={() => openScenario(null)} className={quiet + ' -ml-2 px-2'}>
                                <Icon name="back" className="size-4" /> Cenários
                            </button>
                            <div className="flex shrink-0 items-center gap-2" role="progressbar" aria-label="Interações" aria-valuenow={step + 1} aria-valuemin={0} aria-valuemax={scenario.turns.length}>
                                <div aria-hidden="true" className="flex gap-1">
                                    {scenario.turns.map((_, index) => (
                                        <span key={index} className={'h-1 w-3 rounded-full ' + (index <= step ? 'bg-sf-mint' : 'bg-sf-edge')} />
                                    ))}
                                </div>
                                <span aria-hidden="true" className="text-xs tabular-nums text-sf-muted">{step + 1}/{scenario.turns.length}</span>
                            </div>
                        </div>
                        <h1 ref={headingRef} tabIndex={-1} className="mt-1 text-2xl font-semibold tracking-tight focus:outline-none sm:text-3xl">{scenario.title}</h1>

                        <div className="mt-5 rounded-2xl border border-sf-edge/70 bg-sf-surface px-4 py-4 sm:px-6 sm:py-5">
                            <p className="text-xs font-semibold text-sf-mint">{scenario.role}</p>
                            <p lang="en" className="mt-2 text-[clamp(1.375rem,3.7vw,1.9rem)] leading-snug font-semibold tracking-tight">{turn[0]}</p>
                            {showTranslation && <p className="mt-2 text-sm leading-relaxed text-sf-muted">{turn[1]}</p>}
                            <div className="mt-2.5 flex flex-wrap items-center gap-x-1">
                                <button type="button" onClick={() => speak(turn[0], { rate: 0.86 })} disabled={busy} className={quiet + ' -ml-2 px-2 text-sf-cream'}>
                                    <Icon name="speaker" className="size-4" /> Ouvir
                                </button>
                                <button type="button" onClick={() => setShowTranslation(!showTranslation)} aria-expanded={showTranslation} className={quiet}>
                                    Tradução
                                </button>
                            </div>
                        </div>

                        {reply.heard && (
                            <div role="status" className="mt-3 ml-auto w-fit max-w-full rounded-2xl border border-sf-mint/20 bg-sf-mint/8 px-4 py-3 [overflow-wrap:anywhere]">
                                <p className="text-xs text-sf-muted">O microfone ouviu</p>
                                <p lang="en" className="mt-1 text-sm text-sf-cream">{reply.heard}</p>
                            </div>
                        )}

                        {showIdeas && (
                            <section ref={ideasRef} id="practice-ideas" aria-label="Ideias de resposta" className="mt-4 rounded-2xl border border-white/10 bg-sf-night/35 px-4 py-3">
                                <h2 className="text-xs font-semibold text-sf-mint">Você pode dizer</h2>
                                <ul className="mt-1 divide-y divide-white/8">
                                    {turn[2].map(([example, translation]) => (
                                        <li key={example} className="flex items-center justify-between gap-2 py-1">
                                            <div className="py-1">
                                                <p lang="en" className="text-sm font-medium leading-relaxed text-sf-cream">{example}</p>
                                                <p className="text-xs leading-relaxed text-sf-muted">{translation}</p>
                                            </div>
                                            <button type="button" aria-label={`Ouvir ${example}`} onClick={() => speak(example, { rate: 0.85 })} disabled={busy} className={quiet + ' size-11 shrink-0 px-0'}>
                                                <Icon name="speaker" className="size-4" />
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}
                    </>
                )}

                {scenario && !turn && (
                    <div className="grid justify-items-start gap-4 py-6">
                        <Icon name="check" className="size-8 text-sf-mint" />
                        <h1 ref={headingRef} tabIndex={-1} className="text-3xl font-semibold tracking-tight focus:outline-none">Cenário concluído</h1>
                        <p className="text-sf-muted">{scenario.title}</p>
                        <div className="flex flex-wrap gap-2">
                            <button type="button" onClick={() => openScenario(null)} className={primary}>Ver cenários</button>
                            <button type="button" onClick={() => openScenario(scenario)} className={secondary}>Repetir cenário</button>
                        </div>
                    </div>
                )}
            </div>

            {scenario && (
                <footer className="shrink-0 border-t border-white/8 bg-sf-night/35 px-5 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-8">
                    {turn && (
                        <div className="grid gap-2">
                            {(voiceStatus || reply.error) && <p role="status" className="pt-1 text-sm text-sf-muted">{reply.error || voiceStatus}</p>}
                            <div className="flex flex-wrap items-center justify-between gap-x-2">
                                <button type="button" onClick={() => setShowIdeas(!showIdeas)} aria-expanded={showIdeas} aria-controls={showIdeas ? 'practice-ideas' : undefined} className={quiet + ' -ml-2 px-2 text-sf-mint'}>
                                    {showIdeas ? 'Fechar sugestões' : 'O que posso dizer?'}
                                </button>
                                {reply.available && !reply.heard && (
                                    <button type="button" onClick={advance} disabled={busy} className={quiet + ' -mr-1 px-2'}>
                                        Pular <Icon name="next" className="size-4" />
                                    </button>
                                )}
                            </div>
                            <div className="flex gap-2">
                                {reply.available && (
                                    <button type="button" onClick={toggleMicrophone} disabled={busy && !listening} className={(reply.heard ? secondary : primary) + ' min-h-13 flex-1'}>
                                        <Icon name={listening ? 'stop' : 'mic'} />
                                        {listening ? 'Enviar áudio' : reply.heard ? 'Gravar de novo' : 'Responder'}
                                    </button>
                                )}
                                {(!reply.available || reply.heard) && (
                                    <button type="button" onClick={advance} disabled={busy} className={primary + ' flex-1'}>
                                        {step + 1 === scenario.turns.length ? 'Concluir' : 'Continuar'} <Icon name="arrow" className="size-4" />
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                    <button
                        type="button"
                        onClick={() => onLive(scenario.request)}
                        disabled={!reply.online || busy}
                        className={quiet + ' mt-1 min-h-11 w-full text-sf-muted'}
                    >
                        {reply.online ? 'Conversar livremente neste cenário' : 'Conversa livre disponível com internet'}
                        <Icon name="external" className="size-4" />
                    </button>
                </footer>
            )}
        </section>
    );
}
