---
name: devland-browser
description: Usa o navegador do DevLand (um Chrome que a pessoa vê ao vivo no escritório, com abas e barra de endereço) para abrir o site do projeto, ver como ficou (print), clicar, digitar, preencher formulários e ler o console. Use para testar o que você construiu, reproduzir um bug na tela, conferir uma página depois de editar ou quando a pessoa pedir para "abrir o site", "testar no navegador", "clicar em", "ver o preview".
---

# Navegador do DevLand

A pessoa acompanha você pelo DevLand, que tem um **navegador de verdade** (Chrome, sem janela, no próprio computador).
Ela vê a mesma tela ao vivo no painel do escritório e pode clicar junto. Tudo é por `curl` em
`http://127.0.0.1:4747/api/browser` (porta em `$DEVLAND_PORT`, se definida). Use sempre o mesmo endereço base:

```bash
B="http://127.0.0.1:${DEVLAND_PORT:-4747}/api/browser"; J='Content-Type: application/json'
```

## Abrir o site

```bash
# Projeto: o DevLand sobe o servidor de desenvolvimento (npm run dev) da pasta e abre na porta certa.
curl -s -X POST "$B/open" -H "$J" -d "{\"folder\":\"$PWD\"}"
# Ou um endereço/porta que já está rodando (localhost, *.localhost, sites externos):
curl -s -X POST "$B/open" -H "$J" -d '{"url":"localhost:3000/login"}'
curl -s -X POST "$B/open" -H "$J" -d '{"url":"localhost:3000","newTab":true}'   # outra aba
```

O painel do navegador abre sozinho para a pessoa. Avise em uma frase o que abriu.

## Ver a página

```bash
curl -s "$B/screenshot" -o /tmp/devland-tela.png    # print da aba ativa (?full=1 = página inteira)
curl -s "$B/snapshot"                               # texto visível + elementos clicáveis com x,y
curl -s "$B/console"                                # console e erros de JavaScript da aba
```

Depois do print, **leia o arquivo PNG** (ferramenta de leitura de arquivos) para enxergar a tela. Prefira o
`snapshot` para achar onde clicar e o print para conferir o visual.

## Interagir

```bash
curl -s -X POST "$B/click" -H "$J" -d '{"text":"Entrar"}'          # pelo texto visível (botão, link, label)
curl -s -X POST "$B/click" -H "$J" -d '{"selector":"#salvar"}'     # por seletor CSS
curl -s -X POST "$B/click" -H "$J" -d '{"x":420,"y":310}'          # por coordenada (do snapshot ou do print)
curl -s -X POST "$B/type"  -H "$J" -d '{"selector":"input[name=email]","text":"a@b.com"}'
curl -s -X POST "$B/type"  -H "$J" -d '{"text":"busca","submit":true}'   # digita no campo em foco e aperta Enter
curl -s -X POST "$B/key"   -H "$J" -d '{"key":"Escape"}'           # Enter, Tab, Escape, ArrowDown, Backspace...
curl -s -X POST "$B/scroll" -H "$J" -d '{"dy":800}'
curl -s -X POST "$B/eval"  -H "$J" -d '{"js":"document.title"}'    # JavaScript na página (resultado em value)
```

Abas e navegação: `curl -s "$B"` lista as abas (`active` = a atual); `POST $B/tabs/<id>/back|forward|reload|close|activate`
e `POST $B/tabs/<id>/navigate {"url": "..."}`.

## Boas práticas

- Depois de editar o código, recarregue (`tabs/<id>/reload`) e tire um print novo antes de dizer que ficou certo.
- Confira o `console` quando algo não aparece: erro de JavaScript costuma ser a causa.
- O navegador é compartilhado com a pessoa: não feche abas que ela abriu sem motivo.
- Não digite senhas reais da pessoa; para login de teste, use os dados de teste do projeto ou pergunte.
- Se a rota responder `navegador do DevLand desligado` ou pedir para instalar o Chrome, diga isso à pessoa.
