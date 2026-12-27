# 🌱 Life Reset — Rastreador de Hábitos Gamificado

Um app de hábitos que transforma sua rotina num jogo, inspirado no conceito de **Life Reset**: um período curto e intenso (30 dias por padrão) para reconstruir corpo, mente, alma e disciplina, um dia de cada vez.

## ✨ Recursos

- **XP e níveis**: cada hábito vale XP (fácil 10 · médio 20 · difícil 30). Suba de nível e ganhe títulos: Iniciante → Aprendiz → Disciplinado → Guerreiro → Veterano → Mestre → Lenda → Transcendido.
- **Hábitos com contador** 🔁: leu 30 páginas em vez de 10? Marque 3 vezes e ganhe 3x o XP. Dá para ligar em qualquer hábito.
- **Dia Perfeito**: complete todos os hábitos do dia e ganhe **+50% de XP** (com confete 🎉).
- **4 pilares/atributos de RPG**: 💪 Corpo, 🧠 Mente, 🧘 Alma e ⚔️ Disciplina, cada um com nível próprio.
- **Sequências (streaks)**: um dia conta como bem-sucedido quando você atinge a meta (70% dos hábitos por padrão, configurável). Também há sequência por hábito.
- **Grade do reset**: visual do seu desafio de 7/21/30/66/90 dias.
- **20 conquistas** para desbloquear.
- **Aba de treino com 4 programas**, cada um com progressão automática, dicas e links de vídeos:
  - 🤸 **Calistenia**: barra, flexão, paralelas, pernas e abdômen, do iniciante ao avançado.
  - 🏋️ **Academia**: divisões Full body, Superior/Inferior, ABC, Push/Pull/Legs e treinos por grupo muscular (peito, costas, pernas, ombros, braços, abdômen). Bateu a meta 2x seguidas, o app sobe a carga.
  - 🏃 **Corrida**: da caminhada aos 10 km, alternando corrida e caminhada.
  - ⚡ **Híbrido**: alterna dias de força (calistenia ou academia) e de corrida.
- **Visão e anti-visão**: escreva quem você quer ser e a vida da qual está fugindo, além de uma missão do reset.
- **Diário** diário de reflexão.
- **Registro retroativo**: navegue para dias anteriores e marque o que esqueceu.
- **Hábitos personalizáveis**: adicione, renomeie, arquive ou exclua.
- **Backup**: exporte e importe seus dados em JSON.
- **Funciona offline** e pode ser **instalado no celular** (PWA).

## 🚀 Como usar

### Online (GitHub Pages)
1. No repositório, vá em **Settings → Pages**.
2. Em *Source*, escolha **Deploy from a branch**, branch `main`, pasta `/ (root)`, e salve.
3. Em ~1 minuto o app estará em `https://SEU-USUARIO.github.io/NOME-DO-REPO/`.
4. No celular, abra o link e use **"Adicionar à tela inicial"** para usar como app.

### Localmente
Abra o `index.html` no navegador, ou rode um servidor simples:
```bash
python3 -m http.server 8000
# acesse http://localhost:8000
```

## 🗂️ Hábitos padrão do reset

| Pilar | Hábitos |
|---|---|
| ⚔️ Disciplina | Acordar cedo, arrumar a cama, sem redes sociais até o meio-dia, dormir antes das 23h |
| 💪 Corpo | 2L de água, treino de 30 min, comer limpo, pegar sol/caminhar |
| 🧠 Mente | Ler 10 páginas, bloco de trabalho focado de 90 min |
| 🧘 Alma | Meditar 10 min, escrever no diário, gratidão |

Tudo pode ser editado em **⚙️ Config**.

## 🔒 Privacidade
Não há servidor nem conta: seus dados ficam apenas no `localStorage` do seu navegador. Use o backup para levar seus dados para outro aparelho.

## 🛠️ Tecnologia
HTML, CSS e JavaScript puros, sem dependências e sem build.
