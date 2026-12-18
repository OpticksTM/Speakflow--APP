// frontend/src/App.jsx

import { lazy, Suspense, useState, useEffect } from 'react';
import Talk from './components/Talk';
const Chat = lazy(() => import('./components/Chat'));
const Quick = lazy(() => import('./components/Quick'));
const Practice = lazy(() => import('./components/Practice'));

const SETTINGS_KEY = 'speakflow_settings_v1';

// Valores iniciais: o app abre direto na tela de voz, sem passar por configuração
const DEFAULT_SETTINGS = {
    persona: 'alex',
    topic: 'diário',
    level: 'iniciante',
    autoSpeak: true,
    handsFree: false,
    voiceInputLanguage: 'en',
    coachVoice: 'device',
    showTranslations: true
};

function loadSettings() {
    try {
        const raw = window.localStorage.getItem(SETTINGS_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
                // A chave de API nunca é guardada no navegador (o backend usa a do .env)
                delete parsed.apiKey;
                return { ...DEFAULT_SETTINGS, ...parsed };
            }
        }
    } catch {
        // dados inválidos ou armazenamento indisponível: usa os valores iniciais
    }
    return { ...DEFAULT_SETTINGS };
}

function saveSettings(settings) {
    try {
        const safeSettings = { ...settings };
        delete safeSettings.apiKey;
        window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(safeSettings));
    } catch {
        // sem armazenamento: segue sem salvar
    }
}

export default function App() {
    const [settings, setSettings] = useState(() => loadSettings());
    const [mode, setMode] = useState('talk');
    const [scenarioRequest, setScenarioRequest] = useState('');

    useEffect(() => {
        saveSettings(settings);
    }, [settings]);

    const handleChangeSettings = (partial) => {
        setSettings(prev => ({ ...prev, ...partial }));
    };

    return (
        <main className="speakflow-backdrop flex min-h-dvh w-full items-center justify-center p-2 text-sf-cream sm:p-4">
            <Suspense fallback={<p role="status" className="text-slate-200">Carregando…</p>}>
                {mode === 'talk' && (
                    <Talk
                        settings={settings}
                        onChangeSettings={handleChangeSettings}
                        onOpenChat={() => setMode('chat')}
                        onOpenQuick={() => setMode('quick')}
                        onOpenPractice={() => setMode('practice')}
                        scenarioRequest={scenarioRequest}
                        onScenarioOpened={() => setScenarioRequest('')}
                    />
                )}
                {mode === 'chat' && (
                    <Chat appState={settings} onExit={() => setMode('talk')} onSwitchMode={() => setMode('quick')} />
                )}
                {mode === 'quick' && (
                    <Quick appState={settings} onExit={() => setMode('talk')} onSwitchMode={() => setMode('chat')} />
                )}
                {mode === 'practice' && (
                    <Practice
                        settings={settings}
                        onExit={() => setMode('talk')}
                        onLive={request => {
                            setScenarioRequest(request);
                            setMode('talk');
                        }}
                    />
                )}
            </Suspense>
        </main>
    );
}
