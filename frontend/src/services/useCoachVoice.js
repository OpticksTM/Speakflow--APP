import { useCallback, useEffect, useRef, useState } from 'react';
import { requestCoachSpeech } from './api';

// Um trecho mudo curto permite preparar o mesmo elemento de áudio durante o toque.
const SILENCE = 'data:audio/wav;base64,UklGRiwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQgAAACAgICAgICAgA==';
const VOICE_CACHE_LIMIT = 12;

function localVoice(lang) {
    const voices = window.speechSynthesis.getVoices().filter(voice =>
        voice.lang.toLowerCase().slice(0, 2) === lang.toLowerCase().slice(0, 2)
    );
    const locale = voices.filter(voice => voice.lang.replace('_', '-').toLowerCase() === lang.toLowerCase());
    const soundsNatural = voice => /enhanced|premium|natural|neural|google/i.test(voice.name);
    return locale.find(soundsNatural) || locale[0] || voices.find(soundsNatural) || voices[0];
}

function clearMedia(runtime) {
    runtime.token++;
    runtime.request?.abort();
    runtime.request = null;
    if (runtime.audio) {
        runtime.audio.onplaying = null;
        runtime.audio.onended = null;
        runtime.audio.onerror = null;
        runtime.audio.pause();
        runtime.audio.removeAttribute('src');
        runtime.audio.load();
    }
    if (runtime.url) {
        URL.revokeObjectURL(runtime.url);
        runtime.url = '';
    }
    window.speechSynthesis?.cancel();
}

export default function useCoachVoice(mode) {
    const runtimeRef = useRef({ token: 0, speechReady: false, audioReady: false, cache: new Map() });
    const [speechActive, setSpeechActive] = useState(false);

    const stop = useCallback(() => {
        clearMedia(runtimeRef.current);
        setSpeechActive(false);
    }, []);

    const unlock = useCallback(() => {
        const runtime = runtimeRef.current;
        if (window.speechSynthesis && typeof SpeechSynthesisUtterance === 'function' && !runtime.speechReady) {
            const silent = new SpeechSynthesisUtterance('');
            silent.volume = 0;
            window.speechSynthesis.speak(silent);
            runtime.speechReady = true;
        }
        if (mode === 'natural' && !runtime.audioReady) {
            runtime.audio ??= new Audio();
            runtime.audio.src = SILENCE;
            runtime.audio.play().then(() => { runtime.audioReady = true; }).catch(() => {});
        }
    }, [mode]);

    const speak = useCallback((text, { lang = 'en-US', rate = 0.9, onEnd } = {}) => {
        const runtime = runtimeRef.current;
        stop();
        const token = runtime.token;
        function current() { return runtime.token === token; }

        function finish() {
            if (!current()) return;
            stop();
            onEnd?.();
        }

        function browserSpeech() {
            if (!current()) return;
            if (!window.speechSynthesis || typeof SpeechSynthesisUtterance !== 'function' || !text) {
                finish();
                return;
            }
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = lang;
            utterance.rate = rate;
            const voice = localVoice(lang);
            if (voice) utterance.voice = voice;
            utterance.onstart = () => { if (current()) setSpeechActive(true); };
            utterance.onend = finish;
            utterance.onerror = finish;
            window.speechSynthesis.speak(utterance);
        }

        const useNaturalVoice = mode === 'natural' && navigator.onLine && /^en/i.test(lang)
            && text && Array.from(text).length <= 200;
        if (!useNaturalVoice) {
            browserSpeech();
            return;
        }

        unlock();
        const controller = new AbortController();
        runtime.request = controller;
        const timeout = setTimeout(() => controller.abort(), 6500);
        const cached = runtime.cache.get(text);
        const result = cached ? Promise.resolve(cached) : requestCoachSpeech(text, controller.signal);
        let usedBrowser = false;
        function fallback() {
            if (!current() || usedBrowser) return;
            usedBrowser = true;
            if (runtime.audio) {
                runtime.audio.onerror = null;
                runtime.audio.onended = null;
                runtime.audio.onplaying = null;
                runtime.audio.pause();
            }
            setSpeechActive(false);
            browserSpeech();
        }

        result.then(async blob => {
            if (!current()) return;
            if (!cached) {
                runtime.cache.set(text, blob);
                if (runtime.cache.size > VOICE_CACHE_LIMIT) runtime.cache.delete(runtime.cache.keys().next().value);
            }
            const audio = runtime.audio;
            runtime.url = URL.createObjectURL(blob);
            audio.src = runtime.url;
            audio.playbackRate = rate > 0.85 ? 1 : Math.max(0.72, rate);
            audio.onplaying = () => { if (current()) setSpeechActive(true); };
            audio.onended = finish;
            audio.onerror = fallback;
            await audio.play();
            runtime.audioReady = true;
        }).catch(fallback).finally(() => {
            clearTimeout(timeout);
            if (current()) runtime.request = null;
        });
    }, [mode, stop, unlock]);

    useEffect(() => {
        const runtime = runtimeRef.current;
        return () => clearMedia(runtime);
    }, []);

    return { speak, stop, unlock, speechActive };
}
