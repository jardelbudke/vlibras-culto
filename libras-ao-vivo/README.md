# Libras ao vivo (Live Libras)

**English** | [Português](README.pt-BR.md)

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

## Using it offline

With the internet on, open `run.bat` and check **Voz sem internet** (Offline speech) in the panel. The Portuguese speech model is downloaded once and the choice is remembered. After that the PC works without internet. The option only appears if Chrome offers Portuguese. Phone use still needs the internet.

## Using it on a phone

The phone does everything: it listens through its own microphone and shows the avatar. The PC must stay on, as the server. Nothing is installed on the phone; only the PC uses Tailscale.

1. Close the black window, if open, and open `run-phone.bat`.
2. Wait for the line **NO CELULAR, ABRA:** (On the phone, open:) in the black window, and type or send that address to the phone.
3. In Chrome on the phone, open the link, tap **Iniciar escuta** and allow the microphone.

- The link works on any network, including mobile data. **Anyone with the link can use the system**, so send it only to those who need it.
- If Tailscale on this PC already publishes another program, the system uses port 8443 (or 10000), and it shows in the address.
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
- **Encurtar paradas (teste)** (Shorten holds, experimental): only applies with the interpreter pace checked. It also speeds up the moments when the hands are nearly still in the middle of a sign (about 7% shorter). A hold may be part of the meaning: only use it in a service after a deaf person or interpreter has evaluated it.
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
