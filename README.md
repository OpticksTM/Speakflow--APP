<h1 align="center">
  <img src="./docs/brand/speakflow-cover.webp" alt="SpeakFlow com Alex, o petauro creme" width="960">
</h1>

O SpeakFlow é um guia de bolso para praticar inglês em conversas do dia a dia. Conte em português o que quer ensaiar e o Alex começa o diálogo em inglês. Quando faltar uma ideia, toque em **O que posso dizer?** para ver, ouvir e repetir respostas completas.

## Rodar localmente

Você precisa de Git, **Node.js 22.12 ou superior** e npm. No terminal:

```bash
git clone https://github.com/OpticksTM/Speakflow--APP.git speakflow
cd speakflow
npm ci --prefix backend
npm ci --prefix frontend
npm run build --prefix frontend
npm start --prefix backend
```

Se já tiver o repositório, abra um terminal na pasta que contém `frontend/` e `backend/` e comece pelo primeiro `npm ci`.

Abra [http://127.0.0.1:3000](http://127.0.0.1:3000) e escolha **Cenários**. Você já pode praticar com diálogos prontos sem configurar chaves ou banco. O botão **Ouvir** usa as vozes disponíveis no aparelho por padrão. O reconhecimento pelo microfone depende da configuração da Groq.

## Configurar conversa e microfone

Copie `backend/.env.example` para `backend/.env` se ainda não tiver esse arquivo.

```bash
cp backend/.env.example backend/.env
```

No PowerShell, use `Copy-Item backend/.env.example backend/.env`. Abra o arquivo `backend/.env` e preencha as variáveis dos recursos que quer usar. Mantenha as chaves nesse arquivo local.

| Recurso | Configuração no backend |
| --- | --- |
| Conversa por texto e Frase rápida | `GROQ_API_KEY` ou `GEMINI_API_KEY` |
| Microfone e reconhecimento da fala | `GROQ_API_KEY` |
| Voz natural em inglês | `GROQ_API_KEY`. Ative **Voz natural do Alex** em **Ajustes**. O recurso é opcional e pode consumir créditos. |
| Histórico no servidor | `DATABASE_URL` para um banco PostgreSQL disponível. O progresso dos cenários e as frases de revisão ficam no navegador. |

No SpeakFlow, abra **Ajustes → Groq → Criar chave na Groq** para entrar no console oficial. Para usar o Gemini, gere a chave no [Google AI Studio](https://aistudio.google.com/app/apikey). Com as duas chaves configuradas, `AI_PROVIDER` escolhe qual provedor de conversa o servidor tenta primeiro.

Reinicie o backend e toque em **Verificar configuração** no painel da Groq. A checagem confirma se o servidor encontrou a chave. Faça uma conversa curta no app para verificar se a Groq aceita a chave.

## Desenvolver no VS Code

Abra a pasta do repositório no VS Code. Depois de instalar as dependências, use dois terminais integrados.

| Terminal | Comando |
| --- | --- |
| Backend | `npm run dev --prefix backend` |
| Frontend | `npm run dev --prefix frontend` |

Abra a URL exibida pelo Vite, normalmente [http://localhost:5173](http://localhost:5173). O Vite encaminha `/api` ao backend em `http://127.0.0.1:3000`. Se mudar `PORT` no backend, ajuste também `SPEAKFLOW_API_TARGET` em `frontend/.env` e reinicie o Vite. Se abrir o app pela porta 3000, rode o build novamente para ver mudanças no frontend.

### Testes e build

```bash
npm test --prefix backend
npm test --prefix frontend
npm run lint --prefix frontend
npm run build --prefix frontend
```

## Usar no celular

Sirva a versão compilada por HTTPS em um endereço que o celular consiga acessar. Depois do primeiro acesso com internet, adicione o SpeakFlow à tela inicial pelo navegador. Os cenários com frases prontas e a revisão funcionam offline. A conversa com IA e o reconhecimento do microfone usam a rede.

Para testar uma instalação individual por HTTPS com acesso privado, configure `SPEAKFLOW_PILOT_PASSWORD` no backend e entre com o usuário `speakflow`.

## Praticar em poucos minutos

- **Conversa livre** — diga ou escreva o que quer ensaiar. O Alex assume o outro papel e conversa em inglês. Se a transcrição estiver errada, você pode corrigi-la antes de enviar.
- **Cenários** — comece no café, no aeroporto ou numa reunião. Ouça a pergunta, veja ideias de resposta e siga no seu ritmo.
- **Frases para rever** — guarde uma frase que usaria de verdade e tente dizê-la em inglês na próxima revisão.
- **Frase rápida** — escreva ou dite em português e veja como dizer em inglês.
