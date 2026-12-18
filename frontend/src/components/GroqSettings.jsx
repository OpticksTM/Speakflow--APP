import { useEffect, useState } from 'react';
import { getAiHealth } from '../services/api';

const messages = {
    checking: 'Verificando o servidor…',
    configured: 'Chave da Groq configurada neste servidor.',
    missing: 'Configure uma chave para usar a conversa e o microfone com a Groq.',
    unavailable: 'O servidor do SpeakFlow está indisponível. Inicie o backend e tente novamente.'
};

export default function GroqSettings() {
    const [status, setStatus] = useState('checking');
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        const controller = new AbortController();
        let active = true;
        const timeout = setTimeout(() => controller.abort(), 5000);
        getAiHealth(controller.signal)
            .then(data => {
                if (active) setStatus(data.providers.includes('groq') ? 'configured' : 'missing');
            })
            .catch(() => {
                if (active) setStatus('unavailable');
            })
            .finally(() => clearTimeout(timeout));
        return () => {
            active = false;
            clearTimeout(timeout);
            controller.abort();
        };
    }, [attempt]);

    return (
        <section aria-labelledby="groq-settings-heading" className="rounded-2xl border border-sf-edge bg-sf-surface p-4">
            <h3 id="groq-settings-heading" className="text-sm font-semibold text-sf-cream">Groq</h3>
            <p role="status" className={'mt-1 text-sm ' + (status === 'configured' ? 'text-sf-mint' : 'text-sf-muted')}>
                {messages[status]}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
                <a
                    href="https://console.groq.com/keys"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-sf-mint px-3 text-sm font-semibold text-sf-night hover:bg-sf-mint-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sf-mint"
                >
                    Criar chave na Groq
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-4">
                        <path d="M7 17 17 7M7 7h10v10" />
                    </svg>
                </a>
                <button
                    type="button"
                    disabled={status === 'checking'}
                    onClick={() => {
                        setStatus('checking');
                        setAttempt(value => value + 1);
                    }}
                    className="min-h-11 cursor-pointer rounded-xl border border-sf-edge px-3 text-sm font-medium text-sf-cream hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sf-mint disabled:opacity-50"
                >
                    Verificar configuração
                </button>
            </div>
            <details className="mt-3 text-sm text-sf-muted">
                <summary className="min-h-8 cursor-pointer py-1 font-medium text-sf-cream">Como usar a chave no SpeakFlow</summary>
                <ol className="mt-2 list-decimal space-y-2 pl-5 leading-relaxed">
                    <li>Entre na Groq, selecione <strong>Create API Key</strong> e copie a chave.</li>
                    <li>No VS Code, abra <code>backend/.env</code> e preencha <code>GROQ_API_KEY</code>. Se precisar criar o arquivo, copie <code>backend/.env.example</code>.</li>
                    <li>Reinicie o backend e toque em <strong>Verificar configuração</strong>.</li>
                </ol>
            </details>
        </section>
    );
}
