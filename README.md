# Libras ao vivo (Live Libras)

**English**

Chrome turns the microphone into text, the text is translated, and the VLibras avatar signs everything in Libras (Brazilian Sign Language), in order. The avatar, translator and signs stay on this computer. Chrome's speech recognition uses the internet.

The screens are in Portuguese, so button and message names below are kept as they appear, with a translation in parentheses.

## First of all: is the computer good enough?

Open `web/diagnostics.html` in Chrome on the church computer, click **Testar microfone e voz** (Test microphone and voice) and say a sentence.

Recommended: 64-bit Windows 10 or 11, 4 cores, 8 GB of memory, SSD and 3 GB free. No graphics card needed. Windows 8 must be upgraded.

## Install (once, with internet)

1. Install Google Chrome.
2. Open `install.bat`. Downloading the signs can take about 1 hour. If it stops, open it again: it resumes.

To move it to another computer, copy this folder and also `C:\IgrejaLibras`, to the same place.

## At each service

1. Set Windows to **extend** the screen to the projector, not duplicate it.
2. In Windows, choose the sound desk input as the default microphone.
3. Open `run.bat`. The control panel and the projector screen open. Do not close the black window.
4. Drag the projector screen to the projector and double-click the caption for full screen.
5. In the panel, wait for the indicators to turn green and click **Iniciar escuta** (Start listening).

Do not minimize the projector screen: Chrome freezes the avatar.

## Using it on a phone

The phone does everything: it listens through its own microphone and shows the avatar. The PC must stay on, as the server. Nothing is installed on the phone; only the PC uses Tailscale.

1. Close the black window, if open, and open `run-phone.bat`.
2. Wait for the line **NO CELULAR, ABRA:** (On the phone, open:) in the black window, and type or send that address to the phone.
3. In Chrome on the phone, open the link, tap **Iniciar escuta** and allow the microphone.

- The link works on any network, including mobile data. **Anyone with the link can use the system**, so send it only to those who need it.
- The link code is stored in `C:\IgrejaLibras\codigo-celular.txt`. To change it, delete the file and reopen.
- Closing the black window stops the link.
- The spoken text and the signs travel over the internet, through Tailscale, encrypted.
- The first time, the avatar takes a while to load on the phone (about 17 MB).
- If it says Tailscale did not open the link, run `tailscale funnel 8765` in another window to see why.

## Panel indicators

| Message | What to do |
|---|---|
| Microfone bloqueado (Microphone blocked) | Click the padlock in the address bar and allow the microphone |
| Sem internet para a voz (No internet for speech) | Check the network. Listening resumes by itself and the queue goes on |
| Telão sem resposta (Projector screen not responding) | Reopen it with **Abrir telão** (Open screen). The interrupted segment is repeated |
| Tradutor indisponível (Translator unavailable) | The avatar goes on word by word. Run `install.bat` again |
| High delay (**Atraso**) | Raise the maximum speed. Above 2x, ask a deaf person whether it can be followed |

Words with no sign in the dictionary are fingerspelled.

## Limits

The avatar signs more slowly than people speak, so the delay grows with fast speech. Machine translation makes mistakes and does not replace an interpreter. Ask a deaf person to evaluate it before using it in a service.

## Credits

The avatar, translator and dictionary come from the VLibras project (LAVID/UFPB). The avatar and translator are licensed under LGPL-3.0, in `web/unity/LICENSE`.

## Adjusting the pace

- **Velocidade mínima** (Minimum speed): avatar pace when there is no delay (default 1.25x). Raise it for faster movements all the time. The maximum always prevails over the minimum.
- **Pace during a batch:** if the queue grows while the avatar is signing, it speeds up on the next sign, without waiting for the batch to end. It never exceeds the maximum speed.
- **Soletrar mais rápido** (Fingerspell faster): words with no sign are spelled 1.6 times faster than the rest, up to 3x.
- **Ritmo de intérprete (teste)** (Interpreter pace, experimental): shortens the raising and lowering of the hands in each sign, so a sentence takes about two thirds of the time. Each sign stays on screen for less time. Off by default: only use it in a service after a deaf person or interpreter has evaluated it. The projector screen reloads by itself when you toggle it.
- **Pausa para cortar** (Pause to cut): silence needed to send a segment. Use 1.0 s if sentences come out choppy, or 0.5 s to start sooner.
- **Encurtar com atraso** (Shorten when delayed): above 20 seconds of delay, drops linking words (que, por, com, de, em, o, a, ser, estar). The list is at the top of `web/queue.js` and should be evaluated by a deaf person or interpreter.
- **Quick start:** the official avatar stands still for about 1 second before each batch, and the projector screen removes almost all of that wait. If the beginning of a sign looks cut off, open `http://localhost:8765/screen.html?quickStart=0` instead of the projector screen and compare.

## Avatar T-shirt

1. Save the logo as `web\avatar\logo.png`, preferably with a transparent background.
2. Reload the projector screen (F5) or the page on the phone.

To adjust it, edit `web\avatar\shirt.json`: `tamanho` (size; 0.22 is small, on the chest), `horizontal` and `vertical` (position, from 0 to 1) and `cor` (shirt color, such as `"#202a55"`; empty uses navy blue). Prefer a plain dark color, so the hands stand out. Without `logo.png`, the avatar looks like the original.

## Speech cleanup

Before translating, the program removes filler words ("né", "tipo assim", "tá" at the end of a sentence) and words repeated by stuttering ("eu eu"). Meaningful repetitions, such as "amém amém", are kept. The caption shows the original speech. The lists are in `cleanup.json`: edit it and reopen `run.bat`.

## Evaluating with a deaf person or interpreter

1. Open the panel and the projector screen, without starting to listen.
2. Type a sentence in the panel text field and send it. Example: "Deus amou o mundo e deu o seu filho para todos terem vida eterna".
3. Repeat the same sentence with the minimum speed at 1x, 1.25x, 1.5x and 2x. Note up to which one the person follows well.
4. Check **Ritmo de intérprete (teste)** and repeat. Ask whether the signs are still clear.
5. Leave the panel at the fastest pace the person approved.

## Recording a test

1. In the panel, click **Gravar teste** (Record test) and then **Iniciar escuta**.
2. Speak for 5 to 10 minutes and click **Parar gravação** (Stop recording).

The file is saved in `C:\IgrejaLibras\registros`. It holds the spoken text, the glosses and the timings, with no audio, and does not leave the computer. Delete the ones you no longer need. `analyze_log.py` shows a summary of the latest test.

## Fixing a wrong sign

The gloss (the uppercase words in the panel) shows what the avatar will sign. If one is wrong, add the replacement to `corrections.json`, in the format `"WRONG": "RIGHT"`, and reopen `run.bat`.

## Development

Run `npm test` (needs Node.js, and `install.bat` run once).


# Libras ao vivo

**Português**

O microfone vira texto no Chrome, o texto é traduzido e o avatar do VLibras sinaliza tudo em ordem. Avatar, tradutor e sinais ficam neste computador. A voz do Chrome usa internet.

## Antes de tudo: o computador serve?

Abra `web/diagnostics.html` no Chrome do computador da igreja, clique em **Testar microfone e voz** e fale uma frase.

Recomendado: Windows 10 ou 11 de 64 bits, 4 núcleos, 8 GB de memória, SSD e 3 GB livres. Não precisa de placa de vídeo. Windows 8 precisa ser atualizado.

## Instalar (uma vez, com internet)

1. Instale o Google Chrome.
2. Abra `install.bat`. O download dos sinais pode levar cerca de 1 hora. Se parar, abra de novo: ele continua.

Para levar a outro computador, copie esta pasta e também `C:\IgrejaLibras`, para o mesmo lugar.

## Em cada culto

1. Configure o Windows para **estender** a tela no projetor, não duplicar.
2. No Windows, escolha a entrada da mesa de som como microfone padrão.
3. Abra `run.bat`. Abrem o painel e o telão. Não feche a janela preta.
4. Arraste o telão para o projetor e dê dois cliques na legenda para tela cheia.
5. No painel, espere os indicadores ficarem verdes e clique em **Iniciar escuta**.

Não minimize o telão: o Chrome congela o avatar.

## Usar no celular

O celular faz tudo: ouve pelo microfone dele e mostra o avatar. O PC precisa ficar ligado, como servidor. No celular não se instala nada; só o PC usa o Tailscale.

1. Feche a janela preta, se estiver aberta, e abra o `run-phone.bat`.
2. Espere aparecer na janela preta a linha **NO CELULAR, ABRA:** e digite ou envie esse endereço para o celular.
3. No Chrome do celular, abra o link, toque em **Iniciar escuta** e permita o microfone.

- O link funciona em qualquer rede, inclusive nos dados móveis. **Quem tiver o link consegue usar o sistema**, então envie só para quem precisa.
- O código do link fica em `C:\IgrejaLibras\codigo-celular.txt`. Para trocar, apague o arquivo e reabra.
- Fechando a janela preta, o link para de funcionar.
- O texto falado e os sinais trafegam pela internet, pelo Tailscale, com criptografia.
- Na primeira vez o avatar demora a carregar no celular (cerca de 17 MB).
- Se aparecer que o Tailscale não abriu o link, rode `tailscale funnel 8765` em outra janela para ver o motivo.

## Indicadores do painel

| Aviso | O que fazer |
|---|---|
| Microfone bloqueado | Clique no cadeado da barra de endereço e permita o microfone |
| Sem internet para a voz | Confira a rede. A escuta volta sozinha e a fila continua |
| Telão sem resposta | Reabra em **Abrir telão**. O trecho interrompido é repetido |
| Tradutor indisponível | O avatar segue palavra por palavra. Rode `install.bat` de novo |
| Atraso alto | Aumente a velocidade máxima. Acima de 2x, peça a uma pessoa surda para dizer se dá para acompanhar |

Palavras sem sinal no dicionário são soletradas.

## Limites

O avatar sinaliza mais devagar do que se fala, então o atraso cresce em fala rápida. A tradução automática erra e não substitui um intérprete. Peça a avaliação de uma pessoa surda antes de usar no culto.

## Origem

Avatar, tradutor e dicionário são do projeto VLibras (LAVID/UFPB). Avatar e tradutor têm licença LGPL-3.0, em `web/unity/LICENSE`.

## Ajustar o ritmo

- **Velocidade mínima:** ritmo do avatar quando não há atraso (padrão 1,25x). Aumente para movimentos mais rápidos o tempo todo. A máxima sempre vale mais que a mínima.
- **Ritmo durante o lote:** se a fila cresce enquanto o avatar sinaliza, ele acelera no sinal seguinte, sem esperar o lote acabar. Nunca passa da velocidade máxima.
- **Soletrar mais rápido:** palavras sem sinal são soletradas 1,6 vez mais depressa que o resto, até o limite de 3x.
- **Ritmo de intérprete (teste):** encurta a subida e a descida das mãos em cada sinal, e a frase leva cerca de dois terços do tempo. O sinal fica menos tempo parado na tela. Vem desligado: só use no culto depois da avaliação de uma pessoa surda ou intérprete. Ao marcar ou desmarcar, o telão recarrega sozinho.
- **Pausa para cortar:** silêncio necessário para enviar o trecho. Use 1,0 s se as frases saírem picadas, ou 0,5 s para começar mais cedo.
- **Encurtar com atraso:** acima de 20 segundos de atraso, tira palavras de ligação (que, por, com, de, em, o, a, ser, estar). A lista fica no começo de `web/queue.js` e deve ser avaliada por uma pessoa surda ou intérprete.

- **Início rápido:** o avatar oficial fica cerca de 1 segundo parado antes de cada lote, e o telão corta quase toda essa espera. Se o começo de um sinal parecer cortado, abra `http://localhost:8765/screen.html?quickStart=0` no lugar do telão e compare.

## Camiseta do avatar

1. Salve o logotipo como `web\avatar\logo.png`, de preferência com fundo transparente.
2. Atualize o telão (F5) ou a página no celular.

Para ajustar, edite `web\avatar\shirt.json`: `tamanho` (0.22 é pequeno, no peito), `horizontal` e `vertical` (posição, de 0 a 1) e `cor` da camisa (como `"#202a55"`; vazio usa azul-escuro). Prefira uma cor lisa e escura, para as mãos aparecerem bem. Sem o arquivo `logo.png`, o avatar fica como o original.

## Limpeza da fala

Antes de traduzir, o programa tira vícios de fala ("né", "tipo assim", "tá" no fim da frase) e palavras repetidas por gagueira ("eu eu"). Repetições com sentido, como "amém amém", ficam. A legenda mostra a fala original. As listas estão em `cleanup.json`: edite e reabra o `run.bat`.

## Avaliar com uma pessoa surda ou intérprete

1. Abra o painel e o telão, sem iniciar a escuta.
2. Digite uma frase no campo de texto do painel e envie. Exemplo: "Deus amou o mundo e deu o seu filho para todos terem vida eterna".
3. Repita a mesma frase com a velocidade mínima em 1x, 1,25x, 1,5x e 2x. Anote até onde a pessoa acompanha bem.
4. Marque **Ritmo de intérprete (teste)** e repita. Pergunte se os sinais continuam claros.
5. Deixe no painel o ritmo mais rápido que a pessoa aprovou.

## Gravar um teste

1. No painel, clique em **Gravar teste** e depois em **Iniciar escuta**.
2. Fale de 5 a 10 minutos e clique em **Parar gravação**.

O arquivo fica em `C:\IgrejaLibras\registros`. Ele guarda o texto falado, as glosas e os tempos, sem áudio, e não sai do computador. Apague os que não precisar mais. `analyze_log.py` mostra o resumo do último teste.

## Corrigir um sinal errado

A glosa (as palavras em maiúsculas no painel) mostra o que o avatar vai sinalizar. Se uma estiver errada, acrescente a troca em `corrections.json`, no formato `"ERRADO": "CERTO"`, e reabra o `run.bat`.
