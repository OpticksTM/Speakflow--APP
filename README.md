<p align="center">
  <img src="./frontend/public/speakflow-mark.webp" alt="Símbolo do SpeakFlow" width="104">
</p>

# SpeakFlow

Prática de inglês para falantes de português. Treine uma situação real, ouça como a frase soa e tente responder em voz alta.

- **Treino guiado** — pratique no café, no aeroporto e em uma reunião. Cada cenário tem três interações. Ouça a pergunta, formule sua resposta de cabeça e veja um exemplo em inglês. O navegador guarda os cenários concluídos.
- **Conversa por voz e chat** — a conversa por voz começa cada dia com uma pergunta curta e respostas completas para escolher, ouvir e repetir. Você também pode praticar por texto. A IA responde em inglês e oferece traduções e correções quando cabem. Se precisar de uma ideia, escolha **O que posso dizer?** para ver e ouvir uma sugestão de resposta. Selecione o idioma do microfone antes de falar. Quando uma transcrição precisa de revisão, você pode editar o texto antes de enviá-lo.
- **Frase rápida** — escreva ou dite o que quer dizer e veja uma formulação natural em inglês, com alternativas quando disponíveis.

## Rodar localmente

Use Node.js 22.12+ e npm. Na raiz do repositório:

```bash
npm ci --prefix backend
npm ci --prefix frontend
npm run build --prefix frontend
npm start --prefix backend
```

Abra [http://127.0.0.1:3000](http://127.0.0.1:3000) e escolha **Treino guiado** para começar sem chaves ou banco. A leitura em voz alta depende das vozes disponíveis no navegador ou no dispositivo.

### Ativar a IA

Copie `backend/.env.example` para `backend/.env`. Coloque a chave apenas nesse arquivo.

| O que você quer praticar | O que configurar |
| --- | --- |
| Chat, texto na conversa por voz e tradução | `GROQ_API_KEY` ou `GEMINI_API_KEY` |
| Microfone na conversa por voz e na opção **Repetir** | `GROQ_API_KEY` |
| Histórico no PostgreSQL local | `DATABASE_URL` ou as variáveis `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` e `DB_NAME` |

Você pode gerar as chaves no [console da Groq](https://console.groq.com/keys) ou no [Google AI Studio](https://aistudio.google.com/app/apikey). Com as duas chaves, o servidor começa pelo provedor definido em `AI_PROVIDER` e tenta o outro caso a primeira chamada falhe. A prática no navegador funciona com o histórico local mesmo sem PostgreSQL.

### Desenvolvimento

Em dois terminais, na raiz:

```bash
npm run dev --prefix backend
npm run dev --prefix frontend
```

Acesse a URL indicada pelo Vite. Ele encaminha `/api` ao backend local. Se alterar a porta do backend, defina `SPEAKFLOW_API_TARGET` no ambiente do Vite ou em `frontend/.env`. O frontend também aceita `VITE_API_URL` para uma API em outro endereço. Nesse caso, configure `CORS_ORIGIN` no backend com a origem do frontend.

```bash
npm test --prefix backend
npm run lint --prefix frontend
```

A interface principal fica em `frontend/`. A versão estática anterior continua na raiz do repositório.
