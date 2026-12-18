import { useState } from 'react';

const primary = 'min-h-11 cursor-pointer rounded-full bg-sf-mint px-4 py-2 text-sm font-semibold text-sf-night hover:bg-sf-mint-soft focus-visible:ring-2 focus-visible:ring-sf-cream disabled:opacity-50';
const secondary = 'min-h-11 cursor-pointer rounded-full border border-sf-edge px-4 py-2 text-sm font-medium text-sf-cream hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-sf-mint disabled:opacity-50';
const card = 'shrink-0 rounded-2xl border border-sf-edge bg-sf-surface p-4';

export function FinishPractice({ phrase, finished, disabled, onFinish, onSpeak }) {
    if (!phrase) return null;

    return (
        <section className={card} aria-label={finished ? 'Prática de hoje concluída' : 'Concluir prática de hoje'}>
            <h2 className="text-sm font-semibold text-sf-mint">{finished ? 'Prática de hoje concluída' : 'Uma frase para levar'}</h2>
            <p lang="en" className="mt-2 text-base font-semibold text-sf-cream">{phrase.en}</p>
            <p className="mt-1 text-sm text-sf-muted">{phrase.pt}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
                <button className={secondary} disabled={disabled} type="button" onClick={() => onSpeak(phrase.en, 0.9)}>Ouvir frase</button>
                {!finished && <button className={primary} disabled={disabled} type="button" onClick={onFinish}>Concluir e guardar</button>}
            </div>
            {finished && <p className="mt-3 text-sm text-sf-muted">A frase está na sua revisão.</p>}
        </section>
    );
}

export function ReviewPractice({ phrase, recognition, canPractice, disabled, onPractice, onSpeak, onReview, onClose }) {
    const [revealed, setRevealed] = useState(false);
    const showAnswer = revealed || Boolean(recognition);

    return (
        <section id="pocket-review" className={card} aria-label="Revisão de frase">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-sf-mint">Como você diria isso em inglês?</h2>
                <button className={secondary} type="button" onClick={onClose}>Voltar à conversa</button>
            </div>
            <p className="mt-2 text-base font-semibold text-sf-cream">{phrase.pt}</p>
            {!showAnswer && (
                <div className="mt-3 flex flex-wrap gap-2">
                    {canPractice && (
                        <button className={primary} disabled={disabled} type="button" onClick={() => onPractice('review:' + phrase.id, phrase.en)}>
                            Tentar falando
                        </button>
                    )}
                    <button className={secondary} disabled={disabled} type="button" onClick={() => setRevealed(true)}>Ver frase</button>
                </div>
            )}
            {showAnswer && (
                <div className="mt-3 border-t border-sf-edge pt-3">
                    <p lang="en" className="font-semibold text-sf-cream">{phrase.en}</p>
                    {recognition && <p role="status" className="mt-1 text-sm text-sf-muted">O microfone reconheceu: <span lang="en">{recognition.heard}</span></p>}
                    <div className="mt-3 flex flex-wrap gap-2">
                        <button className={secondary} disabled={disabled} type="button" onClick={() => onSpeak(phrase.en, 0.9)}>Ouvir frase</button>
                        <button className={primary} disabled={disabled} type="button" onClick={() => onReview(true)}>Lembrei de cabeça</button>
                        <button className={secondary} disabled={disabled} type="button" onClick={() => onReview(false)}>Precisei de ajuda</button>
                    </div>
                </div>
            )}
        </section>
    );
}
