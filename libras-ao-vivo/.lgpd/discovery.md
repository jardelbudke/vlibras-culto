# Diagnóstico técnico (2026-12-30)

Análise do código. Não é parecer jurídico.

## Fluxo dos dados
| Dado | Onde passa ou fica | Prazo hoje |
|---|---|---|
| Voz de quem fala | Chrome. No modo padrão, vai para o serviço de voz do Google. Com "Voz sem internet" (`web/panel.html:239`), o código pede reconhecimento no aparelho | Não é gravada pelo sistema |
| Texto falado e glosas (fila) | `localStorage` do navegador, até 300 itens (`web/queue.js:221`) | Ignorado após 2 h, mas continua gravado até ser sobrescrito |
| Texto do teste gravado | `C:\IgrejaLibras\registros\*.jsonl` (3 arquivos hoje). Só quando se clica em "Gravar teste"; inclui o identificador do navegador | Sem prazo |
| Áudio e texto no modo celular | Celular, depois PC, por Tailscale Funnel (`server.py:358`) | Não se aplica |

O avatar, o tradutor e os sinais são locais. Há um endereço `vlibras.gov.br/local/logo.png` no player; o restante do player não foi analisado.
O protótipo antigo `vlibras-voz-historico-v3.html` carrega o widget de `vlibras.gov.br`.

## Gap analysis
| Dimensão | Status | Evidência |
|---|---|---|
| Inventário de dados | PARCIAL | Tabela acima |
| Base legal de quem fala | GAP | Nenhum registro de consentimento. Conteúdo religioso pode revelar convicção (Art. 5º, II; base no Art. 11) |
| Transparência | GAP | O LEIA-ME diz que a voz usa internet, mas não há aviso a quem fala |
| Transferência internacional | VALIDAÇÃO EXTERNA | Só no modo de voz pela internet |
| Retenção | GAP | Registros sem prazo de eliminação |
| Canal de privacidade (Res. 2/2022, Art. 11) | GAP | Não há |
| Segurança do acesso externo | PARCIAL | Ver abaixo |
| ECA Digital | N/A (preliminar) | Ferramenta interna, sem cadastro nem loja pública, não dirigida a menores. Rever se o link for divulgado à congregação |
| Alto risco / RIPD | Não obrigatório (preliminar) | Há dado possivelmente sensível, mas sem larga escala nem impacto significativo |

## Achados de segurança
1. `install.bat` instala pacotes com `--extra-index-url https://test.pypi.org/simple/` e `--index-strategy unsafe-best-match`. No TestPyPI qualquer pessoa publica pacotes, e um pacote malicioso com nome de uma dependência poderia ser instalado e executado.
2. No modo celular, o link público dá acesso completo, o código não expira sozinho e vai no endereço do primeiro acesso.
3. Quem tem o link pode enviar para `/registro` sem limite de total e encher o disco (`server.py:304`).
4. No modo local, `do_POST` confere o `Host`, mas não a origem: uma página aberta no mesmo computador poderia enviar dados a `localhost`. Impacto baixo.

Pontos positivos: servidor só em `127.0.0.1`, comparação segura do código, cookie `HttpOnly` e `Secure`, bloqueio de acesso a arquivos fora de `web/`.
