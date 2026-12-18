import assert from 'node:assert/strict';
import test from 'node:test';
import { finishPocketPractice, phraseFromPractice, practiceDay, reviewPocketPhrase, savePocketPhrase } from '../src/services/pocketPractice.js';

const empty = { sessions: [], phrases: [] };
const phrase = { en: 'I’d like to check in.', pt: 'Gostaria de fazer o check-in.' };
const day = practiceDay(new Date(2026, 11, 18, 23, 59));

test('registra uma prática por dia e guarda uma única cópia da frase', () => {
    const progress = finishPocketPractice(empty, day, phrase);
    const id = "i'd like to check in";
    assert.deepEqual(progress.sessions, [{ day, phraseId: id }]);
    assert.deepEqual(progress.phrases, [{ ...phrase, id, dueDay: day + 1, recalls: 0 }]);
    assert.equal(finishPocketPractice(progress, day, phrase), progress);
    assert.equal(savePocketPhrase(progress, day, { ...phrase, en: "I'd like to check in!" }), progress);
    assert.equal(practiceDay(new Date(2026, 11, 19, 0, 1)), day + 1);
});

test('repete amanhã se foi difícil e espaça as revisões quando a pessoa lembra', () => {
    const progress = finishPocketPractice(empty, day, phrase);
    const { id } = progress.phrases[0];
    const early = reviewPocketPhrase(progress, id, day, true);
    assert.deepEqual(early, progress);
    const remembered = reviewPocketPhrase(progress, id, day + 1, true);
    assert.equal(remembered.phrases[0].dueDay, day + 4);
    const rememberedAgain = reviewPocketPhrase(remembered, id, day + 4, true);
    assert.equal(rememberedAgain.phrases[0].dueDay, day + 11);
    const neededHelp = reviewPocketPhrase(rememberedAgain, id, day + 11, false);
    assert.equal(neededHelp.phrases[0].dueDay, day + 12);
    assert.equal(neededHelp.phrases[0].recalls, 0);
});

test('guarda uma resposta do ensaio em vez do pedido para começar', () => {
    const turns = [
        { role: 'user', status: 'done', english: 'I need a coffee.', portuguese: 'Preciso de um café.' },
        { role: 'user', status: 'done', scenarioStarted: true },
        { role: 'ai', status: 'done', suggestions: [phrase] }
    ];
    assert.deepEqual(phraseFromPractice(turns), phrase);
    turns.push({ role: 'user', status: 'done', english: 'I has a reservation.', correction: 'I have a reservation.', portuguese: 'Tenho uma reserva.' });
    assert.deepEqual(phraseFromPractice(turns), { en: 'I have a reservation.', pt: 'Tenho uma reserva.' });
});
