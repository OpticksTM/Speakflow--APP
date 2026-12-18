import { useCallback, useEffect, useRef, useState } from 'react';
import { transcribeAudio } from './api';
import { blobToBase64, isRecordingSupported, startRecording } from './audioRecorder';

export default function usePracticeReply() {
    const active = useRef(null);
    const [phase, setPhase] = useState('idle');
    const [heard, setHeard] = useState('');
    const [error, setError] = useState('');
    const [online, setOnline] = useState(() => navigator.onLine);

    const cancel = useCallback(() => {
        active.current?.recorder?.cancel();
        active.current = null;
    }, []);

    useEffect(() => {
        const updateConnection = () => setOnline(navigator.onLine);
        window.addEventListener('online', updateConnection);
        window.addEventListener('offline', updateConnection);
        return () => {
            window.removeEventListener('online', updateConnection);
            window.removeEventListener('offline', updateConnection);
            cancel();
        };
    }, [cancel]);

    function reset() {
        cancel();
        setPhase('idle');
        setHeard('');
        setError('');
    }

    async function finish(attempt, reason) {
        if (active.current !== attempt || !attempt.recorder) return;
        const recorder = attempt.recorder;
        attempt.recorder = null;
        setPhase('processing');
        try {
            if (reason === 'nospeech') {
                recorder.cancel();
                throw new Error('Não ouvi a resposta. Tente falar mais perto do microfone.');
            }
            const { blob, mimeType } = await recorder.stop();
            if (active.current !== attempt) return;
            const audio = await blobToBase64(blob);
            if (active.current !== attempt) return;
            const { text } = await transcribeAudio({ audio, mimeType, language: 'en' });
            if (active.current === attempt) setHeard(text);
        } catch (error) {
            if (active.current === attempt) setError(error.message || 'Não consegui reconhecer a resposta.');
        } finally {
            if (active.current === attempt) {
                active.current = null;
                setPhase('idle');
            }
        }
    }

    async function record() {
        if (active.current) return;
        setError('');
        setPhase('starting');
        const attempt = {};
        active.current = attempt;
        try {
            const recorder = await startRecording({
                silenceMs: 2200,
                onAutoStop: reason => void finish(attempt, reason)
            });
            if (active.current !== attempt) {
                recorder.cancel();
                return;
            }
            attempt.recorder = recorder;
            setPhase('listening');
        } catch (error) {
            if (active.current !== attempt) return;
            active.current = null;
            setPhase('idle');
            setError(error.name === 'NotAllowedError'
                ? 'Para responder, permita o acesso ao microfone.'
                : 'Não foi possível abrir o microfone. Você pode continuar com as frases prontas.');
        }
    }

    return {
        available: online && isRecordingSupported(), online, phase, error, heard, record, reset,
        stop: () => { if (active.current) void finish(active.current); }
    };
}
