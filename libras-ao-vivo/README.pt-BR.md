# Libras ao vivo

[English](README.md) | **Português**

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

## Usar sem internet

Com a internet ligada, abra `run.bat` e marque **Voz sem internet** no painel. A voz em português é baixada uma vez e a opção fica lembrada. Depois disso o PC funciona sem internet. A opção só aparece se o Chrome oferecer português. O uso pelo celular continua precisando de internet.

## Usar no celular

O celular faz tudo: ouve pelo microfone dele e mostra o avatar. O PC precisa ficar ligado, como servidor. No celular não se instala nada; só o PC usa o Tailscale.

1. Feche a janela preta, se estiver aberta, e abra o `run-phone.bat`.
2. Espere aparecer na janela preta a linha **NO CELULAR, ABRA:** e digite ou envie esse endereço para o celular.
3. No Chrome do celular, abra o link, toque em **Iniciar escuta** e permita o microfone.

- O link funciona em qualquer rede, inclusive nos dados móveis. **Quem tiver o link consegue usar o sistema**, então envie só para quem precisa.
- Se o Tailscale deste PC já publica outro programa, o sistema usa a porta 8443 (ou 10000), e ela aparece no endereço.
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
- **Encurtar paradas (teste):** só vale com o ritmo de intérprete marcado. Acelera também os momentos em que as mãos ficam quase paradas no meio do sinal (cerca de 7% a menos de duração). Uma parada pode fazer parte do sentido: só use no culto depois da avaliação de uma pessoa surda ou intérprete.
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
