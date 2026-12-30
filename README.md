# Pega-Ladrão

Jogo arcade em pixel art para o navegador. Você é o segurança de uma loja de três andares e precisa pegar o ladrão antes que ele chegue ao telhado e fuja no helicóptero do comparsa, ou antes que o relógio zere.

![Tela do jogo](docs/tela-jogo.png)

## Como jogar

| Tecla | O que faz |
|---|---|
| ← → ou A D | Correr |
| ↑ ou W ou Espaço | Pular. No pé da escada rolante ou na porta do elevador: subir |
| ↓ ou S | Abaixar. No topo da escada rolante ou na porta do elevador: descer |
| P ou Esc | Pausar |

No celular aparecem botões na tela (jogue com o aparelho deitado).

- **Carrinhos, caixas e bolas:** pule por cima. **Drones:** abaixe. Cada batida custa 3 segundos.
- **Elevador:** atalho entre o térreo e o 3º andar. Chegue antes do ladrão no andar de cima e espere por ele.
- Se você estiver no caminho, o ladrão dá meia-volta e desce a escada.
- **Sacolas** que o ladrão deixa cair valem 100 pontos.
- Pegar o ladrão vale 500 pontos, mais 20 por segundo que sobrou e 150 por turno. A cada 10.000 pontos, uma vida extra.
- A cada turno o ladrão fica mais rápido e aparecem mais obstáculos.

## Conta, recordes e ranking

Como os outros jogos (Trilha, Damas, Dominó, H-Racer), o Pega-Ladrão pede entrada com **e-mail e senha**. Na conta ficam os ajustes de som, o recorde e as estatísticas (partidas, ladrões pegos, fugas, sacolas, tempo de jogo). O ranking mostra as 20 maiores pontuações, uma por conta.

As contas ficam em arquivos JSON na pasta `data/`, que o `data/.htaccess` bloqueia para acesso pela internet. Senhas são guardadas com `password_hash`. Há limite de tentativas de login e proteção contra envio de pontuação impossível.

Login com Google é opcional: crie `data/config.json` com `{"google_client_id": "..."}`.

## Instalar na hospedagem

1. Copie os arquivos para uma pasta do site (ex.: `public_html/pega-ladrao`). Precisa de PHP 8.
2. Dê permissão de gravação (755 ou 775) à pasta `data`.
3. Para atualizar depois, abra `atualizador.php` no navegador e clique em **Atualizar agora**. Ele baixa a versão mais nova do GitHub e nunca mexe em `data/`.

Para testar no próprio computador sem PHP, rode um servidor simples na pasta (`python3 -m http.server`) e abra `http://localhost:8000`: o jogo abre sem conta.

## Testes

```bash
node tests/game_test.mjs
```

## Licença

GPL-3.0-or-later. Código, arte em pixel e música feitos para este jogo, com ajuda de IA (Claude, da Anthropic).
