# Novidades

O que entrou em cada versão do Habblaud. Cada versão tem a sua seção aqui, e o texto dela vira as notas da
[release no GitHub](https://github.com/marmottajr/habblaud/releases) (`npm run release`), que o Habblaud abre em
**Configurações › Sobre › Ver o que mudou**.

O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/), e os números seguem o
[versionamento semântico](https://semver.org/lang/pt-BR/): correção sobe o último número (0.2.**1**), novidade sobe o
do meio (0.**3**.0).

## [Não lançado]

### Visual

- **Configurações no celular:** agora sobem de baixo e cobrem a barra de abas, sem cortar o conteúdo.
- **Início no celular:** a dica do gráfico não faz mais a página rolar para o lado, e o botão **+** do topo voltou a aparecer.

### Corrigido

- **Puxar (GitHub):** dois pedidos na mesma pasta agora esperam a vez, e um stash antigo não é mais aplicado. Antes dava para perder alterações sem commit.
- **Puxar automático:** não troca mais de branch e respeita o agente aberto numa pasta acima.
- **Atualização automática:** continuava desligada depois da primeira verificação. Agora funciona e não reinstala uma versão que não subiu.

### Segurança

- **Cloud:** o `git` usado pela cidade dos projetos e pelo `@` da caixa de mensagem agora roda como o usuário dos agentes, não como o servidor.
- **Prévia:** um endereço inválido responde com erro em vez de derrubar o servidor.

### Novo

- **Puxar automático (GitHub):** escolha o intervalo (15 minutos a 1 dia). Pasta com agente trabalhando fica para a volta seguinte.

### Melhorado

- **Barra lateral nova:** páginas em grupos, ícones destacados, botão **Novo agente** no alto e perfil em cartão.
- **Menu no celular:** abas maiores (Início, Agentes, Conversas e Mapa) e um botão **Menu** com as outras páginas, o perfil e as configurações.
- **Puxar (GitHub):** traz a última versão da branch principal mesmo com commits ou alterações só aqui. Se houver conflito, nada muda, e dá para escolher a versão do GitHub (o que havia fica guardado).
- **Conversa no celular.** O "voltar" do aparelho vai da conversa para a lista, o teclado não cobre mais a conversa, os botões de permissão ficam à vista e um botão leva às mensagens novas.
- **Parar** o agente pela conversa e **ver o diff** de cada edição ao tocar nela.
- **Contas:** agora dá para renomear cada conta, e conectar ou remover uma conta tem animação.
- **Puxar (GitHub):** mostra o motivo de cada repositório que não atualizou, com um atalho para abrir um agente nele.
- **Uso da conta:** aparece assim que a conta do Claude conecta, sem precisar abrir um agente.

### Adicionado

- **Apps de iPhone sem Mac (DevLand Cloud).** Peça no chat ("gera o app") e o Claude compila projetos Swift Package e entrega o `.ipa` em Entregas. O arquivo sai sem assinatura (você assina no próprio iPhone); não há prévia da tela e projetos `.xcodeproj` ainda não compilam. Na primeira vez é preciso o Xcode (`.xip`) em `/workspace`.

### Segurança
- **Arquivos dos agentes sem poderes de root.** Anexos, configurações e históricos são gravados e lidos como o usuário dos agentes: um link simbólico não dá mais acesso aos arquivos do servidor.
- **Chaves do servidor** (e-mail, Velix, instalação) não vão mais para o ambiente dos agentes e terminais.
- **Porta interna do Cloud** só atende o que os agentes precisam; o resto exige a tela com login.
- **Notificações por usuário:** quem foi removido para de receber, e só quem tem a permissão recebe os botões Permitir/Negar. Cada aparelho se registra de novo ao abrir o DevLand.

### Corrigido
- Agentes que estavam trabalhando voltam depois de reimplantar.
- Agentes e "Rodar projeto" não rodam mais em modo produção (causava `vite: not found`).
- A troca automática não escolhe conta desativada ou sem login.
- **Puxar** e **Abrir PR** esperam mais antes de desistir.
- Repositórios de organizações aparecem para clonar.
- Conta conectada com o DevLand já no ar recebe a permissão de push.
- Remover conta encerra também os terminais do Codex.
- A prévia em domínio próprio não derruba mais o servidor.

### Novo
- **GitHub:** botão **Puxar todos**, aviso de quantos commits há para baixar em cada projeto e o GitHub na barra de baixo do celular.

### Corrigido
- **Remover conta com agentes abertos.** Antes só dava erro; agora a confirmação avisa, encerra os agentes da conta e remove.

### Mudado
- **Botões com ícone** para desativar, reativar e remover contas, e para editar e remover pessoas.

### Novo
- **Navegador do DevLand na nuvem.** A Prévia no Cloud passa a ser um navegador de verdade (Chromium na imagem): quem tem a permissão de terminal vê, clica e digita no site do projeto, e os agentes usam as mesmas abas.

### Mudado
- **Ações na conversa.** Cada ação aparece com ícone e nome simples (Comando, Leu, Editou…), agrupadas num cartão que abre com um toque.
- **Visual do painel.** Cores em camadas, botão principal verde, cartões e abas mais legíveis; a Visão geral mostra primeiro quem precisa de você e os agentes, e esconde gráficos vazios; no celular, conversas com título, avisos acima das abas e menus inteiros.

### Corrigido
- **Celular.** "Responder" no aviso abre a conversa; fechar a conversa volta para a página anterior; Enter quebra a linha (o botão envia).

### Novo
- **Desativar e remover contas (Cloud).** Na página Contas, o admin pode desativar uma conta (ela não recebe agentes novos), reativar ou remover (o DevLand sai do login; as conversas guardadas ficam).

### Segurança
- **Recuperação de senha e conta (Cloud).** O link de "esqueci a senha" deixa de usar o cabeçalho do pedido (usa o endereço visto no acesso do admin, ou `DEVLAND_PUBLIC_URL`); redefinir a senha não pula mais a verificação em 2 etapas; trocar o e-mail ou mexer nas 2 etapas pede a senha atual; quem é removido ou perde permissão tem as ligações abertas cortadas, e os convites que criou caem; o limite de tentativas não é mais zerado por um login de outra conta nem trava quem não errou, e o "esqueci a senha" tem limite de e-mails.

### Corrigido
- **Aviso de versão nova no painel.** O selo ficava só na barra do escritório, escondida no painel; agora o topo mostra o botão **Atualizar**.

### Corrigido
- **Terminais à parte: agentes em dobro e travamentos.** No Cloud, reiniciar só o servidor podia abrir a mesma conversa duas vezes; saída e fim de um terminal podiam se perder ao religar; e um processo dos terminais caído ou mudo deixava pedidos (ou a subida do DevLand) pendurados.

### Adicionado
- **Celular: instalar o app e login melhor.** Depois de entrar, o navegador do celular mostra como instalar o DevLand na tela inicial; a tela de login ficou centralizada, com campos e botões maiores.
- **Convidar pessoas sem e-mail configurado.** Numa instalação sem SMTP, o convite agora mostra o link para o admin copiar e mandar por onde quiser; antes não dava para adicionar ninguém.
- **Os agentes continuam trabalhando quando o DevLand reinicia.** Os terminais abertos pelo DevLand passaram para um processo à parte: atualizar, reiniciar ou uma queda do servidor não os encerra mais, e eles voltam com a mesma tela. Para encerrá-los de propósito, `npm run agents:stop`; `DEVLAND_PTY_HOST=0` volta ao jeito antigo. No serviço do Linux, rode `npm run service:install` de novo. No Cloud, é preciso implantar a imagem nova uma vez; reimplantar o container continua encerrando os processos (as conversas são retomadas). No Windows nada muda.
- **Troca automática de conta no limite.** Com o terminal interativo ligado (`DEVLAND_PTY=1`), um agente principal do Claude Code parado (ocioso ou esperando você) num terminal aberto pelo DevLand, numa conta que estourou o limite de 5 horas ou da semana, passa sozinho para a conta do Claude com mais folga, com o mesmo histórico (o caminho do botão "Continuar na <conta>"), e recebe o pedido para continuar de onde parou. A pasta em que a conta de origem confiava passa a ser confiável na de destino (senão a sessão parava na pergunta). Sessões de outro terminal ou do app do Claude não são encerradas: o escritório avisa e fica o botão. `DEVLAND_AUTO_SWITCH=0` desliga.
- **Retomar conversa pelo histórico.** Uma sessão encerrada aberta pelo histórico ganha o botão **Retomar conversa** (`claude --resume`, na conta e na pasta dela), com o terminal interativo ligado.
- **Navegador do DevLand.** A prévia ao vivo virou um navegador de verdade, como o do app do Claude: abas, voltar/avançar/recarregar, barra de endereço (`localhost:3000`, `app.localhost:3121`, sites externos), modo celular, o servidor do projeto com **Rodar/Reiniciar/Parar** e a tela ao vivo de um Chrome sem janela no computador (Chrome, Chromium, Brave, Edge ou o Chromium do Playwright). Você clica, rola e digita direto nele. Os agentes usam o mesmo navegador pela API `/api/browser` (abrir, print, snapshot com os elementos clicáveis, clicar por texto/seletor/coordenada, digitar, teclas, console, JavaScript) com a nova skill `devland-browser`; a prévia pedida pela skill `devland-preview` também abre numa aba dele. Só no próprio computador. `DEVLAND_BROWSER=0` desliga; `DEVLAND_BROWSER_BIN` escolhe o navegador.
- **Continuar noutra conta sem conversa em dobro.** Numa sessão do app do Claude, "Continuar na <conta>" não encerra mais o app (ele reabria a sessão na conta antiga e a conversa ficava em dobro): a conversa segue na conta nova num terminal do DevLand. Clicar de novo não abre outra cópia, e "Assumir daqui" recusa sessões do app.
- **Caixa de mensagem destrava depois de trocar de conta.** O aviso "You've hit your limit" que ficou na conversa da conta antiga não fecha mais a caixa de mensagem quando a conversa já continua em outra conta (só vale o aviso escrito depois que o processo atual começou).
- **Seu computador na nuvem.** O DevLand do computador pode mandar os agentes dele para o DevLand da nuvem: lá eles aparecem num grupo por conta ("Mac · Conta D"), com os prompts, o que estão fazendo e quando precisam de você. A chave fica em Contas → "Seu computador" (só o admin vê; dá para trocar); no computador, `npm run link:setup` liga tudo.
- **Navegador: servidor do projeto, cursor do agente e largura.** A linha de projeto/Rodar saiu: o servidor de desenvolvimento vira uma etiqueta na barra (nome, reiniciar, parar) quando a aba mostra o site dele, um cartão "Parado · Reiniciar" aparece no meio da tela quando ele para, e a aba nova lista os projetos como botões. Quando um agente usa o navegador, o cursor dele anda até onde clica (com a onda do clique e o que está digitando) e a etiqueta "Agente usando o navegador" aparece; a barra no topo mostra a página carregando. A borda esquerda do painel arrasta para mudar a largura (duplo clique volta ao padrão).
- **Copiar e colar no terminal.** No terminal interativo, ⌘C copia a seleção e ⌘V cola (Ctrl+Shift+C/V fora do Mac), e ⌥ + arrastar seleciona texto mesmo com o modo mouse do Claude Code ligado (Shift + arrastar fora do Mac).
- **Agentes voltam depois de reiniciar (local).** Fora do Cloud, as conversas dos terminais abertos pelo DevLand são guardadas em `<dados>/pty-sessions.json` e retomadas quando ele sobe de novo se o processo tiver morrido (ex.: o computador reiniciou). `DEVLAND_RESUME_ON_START=0` desliga.

- **Novidades do Habblaud até a 1.0.7** trazidas para o DevLand: Grok Build no escritório, cidade dos projetos, salas comuns
  compactas, estado da sala na placa, comandos de barra e arquivos com `@` na caixa de mensagem e várias correções
  (detalhes nas seções 1.0.5 a 1.0.7 abaixo).

### Corrigido
- **Ditado mais rápido.** O Whisper local passa a decodificar de forma gulosa (`-bs 1 -bo 1 -nf`) e com todos os núcleos (até 8), e a API `/v1/audio/transcriptions` aceita `language` (ex.: `pt`) para pular a detecção automática de idioma (que custava uma passada a mais). `DEVLAND_WHISPER_FAST=0` volta ao padrão do whisper.cpp; `DEVLAND_WHISPER_THREADS` escolhe os núcleos.
- **API de IA: cliente que desiste não derruba mais o DevLand.** Ao cancelar o pedido ao Ollama (timeout ou "Parar" do outro sistema) o stream emitia um erro sem tratamento e o processo caía, reiniciando o container e retomando todos os agentes. Agora o encaminhamento usa `pipeline` e trata o erro dos dois lados.
- **API de IA: o motivo do erro chega a quem chamou.** Quando o Ollama não responde (parado, sem memória), a API devolve 424 com a explicação; antes era 502 e o proxy do Velix trocava o corpo por uma página dele, escondendo o motivo.
- **API de IA: pedido abandonado não trava mais a fila.** Quando quem chamou desiste (timeout, "Parar"), o DevLand cancela o pedido no Ollama; antes ele seguia gerando no vazio e os pedidos seguintes esperavam na fila.

- **IA local como API (compatível com a da OpenAI), configurada pela tela.** Em **IA local** há um gráfico de uso dos últimos 14 dias (tokens por dia, pedidos, erros e modelos mais usados) e uma engrenagem **API e tokens**: o modal mostra o endereço, lista os tokens (vários, cada um com nome, **modelos permitidos**, último uso e consumo) e os últimos pedidos; dá para criar, editar e revogar. Outros sistemas (ex.: o Pergunte ao Orion) chamam `/v1/models` e `/v1/chat/completions` (streaming e ferramentas) com `Authorization: Bearer <token>`; modelo fora da permissão recebe 403. `DEVLAND_AI_TOKEN` continua valendo como um token só de leitura. Também transcreve voz em texto: `POST /v1/audio/transcriptions` (JSON `{type, data}` em base64) usa o Whisper do ditado.
- **Login de MCP no Cloud.** O link `http://localhost:PORTA/callback?...` que a página de login do MCP devolve (e que o navegador não abre, porque o endereço é do container) agora pode ser colado na caixa de mensagem: o DevLand o entrega ao Claude Code por dentro do container, em vez de mandá-lo como prompt.
- **Limite de uso lido da própria conversa.** Quando a conversa termina em "You've hit your … limit · resets 3:10pm (…)", a caixa de mensagem fecha e o botão "Continuar na <conta>" aparece mesmo que o uso mostrado na barra esteja desatualizado; a caixa volta sozinha na hora indicada.
- **Limite de uso: "Continuar na Conta B".** Com a caixa fechada pelo limite, se houver outra conta do Claude com limite livre aparece o botão **Continuar na <conta>**: o histórico da conversa é copiado para a outra conta e a mesma sessão é retomada lá (`claude --resume`), com o contexto intacto. O agente antigo é encerrado.
- **Cloud: horário de Brasília.** O container passa a usar `America/Sao_Paulo` (`TZ`, com `tzdata`), então o "volta às …" do terminal do Claude Code deixa de sair em UTC. Dá para trocar com `TZ` no compose.
- **Limite de uso: a caixa de mensagem fecha.** Com a conta do agente em 100% (5 h ou semana) a caixa mostra "Limite de uso da conta atingido: volta às HH:MM (Brasília)" e reabre sozinha quando o limite reinicia.
- **Cloud: agentes sumiam a cada reinício.** Só as 6 primeiras conversas da lista guardada voltavam, e o resto era apagado da lista na primeira foto depois de subir. Agora voltam todas as que estavam abertas, sem limite.
- **Cloud: plugins do DevLand em contas antigas.** Contas criadas antes do rename tinham o marketplace registrado como "habblaud", e a instalação dos plugins `devland*` falhava com "not found in marketplace". O servidor agora remove o marketplace antigo antes de registrar o novo.

### Adicionado

- **Novo agente: Codex.** No assistente "Novo agente", ao lado de "Conta do Claude" e "IA local", aparece o cartão **Codex** (quando há uma conta do Codex conectada e o terminal está ligado). Ao começar, o DevLand abre o Codex num terminal na pasta do projeto, com a sua conta do ChatGPT e o seu pedido já passado a ele; o agente aparece no escritório pelas sessões do Codex. Ainda não há modelo, anexos nem agendamento para o Codex.
- **Nome DevLand também por dentro.** Variáveis `HABBLAUD_*` viram `DEVLAND_*` (as antigas continuam valendo se a nova não estiver definida; as do Habblaud World não mudam), a pasta `~/.habblaud` vira `~/.devland` sozinha na primeira vez que o servidor sobe, e os plugins passam a ser `devland`, `devland-mensagens`, `devland-permissoes` e `devland-codex` (rode `npm run mod:install` de novo e remova os `habblaud-*` antigos). O Habblaud World, a imagem `ghcr.io/jhonata-php/habblaud` e os volumes do Docker mantêm o nome antigo para não quebrar quem já usa.
- **"Atualizar agora": o motivo da falha aparece.** Quando a versão nova muda as dependências e falta a conexão com o Velix, o servidor respondia 502 e o proxy trocava o motivo por uma página sua (a tela mostrava "sem resposta do servidor"). Agora responde 422 e o motivo chega à tela; o projeto sugerido no formulário do Velix passa a ser "devland".
- **"Atualizar agora" sem falso erro.** No Cloud, o Velix reinicia o app no meio do pedido e a página mostrava "Não deu para atualizar: sem resposta do servidor". Agora a queda da conexão conta como reinício em andamento (o botão volta sozinho se nada mudar em 3 minutos).
- **Painel: avisos e pedidos de permissão no canto, inteiros.** O canto dos avisos ("Responder", pedidos de permissão) fica sempre preso à direita e embaixo, em qualquer largura de tela (a regra anterior só valia acima de 900 px e, abaixo disso, o aviso saía cortado pela esquerda).
- **Mensagens que começam com "/" voltam a ser entregues.** O Claude Code 2.1.322 passou a recusar `/comando` digitado como texto ("Não foi entregue: prompt.submit…"); o plugin `habblaud-mensagens` agora manda esses comandos (`/model …`, `/clear`) por `$.command.run`.
- **Mensagens na fila aparecem na conversa.** Mandou uma ou mais mensagens enquanto o agente trabalha? Cada uma aparece no fim da conversa como um card tracejado "Na fila (1 de 2) · entra quando o agente terminar", na ordem em que vão entrar, e some quando o agente a lê e ela vira mensagem de verdade.
- **Conectores: Entrar guiado, sem terminal.** Ao clicar em **Entrar**, o DevLand conduz o menu do Claude Code por trás (sem abrir o terminal), abre o link de autorização numa aba e, ao você voltar para o DevLand com o endereço de retorno copiado, envia-o sozinho. Os avisos no canto da tela do Painel não ficam mais cortados.
- **Uso das contas no topo.** Ao lado do **Buscar**, cada conta mostra o logo e duas barrinhas com o uso das 5 horas e da semana (verde, amarelo perto do limite, vermelho no fim); passar o mouse mostra os números e clicar abre a página Contas. Some em telas estreitas.
- **Prévia ao vivo abre sozinha.** Ao abrir a Prévia, o DevLand sobe (ou reaproveita) o servidor do projeto e mostra o site na hora, sem digitar a porta nem clicar em "Rodar o projeto"; trocar o projeto na lista também roda o novo.
- **Novo agente abre a conversa dele.** Ao começar um agente pelo botão **+ Novo agente**, assim que ele aparece a conversa nova abre sozinha (na página Conversas), em vez de você ter que procurá-lo.
- **Mapa redesenhado: Estúdio tech à noite.** O andar ficou escuro e limpo (piso grafite polido nas salas e na faixa central, recepção em pedra escura, copa e banheiros em azulejo escuro, lounge em madeira escura), com o neon de cada projeto só no filete das paredes. Em volta não há mais grama, árvores, rua nem cenário: o piso quadriculado escuro continua por toda a tela, sem faixas pretas nem vinheta nas bordas. O visual neon por filtro de cor foi retirado. A calçada, o totem e o capacho da entrada, do lado de fora à esquerda, saíram.
- **Bonecos mais vivos e um supervisor.** O copo de café na mão solta vapor; os ociosos às vezes fazem uma pausa para o cigarro junto ao vidro nas pontas do corredor (brasa piscando, tragadas e fumacinha subindo). E o escritório ganhou um **Supervisor**, com mesa própria atrás do balcão da recepção. Quem fica parado muito tempo (cochilando na mesa) leva uma bronca bem-humorada e responde sem graça; quando um PR é mesclado, ele vai dar os parabéns a quem mergeou; e quando uma sessão termina (você para um projeto ou remove um agente), ele vai até o agente e demite: o agente responde, fica cabisbaixo e sai com a caixa das coisas dele até o elevador. O supervisor é só desenho no navegador: não é agente, não aparece nas listas, não dá para clicar nele e não vai para o servidor. E um **robô aspirador** passeia devagar pelo chão livre (corredor, copa, salas), com o led piscando: para quando alguém passa na frente e descansa um pouco a cada destino.
- **Recarregar a página mantém onde você estava.** O Painel lembra a página aberta (Mapa, Conversas, Agentes...) e volta para ela ao recarregar, em vez de cair sempre na Visão geral. E a visão geral do mapa enquadra o prédio mais justo, ocupando a área livre em vez de sobrar piso em volta.
- **Tela de carregamento animada.** Enquanto o DevLand conecta, um bonequinho em pixel art anda até o meio da tela, toma um café, se espreguiça e chama a turma, com um balão para cada cena ("Passando um café…", "Ligando os monitores…").
- **O mapa agora é uma página do Painel ("Mapa" no menu lateral).** Acabou o modo Escritório com os menus no topo: o DevLand tem um só visual, o do Painel, e o escritório em pixel art aparece atrás do menu lateral quando você abre **Mapa** (clicar numa sala ou num agente abre os detalhes à direita, como antes). A opção "Tela" das Configurações saiu. A prévia, aberta ao lado da conversa ou do mapa, ganhou o mesmo visual neutro do resto (sem o verde de terminal) e o mapa se reenquadra para não ficar embaixo dela.
- **Conversa de outro projeto: "Abrir agente em …".** Quando o agente diz que o trabalho é de outro projeto (cita a pasta dele) e a sessão dele só enxerga o próprio, a conversa mostra um aviso com o botão **Abrir agente em <projeto>**: abre um agente novo já dentro da pasta certa, com o contexto e a última resposta digitados.
- **Merge com conflito: "Pedir ao agente para resolver".** Quando o GitHub não deixa mesclar o PR, o painel do **Enviar** mostra o motivo real e um botão que manda ao agente, na conversa, o erro com o pedido para trazer a `main` para a branch, resolver os conflitos e dar push (sem mesclar na `main`).
- **Mesclar o PR pela conversa, e o Enviar redesenhado:** o painel do botão **Enviar** ficou mais largo e organizado (branch, alterações com etiquetas novo/alterado/removido, mensagem do commit, e os PRs abertos em cartões com o estado do CI). Cada PR ganhou um botão **Mesclar** (merge commit, com confirmação). Serve quando o agente se recusa a fazer merge ou push na `main`: a decisão é sua, no clique, e o DevLand executa `gh pr merge` com a sua conta do GitHub.
- **Conversa mais ampla e com ferramentas à mão (modo Painel):** a conversa ocupa a largura toda (antes ficava numa coluna estreita no meio), o cabeçalho deixou de ser azulado e a sua mensagem ficou em cinza. No cabeçalho, três botões: **Modelo** (mostra o atual e troca para Fable, Opus, Sonnet ou Haiku; no terminal do DevLand troca na hora com `/model`, e em outro terminal assume a sessão e continua a mesma conversa no modelo novo), **Prévia** (abre o site do projeto ao vivo) e **Enviar** (mostra a branch e as alterações, salva num commit com a sua mensagem e faz o `git push`, ou abre o PR; avisa antes de enviar direto para a `main`).
- **Cloud: gravar áudio funciona em qualquer navegador.** A imagem do Cloud agora traz o Whisper (whisper.cpp com o modelo multilíngue base) e o ffmpeg: o microfone da caixa de mensagem grava, transcreve no próprio servidor e põe o texto no cursor, sem mandar a voz para nenhum serviço. Antes o microfone só aparecia em navegadores com reconhecimento de voz próprio (Chrome, Safari). A imagem fica cerca de 300 MB maior.

### Alterado

- **Conversa: anexos e "Trabalhando…" como no Claude Code.** Imagens e arquivos colados aparecem como chips com o nome do arquivo (antes mostrava o texto "Anexo enviado pelo DevLand… - /caminho"), e o aviso "Trabalhando…" virou uma estrela girando com o texto brilhando, sem o selo.
- **IA local mais bonita.** Medidores com barras em degradê, cartão "Agentes com IA local" destacado e cartões de modelos maiores, com o modelo usado pelos agentes em destaque e botões que não quebram de linha.
- **Conectar o GitHub pede também a permissão de pacotes.** O login do GitHub (Cloud › Conectar) agora inclui `write:packages`, para o DevLand poder publicar imagens e pacotes sem pedir outro token. Quem já conectou precisa reconectar uma vez.

### Corrigido

- **Cloud: a conta do Codex conectada pela web aparece em Contas.** A pasta do Codex só era criada no primeiro login, depois de o servidor já ter iniciado; como a fonte do Codex só nascia se a pasta existisse na partida, a conta nunca aparecia (até reiniciar). Agora o servidor cria a pasta (do usuário dos agentes) ao iniciar.
- **Prévia em branco com apps de verdade (Next, React Router, login):** pelo caminho `/preview/` do DevLand, os caminhos montados em tempo de execução (`/_next/...`, `fetch('/api/...')`) escapavam do prefixo e o app não tinha cookie nem `localStorage`, então a página ficava em branco. Agora a prévia pode usar um domínio próprio (`DEVLAND_PREVIEW_URL`, ex.: `https://preview.devland.suaempresa.com` apontando para a porta 4749 do container): o site abre na raiz dele, sem reescrever nada, com cookies, `localStorage` e recarregar ao vivo (WebSocket), e sem o bloqueio de `X-Frame-Options`/`frame-ancestors`. Só entra quem abriu pelo DevLand (link assinado que grava um cookie daquele domínio, válido por 1 hora). Sem a variável, segue o caminho antigo.
- **Conectar conta: o campo do código aceita digitar e colar.** A janela de conexão se redesenhava a cada consulta (1,5 s) enquanto esperava o login, o que recriava o campo e apagava o que se digitava ou colava, no celular e no computador. Agora ela só redesenha quando algo muda, e Enter confirma o código.
- **Prévia ao vivo não pede mais para rodar nada na mão.** Se a pasta do projeto já tinha `node_modules` mas sem os programas (erro "tsx: not found", código 127), a Prévia parava com essa mensagem. Agora ela confere a pasta `.bin`, instala as dependências e, se o servidor ainda sair com "comando não encontrado", instala e tenta de novo uma vez.

- **Celular: sem zoom e topo nítido.** A página não dá mais zoom por pinça nem por toque duplo (fica como um app) e a barra do topo, que deixava o escritório aparecer borrado por trás, agora é opaca.
- **"Trabalhando…" na conversa alinhado e animado.** O aviso de que o agente está trabalhando agora fica alinhado com as mensagens e a caixa de texto, num selo com pontinhos verdes que pulam e um brilho passando pelo texto, em vez de solto no canto.
- **Novo agente: botões no lugar e o modal fecha.** No último passo, **Voltar** e **Começar** ficam juntos numa barra no rodapé do modal (Voltar à esquerda, Começar à direita), como nos passos anteriores. Quando o agente começa, o modal fecha sozinho e o aviso aparece no canto; se der erro, ele continua aberto com a mensagem.
- **Barras de rolagem discretas.** As barras de rolagem do app e dos modais ficaram finas e escuras, no tom do Painel (inclusive no Safari e no Firefox).
- **Menu lateral e celular:** o Mapa aparece nas abas de baixo do celular (as cinco abas cabem numa linha só) e o Plugins não aparece mais duas vezes no menu lateral.
- **Conectores: entrar com o link direto, sem terminal confuso.** Ao clicar em **Entrar** num conector, o cartão mostra o botão **Abrir link de autorização** assim que o Claude Code imprime o link, e um campo para colar o endereço da página de retorno (a que abre com erro em `localhost`: é esperado, porque o login volta para a porta do container, não para o seu computador). Ao colar e clicar em **Concluir**, o DevLand entrega o endereço ao Claude Code e confere a conexão sozinho.
- **Prévia ao lado da conversa, que o agente abre sozinho, e sem a tela falsa do Velix:** ao pedir "abre o preview", o DevLand instala as dependências do projeto se faltarem, sobe o servidor e abre a prévia ao lado (antes pedia para você rodar `npm install`). no modo Painel a prévia agora abre ao lado da conversa (a conversa encolhe) em vez de cobrir a tela. E quando o servidor do projeto não está rodando, a prévia mostra "nada respondeu na porta…" em vez da página "Recuperando os serviços" do Velix (que aparecia porque a resposta era um 502).
- **Conversa mais legível quando o agente trabalha:** as chamadas de ferramenta seguidas viram uma única linha ("⚙ 7 ações · …") que abre para a lista, as mensagens novas entram suavemente e aparece "Trabalhando…" enquanto o agente roda.
- **Buscar (⌘K) dentro de uma conversa:** a janela de busca ficava escondida atrás da conversa, e só o fundo escurecido aparecia na barra de cima (parecia que nada abria). Agora a busca abre por cima de tudo.
- **Aviso de limite do plano só uma vez, e outro quando renova.** Antes a notificação de uso (sessão de 5 horas e semana) chegava toda hora: o aviso era lembrado só na memória, então cada reinício ou atualização do servidor avisava tudo de novo, e o horário de renovação que muda um pouco entre leituras fazia o mesmo limite parecer "novo". Agora cada conta e janela avisa **uma vez** ao chegar a 95%, guarda isso em disco (`usage-alerts.json`) e só considera renovado depois de ficar abaixo de 60% por 3 minutos seguidos; aí manda **uma** notificação de "renovou, já dá para trabalhar de novo" (que substitui a anterior no aparelho, em vez de empilhar). Leituras antigas não mexem no estado, e a primeira leitura de uma conta já acima do limite não dispara aviso.
- **IA local mais bonita e sem botões saindo do cartão:** nos modelos baixados, os botões quebram a linha e o Remover vai para a direita; tamanho, "carregado" e velocidade viram etiquetas. Em "Baixar mais modelos", o tamanho e a memória necessária aparecem inteiros em etiquetas (antes eram cortados com "…") e o botão Baixar fica sempre no pé do cartão.

### Adicionado

- **Escolher o modelo do Claude no Novo agente:** no passo do pedido há uma linha **Modelo** com Padrão da conta, Fable, Opus, Sonnet e Haiku (o apelido sempre aponta para o mais novo da família). Vale para o agente que começa na hora e para os agendados, e some quando o agente é da IA local, que usa o modelo dela. O terminal interativo também aceita o modelo (`model` em `POST /api/pty`).
- **Conectores mais fáceis de usar:** cada cartão mostra o nome, o tipo (HTTP, SSE ou comando) e o endereço sem o "(HTTP)" solto, e os que precisam de você vêm primeiro. **Entrar** abre o Claude Code num terminal já no menu de conectores (`/mcp`) para entrar na conta do serviço, e a página confere sozinha até conectar. **Testar** confere a conexão na hora, e **Renomear** muda o nome só na tela (os agentes continuam usando o nome técnico, e o login do conector não se perde). Um resumo no topo diz quantos estão conectados e quantos precisam entrar.
- **Plugins no painel:** página com Instalados e Descobrir, busca, instalar e remover em todas as contas, e os marketplaces (acrescente pelo dono/repositório do GitHub para achar plugins que não aparecem, como os de terceiros).
- **Conectores por conversa:** a página mostra só os seus conectores; "+ Adicionar conector" abre uma conversa onde você cola o comando `claude mcp add`, o JSON de mcpServers, o endereço ou o nome (ou toca num sugerido). Ele adiciona na hora e diz se conectou, se falta entrar no serviço ou se falhou.
- **Testar modelo com os dados:** a janela de teste mostra tamanho, memória, velocidade, se os agentes usam e se está carregado, com Medir velocidade e Usar nos agentes ali mesmo.
- **Testar cada modelo:** na IA local, o botão Testar de cada modelo abre a conversa com ele numa janela (no lugar do bloco grande de assistente na página).
- **Novo agente em passos:** 1) quem vai trabalhar (conta do Claude, com a escolha da conta, ou a IA local do servidor); 2) o projeto; 3) a função e o pedido. Voltar e Próximo passo entre eles.
- **Proteção de memória da IA local:** um modelo carregado por vez, um pedido por vez, cache de contexto menor e prioridade baixa para o motor; antes de carregar, o DevLand confere se o modelo cabe deixando uma reserva para o painel, e se a memória acabar ele tira o modelo da memória na hora. A IA local não derruba mais o painel.
- **Tema claro:** em Configurações › Aparência › Cores, escolha Escuro, Claro ou Automático (segue o sistema). Vale para o painel, as conversas, as janelas e o contorno do escritório; o mapa continua igual.
- **IA local como conta de agentes:** no Novo agente aparece a conta "IA local · modelo". O agente é o Claude Code de verdade (escritório, conversas, permissões), falando com o Ollama do servidor; na página IA local você escolhe o modelo ("Usar nos agentes"). O Ollama sobe com 32 mil tokens de contexto.
- **Modelos melhores na IA local:** Qwen3 Coder 30B, GPT-OSS 20B, Devstral 24B, Qwen3 14B/8B/4B e Qwen2.5 Coder, com a marca "para agentes" nos que usam ferramentas e a recomendação pelo que cabe na memória.
- **Conectar conta passo a passo:** escolha o tipo (Claude Code, Codex ou GitHub), entre pelo link (colando o código, no Claude, ou confirmando o código no site) e pronto. Substitui a janela antiga de Contas em todos os botões.
- **Conectores (MCP):** página nova no painel para adicionar e remover servidores MCP em todas as contas do Claude: sugeridos (Context7, Playwright, Sentry, Notion, Linear, Figma) com um toque, ou qualquer outro por endereço ou comando, com o estado de cada um.
- **Revisão automática:** no Novo agente, escolha o projeto e a função Revisão sem escrever nada; o agente instala, roda build e testes, sobe o projeto, testa o fluxo principal e manda um relatório das falhas antes de corrigir.
- **Busca (⌘K / Ctrl+K):** acha agente, projeto, página ou ação e vai direto; também pelo botão Buscar no topo.
- **Alterações e PRs dos projetos:** na página GitHub, cada projeto mostra os arquivos alterados, o diff colorido, os PRs abertos com o estado do CI e o botão para enviar a branch e abrir o PR (nunca a partir da branch principal).
- **Tokens por projeto:** gráfico de onde o plano foi gasto nos últimos 14 dias.
- **Medir velocidade dos modelos locais:** a IA local testa cada modelo baixado e marca o mais rápido em tokens por segundo.
- **Puxar para atualizar** no celular, no topo do painel.
- **Escritório no visual novo:** o modo com o mapa usa as mesmas cores neutras, conversas, janelas, botões e avisos do painel (sai o verde neon de terminal).
- **Aprovar na Visão geral:** em "Precisam de você", o pedido de permissão aparece com Aprovar e Negar ali mesmo, sem abrir a conversa.
- **Aviso de limite:** a Visão geral avisa quando uma conta passa de 80% da semana ou de 90% das 5 horas, com a hora em que renova.
- **Entregas no painel:** botão no topo com o que os agentes terminaram; nos projetos do GitHub, "Abrir agente" começa uma sessão do Claude Code na pasta.
- **GitHub no painel:** página com a conta do GitHub conectada (foto e login), os projetos git (branch, arquivos alterados, commits a enviar, últimos 14 dias de commits e o link do repositório), puxar do GitHub (só avança, nunca faz merge) e, no Cloud, clonar os seus repositórios.
- **Gráficos na Visão geral:** tokens usados por dia e commits por dia nos últimos 14 dias, com o valor de cada dia ao passar o mouse. O uso das contas mostra também o limite semanal.
- **Assistente local:** na IA local, com um modelo baixado, dá para conversar com ele como se fosse um agente (histórico, velocidade em tokens por segundo, nova conversa). Também dá para **desinstalar** o Ollama e **cancelar** um download; a instalação mostra os MB baixados.
- **IA local (modo Painel):** instala o Ollama no servidor com um clique (na pasta de dados, sem root, sobrevive às atualizações), lista modelos leves que rodam só com CPU e recomenda o que cabe na memória, baixa e remove modelos, mostra memória, CPU, disco e o que está carregado, e tem um teste rápido com a velocidade em tokens por segundo. Só para admin ou pelo próprio computador.
- **Conversas dentro do painel:** a página Conversas mostra a lista e a conversa no lugar do conteúdo; tocar num agente ou no aviso de entrega abre ali, sem ir ao escritório.
- **Painel reorganizado:** barra no topo com Conversas, Escritório (um botão só) e Novo agente; menu lateral recolhível (lembra a escolha) e o perfil com Sair no pé do menu.
- **Lembrar de mim no login:** desmarcado, a sessão acaba ao fechar o navegador. O "Esqueci a senha" fica ao lado do campo da senha.
- **Modo Painel:** o DevLand sem o mapa, com cara de plataforma. Tem visão geral (quem está trabalhando, quem precisa de você, tokens e linhas), agentes agrupados por projeto, contas com logo e barras de uso do plano, e pessoas (convidar por e-mail, papel, remover). Tocar num agente abre a conversa ao lado. A troca fica no botão Painel da barra do topo, em Configurações › Aparência › Tela e no cartão Escritório do painel; a escolha fica salva. No celular as seções viram abas embaixo.
- **Telas de entrada novas:** login, esqueci a senha, senha nova, convite e criar o admin no visual do painel, com uma prévia do DevLand ao lado no computador. O link "Esqueci a senha" aparece sempre no Cloud; sem e-mail configurado, a página explica que quem administra redefine a senha.

### Corrigido

- **Avisos a cada atualização:** no Cloud, os avisos "chegou" e "Nova sala" ficam em silêncio nos 3 primeiros minutos depois de subir (as conversas retomadas não enchem mais a tela).
- **Campo de mensagem do assistente:** uma borda só, sem o contorno verde por dentro.
- **Página IA local mais simples:** ativar com um botão, o modelo dos agentes num seletor, seus modelos em cartões com botões, e para baixar primeiro os que cabem no servidor (os maiores ficam em "Ver também"). Sem termos técnicos (motor, endereço, porta).
- **Telas mais largas** no painel (sem ficar espremido no meio) e janela de **Novo agente** redesenhada: projetos em grade, conta e função em botões, pedido maior.
- **Conversa no painel:** texto do agente solto e legível, a sua mensagem em balão, ferramentas numa linha discreta e um campo de mensagem único e arredondado (o campo azul com borda dupla saiu). Mensagens vazias não deixam mais faixas em branco.
- **Contas no painel:** aparecem só as contas conectadas de verdade (com e-mail, uso ou sessão aberta).
- **Conversa retomada na pasta errada (Cloud):** ao reiniciar, o DevLand agora usa a pasta gravada no próprio histórico da conversa. Antes, uma lista salva com pastas trocadas fazia a mesma conversa voltar no projeto errado a cada atualização.
- **Conversas com o menu recolhido:** a lista não fica mais deslocada com uma faixa vazia à esquerda; as conversas aparecem em cartões. A janela de Plugins também ganhou o visual do painel.
- **Janelas do modo Painel:** Configurações, Contas, Usuários, Novo agente e as outras janelas abrem no centro, mais largas, com o fundo escurecido e botões neutros (os botões verdes e os campos do tema hacker saíram dessas janelas no painel).
- O botão principal do painel (ex.: "+ Conectar conta") aparecia branco, sem o texto.

## [1.0.7] - 2026-12-07

### Corrigido

- **Subagentes do Codex mostram o papel personalizado** assim que o DevLand lê o registro da sessão, mesmo quando o
  hook chega antes. Contribuição de @zy19940510 (#286).

## [1.0.6] - 2026-12-05

### Adicionado

- **Grok Build no escritório.** A CLI `grok` entra como o Claude Code e o Codex: cada sessão aberta vira um personagem
  na sala do projeto, com o que está fazendo agora (pelo fim de `updates.jsonl`) e, quando o arquivo traz, os tokens e
  o custo da sessão. A pasta é achada sozinha (`~/.grok`, `GROK_HOME` ou `~/.grok*`); `DEVLAND_GROK=0` desliga e
  `DEVLAND_GROK_DIRS` aponta outras pastas. Nada é escrito na pasta do grok, e `config.toml` e arquivos de auth não são
  abertos. A janela de agentes do editor, a CLI `cursor-agent` e os cloud agents ficam de fora: o chat do editor está no
  mesmo banco das credenciais, o banco do `cursor-agent` é opaco, e os cloud agents rodam em outra máquina. No Docker a
  pasta `~/.grok` não é montada. Os agentes do Grok Build não sobem ao Habblaud World (o protocolo só conhece Claude Code
  e Codex).
- **Política de segurança:** vulnerabilidades se relatam em privado pelo GitHub; veja o `SECURITY.md`. Contribuição de
  @edu-lara (#281), cuja proposta chegou primeiro.

## [1.0.5] - 2026-12-04

### Adicionado

- **DevLand como serviço de usuário no Linux e no WSL (`npm run service:install`).** O escritório sobe com a sessão, sem
  terminal aberto. O instalador grava `~/.config/systemd/user/habblaud.service` com o `node`, a pasta e o `PATH` da
  máquina de quem instala (sem caminhos fixos), liga o serviço e não roda o build: antes, `npm run build`. Também há
  `service:uninstall` e `service:status`. Não mexe em unidade feita à mão sem `--force`. Para subir no boot sem login,
  rode `loginctl enable-linger $USER`; o instalador só avisa.
### Corrigido

- **A conversa reaberta volta com o mesmo visual.** A aparência sorteada vinha do processo, então `claude --resume`
  (ou fechar e abrir a sessão) trazia o nome de volta, mas com outra cara. Agora a aparência fica guardada com o nome
  da sessão em `names.json`, inclusive a escolhida no editor, que não se perde quando outro agente da sala salva o dele.
- **A sessão não perde mais o próprio nome por causa de um personagem que ela mesma salvou noutra sala** (ex.: num
  worktree apagado depois). No reinício, o nome dela contava como ocupado e ela voltava com outro nome e sem o visual;
  agora o personagem de uma sala nunca bloqueia a dona dele, e um nome trocado por conflito mantém a aparência.
### Adicionado

- **Salas com o título da sessão (opcional).** Com `DEVLAND_ROOM_TITLES=1`, cada sala usa o título da sessão do
  agente principal (o mesmo da lista lateral) em vez do nome da pasta, o que ajuda nas sessões sem projeto, cujas
  pastas têm nomes como `scratch-2026-10-18-ddf245`. O nome dado em Renomear continua valendo, e sem título a sala
  mantém o nome da pasta. Desligado por padrão.
### Corrigido

- **Contagem regressiva no idioma escolhido.** Em inglês, espanhol e francês, a contagem até o reinício do uso (e as
  outras contagens regressivas) saía com o "em" em português ("resets at 18:50 (em 3 h 52 min)"); em francês, as
  durações de dias usavam "d" no lugar de "j".
### Adicionado

- **Salas comuns compactas:** em **Configurações › Escritório › Salas comuns**, a opção **Compactas** troca os
  banheiros, a copa e o lounge por um lounge só, com copa (cafeteiras, bebedouro, máquina de lanches, mesinhas, sofá e
  TV), ao lado da recepção. O núcleo passa a ocupar uma coluna em vez de duas, e as salas de projeto começam mais
  perto da entrada. Sem banheiros, ping-pong e fliperama, os agentes ociosos fazem as outras atividades. A página
  recarrega ao trocar; o padrão continua sendo **Completas**.
### Adicionado

- **Estado da sala na placa e na luz:** a faixa à esquerda da placa de cada sala de projeto passa a mostrar o estado
  (no lugar da cor do tema): verde quando alguém trabalha, laranja piscando quando alguém precisa de você e cinza
  quando todos estão ociosos. Em repouso, a sala fica à meia-luz (os monitores continuam acesos); a luz apagada
  continua sendo "todo mundo foi embora".

### Corrigido

- **Servidor de dev em segundo plano não deixa mais o agente "esperando o shell".** Bash em segundo plano que não
  termina sozinho (`pnpm dev`, `vite`, `next dev`, `nodemon`, `--watch`, `docker compose up` sem `-d`...) não conta
  como espera desde o início; qualquer outro, depois de 10 minutos. O agente fica ocioso e o shell continua listado
  nos detalhes.
### Adicionado

- **Cidade dos projetos.** Um botão novo na barra do topo mostra uma rua em pixel art com um prédio por projeto
  aberto no escritório, numa rua por disco (C:, D:). Os worktrees entram no prédio do projeto, os andares crescem
  com os commits do git e cada janela acesa é uma sessão. Clicar num prédio deixa no escritório só as salas daquele
  projeto; o selo “Prédio” na barra volta a mostrar todos.
### Corrigido

- **Configurações: os botões das categorias de som (Avisos, Teclado, Elevador, Rodas) voltam a ter o texto
  centralizado.** O texto ficava encostado à esquerda.
### Corrigido

- **Ajuda: a seção “Controles” ocupa a largura toda.** Ficava só na coluna da esquerda, com a da direita vazia.
### Adicionado

- **O cartão “Pede permissão” explica em linguagem simples o que o agente quer fazer, com um selo de risco.** Quem
  aprova pelo escritório nem sempre é programador: em vez de só `Write`, o caminho e o diff, o cartão agora diz “O
  agente quer gravar o arquivo estado.json no caderno interno do Claude Code (~/.claude).”, “O agente quer copiar o
  arquivo consultas.sql para a pasta docs do projeto salesshark.” ou “O agente quer apagar a pasta dist e tudo que
  há dentro, na pasta do projeto loja.”, com **Risco baixo** (verde), **médio** (amarelo) ou **alto** (vermelho) e o
  porquê. Caminhos viram lugares (“na pasta do projeto X”, “na sua Área de Trabalho”, “nas suas chaves e senhas”);
  num comando com várias partes vale o pior risco; a `description` do agente aparece junto (“O agente descreve: …”,
  com o verbo traduzido quando vem em inglês). Tudo por regras, sem modelo de IA (`shared/explain.ts`), também nos
  pedidos do Codex e no modo demonstração. O nome técnico, o caminho e o comando/diff ficam recolhidos em
  **Detalhes técnicos** (um clique abre); nas perguntas do `AskUserQuestion` nada muda, e um servidor antigo (sem a
  explicação) mostra o cartão como antes.
- **`DEVLAND_EXPLICAR=claude` (opcional, desligado por padrão):** o servidor pede ao Claude Code deste computador
  (`claude -p --model haiku`, sem hooks, plugins nem sessão gravada; tempo limite de 8 s; cache por pedido) uma frase
  melhor para cada pedido, por cima da explicação automática. Usa o plano de quem roda o DevLand; o risco nunca
  muda.
### Alterado

- **Terminal mais compacto:** a entrada das ferramentas (comando, diff, código) e a saída sem erro ficam recolhidas;
  aparecem o título e o "… +N linhas", que abre num clique (a busca abre sozinha o trecho achado). Saída de até 2
  linhas curtas continua à vista, e a saída com erro mostra as 6 primeiras linhas. A conversa fica cerca de 60% mais
  curta.
### Alterado

- **Terminal pronto para escrever:** ao abrir o terminal de um agente, ao maximizar e ao restaurar (botão ou duplo
  clique na barra), o foco vai para a caixa de mensagem. Com a sessão encerrada ou sem caixa de mensagem, o foco
  continua na conversa, como antes.
### Corrigido

- **Entregas: o avatar e o nome do agente continuam depois que ele sai do escritório.** A entrega só achava o agente
  enquanto ele estava aberto; encerrado, o cartão caía para a inicial e o título da sessão. Agora o servidor guarda o
  último nome e aparência de cada sessão e manda na entrega (só em memória: some ao reiniciar o servidor).
### Alterado

- **Histórico: sessões de teste ficam de fora.** Sessão já encerrada que rodou numa pasta temporária (`/tmp`, ou a do
  sistema) ou que não tem nenhuma instrução sua (nem título, nem primeiro pedido) não aparece mais na lista. Vale para
  todas as ferramentas; sessão aberta no escritório aparece sempre.
### Alterado

- **Escritório:** móveis do prédio e árvores, cercas e flores do lado de fora são pintados uma vez e reaproveitados
  a cada quadro, em vez de desenhados um a um: 72,8% → 58,5% de CPU a 30 quadros por segundo (medido com GPU).
### Corrigido

- **Cache de sprites sem engasgo ao encher:** quando um cache de sprites (personagens, móveis, pisos, avatares) enche,
  ele agora descarta só a quarta parte mais antiga, em vez de zerar tudo e regenerar a tela toda de uma vez.
### Adicionado

- **O nome do personagem de um subagente vem do tipo da chamada.** Um subagente disparado como
  `code-reviewer` aparece no escritório como "Code Reviewer", em vez de um nome sorteado sem relação com
  o que ele faz. Dois do mesmo tipo ao mesmo tempo ficam "Revisor" e "Revisor 2", pela mesma regra de
  sufixo que o sorteio já usava, e o nome derivado não rouba um nome em uso. Sem tipo na chamada (e no
  `workflow-subagent`, que é interno), continua o sorteio de sempre.
### Corrigido

- **Com o DevLand fechado, uma pergunta do agente deixava de poder ser respondida pela página, para sempre.** O
  pedido do hook era recusado quando nenhuma página estava aberta, e o hook saía na hora: abrir a página depois já
  não servia de nada, porque não havia pedido nenhum. Agora, quando o acesso remoto tem `permissions` liberado (a
  resposta pode chegar depois, pelo celular), o pedido é registado e espera. O que o larga continua a ser o prazo que
  o hook pediu (`DEVLAND_PERMISSION_TIMEOUT`, 5 min por omissão) ou o hook ter morrido.
- **Uma pergunta com mais partes do que o escritório mostra dizia a coisa errada.** Sugeria instalar um plugin que já
  estava instalado; agora diz «esta pergunta só se responde no terminal», com as contas das duas.
### Corrigido

- **Entregas: o cache dos arquivos deixou de expulsar tudo depois de algumas leituras.** Duas leituras do mesmo
  arquivo ao mesmo tempo (duas abas, ou a mesma imagem em dois lugares) somavam os bytes dele duas vezes no total do
  cache, sem devolver os da entrada substituída. O total passava do teto de 80 MB sem o cache ter 80 MB e, a partir
  daí, cada leitura nova descartava os arquivos antigos: a mesma entrega era lida do disco (ou pedida ao auxiliar do
  computador) outra vez a cada clique. Agora quem remove uma entrada devolve os bytes dela, e o total é sempre a soma
  real do que está guardado.

### Alterado

- **Página abre mais leve:** o player do timelapse e a janela do Habblaud World passam a ser baixados só quando usados
  (o timelapse na primeira abertura; a janela do World quando o servidor do mundo está configurado ou ao abri-la).
  O pedaço principal do client (`app-*.js`) caiu de 718.878 bytes (236.489 com gzip) para 524.796 (173.383 com gzip); somando todo o JS carregado
  na abertura da página, de 827.223 (277.827 com gzip) para 769.582 (261.916 com gzip).

- **Dispensar um personagem.** Sessão que você abriu só para ler e não vai mais mexer deixava o personagem no
  escritório até desligar o computador. "Dispensar", nos detalhes do agente, manda ele embora pelo elevador: sai da
  barra lateral, das contagens da sala e dos avisos, e a sala em que todos foram dispensados apaga a luz e some. A
  sessão continua aberta no Claude Code — o servidor segue contando com ela, e o que sobe para o Habblaud World não
  muda. Ele volta sozinho assim que a sessão registrar qualquer coisa nova, e "Trazer de volta", no fim da lista
  lateral, traz todos de uma vez. A escolha é desta página (fica no navegador, não no servidor).

- **Login remoto: uma tentativa errada de qualquer pessoa não tranca mais o dono:** o freio de senha era um só para
  todos, então quem mandasse uma senha errada por janela mantinha o dono sem poder entrar (com o acesso remoto
  exposto, qualquer um consegue isso). Agora o freio é por origem (o endereço do cliente; IPv6 por /64), com um teto global de
  60 erros por 5 min para chute distribuído e no máximo 4 conferências de senha ao mesmo tempo. Atrás de um proxy
  reverso, `DEVLAND_REMOTE_TRUST_PROXY=<ip do proxy>` faz o DevLand ler o endereço real no `X-Forwarded-For` (só vindo
  desse proxy) e marca o cookie de sessão como `Secure` quando o proxy fala HTTPS (`X-Forwarded-Proto: https`). Sem a
  variável, nada muda além do freio por origem.

- **Economia de energia** (Configurações › Escritório, desligada por padrão): desenha o escritório sempre a 10
  quadros por segundo (5 com a janela sem foco), mesmo com gente andando, e o cenário em resolução menor e ampliado;
  nomes e balões continuam na resolução da tela, nítidos, e com o zoom bem afastado (visão geral no celular) o cenário
  ganha resolução para a pixel art não virar borrão. Mexer o mouse, a câmera ou o teclado volta ao ritmo do monitor
  na hora. Medido com GPU, 1440×900 em densidade 2: 81% → 35% de CPU (15% sem foco).

- **Escritório mais leve:** sem ninguém andando na tela, o escritório desenha a 10 quadros por segundo (5 sem foco)
  em vez de 30; volta a 30 (15 sem foco) assim que alguém anda, uma sala é montada ou cai confete. Arrastar, dar zoom
  e a câmera seguindo alguém continuam no ritmo do monitor. Medido com GPU: 79% → 35% de CPU.

- **Terminal mais leve, principalmente no celular.** O escritório continuava sendo desenhado atrás do terminal em tela
  cheia e ocupava o aparelho inteiro: a digitação chegava com atraso. Agora, com o terminal aberto numa tela de até
  600 px, o desenho do escritório para e volta quando o terminal fecha; nas telas maiores, onde o escritório segue à
  vista, ele é desenhado a 30 quadros por segundo enquanto o terminal está aberto. A rolagem do histórico ficou
  fluida: o terminal não usa mais `backdrop-filter` (com o fundo quase opaco o desfoque não aparecia e era refeito a
  cada quadro) e, no celular, fica opaco e sem sombra.

- **Sessões favoritas no Histórico:** cada sessão do Histórico ganha uma estrela. A favorita vai para a seção
  "Favoritas", no topo, e continua lá depois dos 7 dias (abre a conversa normalmente). A mesma estrela aparece na
  gaveta: ao lado do id da sessão do agente e em cada agente da lista "Agentes" da sala (subagentes e o demo ficam
  sem estrela) e na barra do terminal (sessão ao vivo ou do histórico). Ficam guardadas no navegador (até 100), sem
  sincronizar entre aparelhos.

- **Notificações no aparelho, com o DevLand fechado (Web Push).** Em **Configurações › Notificações no aparelho**,
  "Ligar notificações neste aparelho" inscreve o aparelho no serviço de push do próprio navegador (no iPhone, a web
  app adicionada à tela de início) e "Enviar teste" manda uma notificação na hora. O corpo vai cifrado de ponta a
  ponta (RFC 8291): nem o servidor de push lê o texto. A seção só aparece onde o navegador tem `PushManager`.
  Desligado com `DEVLAND_PUSH=0`; a identidade do servidor sai de `DEVLAND_PUSH_VAPID_PRIVATE` ou de
  `<dados>/push-vapid.json`, gerado na primeira vez a 600. Sem dependência nova: só `node:crypto`.

- **O aviso "alguém precisa de você" chega ao celular com o DevLand fechado.** O tipo `needs-you` dispara nos avisos
  de nível `alert` do escritório e a notificação leva só o nome do agente ("Ana 2 precisa de você"): o motivo, a sala
  e o caminho da pasta nunca saem do escritório, porque a notificação aparece na tela de bloqueio. Tocar nela abre o
  DevLand com o agente selecionado. No máximo um aviso por agente a cada minuto e dez a cada dez minutos; acima
  disso vai um único "{N} avisos novos no DevLand" e o resto fica na página. Cada tipo liga-se e desliga-se por
  aparelho, nas Configurações.

- **As notificações só vão para servidores de push conhecidos, e um endpoint mal formado é recusado.** O endereço
  da inscrição passa a ser validado com `new URL` e o anfitrião tem de ser de um serviço de push de navegador
  (`.push.apple.com`, `fcm.googleapis.com`, `.push.services.mozilla.com`; alargável com `DEVLAND_PUSH_HOSTS`).
  O envio não segue redirecionamentos e desiste depois de dez segundos. Há teto de dez aparelhos inscritos e de dez
  pedidos de inscrição por minuto, e cada inscrição ou mudança de preferência deixa uma linha no log, sem o endereço
  inteiro e sem as chaves.

- **Cada tipo de aviso tem o seu teto.** Eram dez pushes por dez minutos no total, logo uma manhã de «alguém precisa
  de você» engolia o aviso que se estava mesmo à espera. Agora o teto é por tipo, e o do processo (vinte por dez
  minutos) fica só como travão. O resumo «{N} avisos novos» volta a sair na transbordagem seguinte da mesma janela, e
  vai só aos aparelhos que têm ligado algum dos tipos que transbordaram.

- **A seção de notificações diz por que não dá, em vez de desaparecer.** Quando o navegador não tem Push API, a app
  não foi aberta pelo ícone da tela de início ou a sessão expirou, a seção continua visível com o motivo e uma linha
  técnica (service worker, `display-mode`, `navigator.standalone`, código de `/api/push/status`).

- **O interruptor de cada tipo de notificação mentia depois de recarregar a página.** A página lia os valores de
  omissão em vez dos guardados para o aparelho, logo um tipo desligado aparecia ligado e o primeiro toque voltava a
  desligá-lo. Passa a haver `POST /api/push/state`, que devolve o estado deste aparelho sem levar o endereço de push
  na barra de endereços.

- **Tocar na notificação com o DevLand já aberto abre o sítio certo.** O service worker pedia à janela para navegar
  por um método que o Safari do iPhone não garante; agora pede à própria página, por mensagem, e a navegação pelo
  service worker fica como reserva.

- **Subagente retomado com SendMessage volta a aparecer trabalhando.** Um subagente em segundo plano que já tinha
  concluído e era retomado pela sessão (SendMessage) ficava invisível até terminar, mesmo reiniciando o DevLand: a
  conclusão da primeira execução continuava valendo. Agora ele volta à sala assim que retoma o trabalho e sai de novo
  quando conclui.

- **Membros de equipe do Claude Code aparecem no escritório e ficam lá enquanto estão ociosos.** O membro criado
  pela ferramenta Agent numa equipe era tomado por um subagente que já tinha terminado e nunca entrava. Agora ele
  entra, trabalha, fica ocioso na mesa entre uma tarefa e outra (também depois de reiniciar o DevLand) e volta ao
  trabalho quando recebe uma nova mensagem. Ele sai do escritório quando é dispensado, quando aprova o próprio
  encerramento ou quando a sessão termina.

- **Lista de tarefas no rodapé do terminal.** Entre a linha de estado ("Editando App.tsx…") e a caixa de mensagem, a
  janela do terminal mostra as tarefas da sessão com a contagem e a barra de progresso, como a gaveta do agente já
  mostrava. Recolhida, fica só a contagem e o passo atual ("Tarefas 3/7 · Escrevendo os testes"); aberta, a lista
  inteira, com o que está em andamento em destaque. Aberta ou recolhida, a escolha fica guardada. Sem tarefas, a lista
  não aparece, e no histórico de sessões também não (o transcript antigo não traz tarefas).

- **As tarefas das sessões abertas no app do Claude Code agora aparecem.** A lista de tarefas (na gaveta do agente, na
  da sala e no rodapé do terminal) entendia só o `TodoWrite` do terminal e o `update_plan` do Codex; no app (aba Code)
  quem mantém a lista é a ferramenta `mcp__ccd_turn__update_plan`, então essas sessões ficavam sempre em "0 tarefas".
  O DevLand lê agora as três formas dela — a lista inteira, "andou um passo" e "concluiu/começou o passo N" — e o
  balão do personagem diz "Atualizando a lista de tarefas" no lugar de "ccd_turn: update plan".

- **Responder pelo escritório as perguntas de fim de turno do app do Claude Code.** Quando o agente termina o turno
  com a caixa de "próximo passo" — o resumo do que fez e uma pergunta com botões —, ela aparece agora no rodapé do
  terminal e na gaveta do agente, logo acima da caixa de mensagem: clicar num botão manda a resposta à sessão como se
  você a tivesse digitado (precisa do plugin `devland-mensagens`). Na barra lateral, a linha do agente passa a mostrar
  a pergunta no lugar da última coisa que ele fez, então dá para ver de longe quem está esperando. A pergunta sai
  sozinha quando a sessão recebe o próximo prompt, respondido por aqui ou pelo Claude Code. Botão que é ação do
  próprio app (commit, abrir PR) aparece desligado, com a dica de que só de lá dá para fazer. Essas perguntas não
  passam pelo hook de permissão (o app aprova as ferramentas dele sozinho): o DevLand as lê do transcript.

- **Logo da sua empresa:** um `logo.png` em `~/.devland/brand/` (no Docker, `/data/brand/`) substitui o ícone da barra
  superior, da tela de abertura, o favicon e a placa da recepção; um `signage.png` opcional vale só para a placa. Vale
  ao recarregar a página, sem recompilar nem reiniciar.

- **Celular com login e HTTPS (opcional, desligado até configurar):** `npm run remote:setup` pergunta usuário, senha
  (guardada só como hash scrypt no `.env`), um nome para o endereço (`https://<nome>.local`) e, se quiser, um endereço
  próprio (ex.: `meuclaude.home`). Ele cria uma CA local e o certificado do servidor e deixa o anúncio do
  `<nome>.local` rodando como serviço. O celular entra numa **segunda porta** (443 se estiver livre, senão 4748), que
  só é publicada depois do setup: toda requisição nela exige login, e por padrão o celular **aprova e recusa pedidos
  de permissão**; mensagens, terminal (com as **Entregas**: o que cada agente terminou, com resumo e anexos) e o
  Novo agente só com `DEVLAND_REMOTE_ALLOW`. A porta 4747 continua só no computador e sem login. **Configurações ›
  Acesso pelo celular › Sair** encerra o login daquele aparelho (uma cópia do cookie também deixa de valer). Contribuição de
  @jasminaladdn (#96).

- **Novo agente (botão + na barra do topo, opt-in com `DEVLAND_PTY=1`):** começa uma sessão do Claude Code em
  segundo plano no computador (`claude --bg`), na pasta escolhida (os projetos recentes vêm sugeridos), com o pedido
  escrito e anexos; ela aparece no escritório e recebe mensagens e permissões pelo DevLand. Numa pasta que o Claude
  Code ainda não conhece, abre a tela de sessão nova do app do Claude preenchida. No Docker, quem começa é o auxiliar
  do host (`npm run codex:bridge`, que agora roda também sem o Codex). Pelo celular, também precisa de `spawn` em
  `DEVLAND_REMOTE_ALLOW`.

- **Ditado** no Novo agente e na caixa de mensagem: o navegador grava e o **Whisper local** transcreve (`whisper-cli`
  + `ffmpeg` + um modelo multilíngue); a voz não sai do computador. Sem eles, o botão não aparece.

- **Espera de até 24 h pelo escritório:** `DEVLAND_PERMISSION_TIMEOUT` aceita até 86400 s (antes 1800, e o plugin
  cortava em 330 s). O padrão continua 5 min. Numa espera longa, sem nenhuma página que responda por 5 min (e sem o
  celular com login configurado para responder), o pedido volta ao terminal.

- **Mensagens para sessões do app desktop do Claude:** o plugin `devland-mensagens` também pergunta ao DevLand nas
  sessões com `CLAUDE_CODE_ENTRYPOINT=claude-desktop` (antes só nas que tinham terminal na tela).
- Pedido esperando sem botões no escritório (o hook já devolveu ao terminal, ou a sessão abriu sem o plugin): o
  rodapé do terminal diz para responder no Claude Code (ou no Codex).

### Segurança

- Na porta remota, quem separa "do próprio computador" de "da rede" é a porta em que a conexão chegou, nunca o
  cabeçalho Host. As rotas dos hooks, dos plugins e do auxiliar do host, o terminal interativo, o editor de
  personagem e renomear salas nunca valem por ela, nem com login.
- A CA local só assina `localhost`, nomes `.local`, o endereço próprio e IPs de rede privada (`nameConstraints`
  crítico): mesmo com a chave vazada, um certificado para outro site é recusado. A chave nunca vai para o container.
- Sessão em cookie `HttpOnly`, `SameSite=Strict` e `Secure`, assinado com HMAC (trocar a senha derruba todas). Uma
  conferência de senha por vez, contada antes do scrypt; depois de 5 senhas erradas seguidas, cada tentativa espera
  de 1 s a 5 min.
- No Docker, o auxiliar do host só lê arquivos de entrega de pastas de projeto conhecidas (as que o Claude Code tem em
  `<conta>/projects`), da pasta temporária e dos anexos, e nada com cara de segredo. Arquivos e ditado usam rodadas
  com espera (o servidor só responde quando chega trabalho), em vez de perguntar a cada meio segundo.

### Corrigido

- Celular: tocar num campo de texto não dá mais zoom (o Safari do iPhone amplia campos com letra menor que 16 px).

- No timelapse, os avisos do canto ficam acima da barra de reprodução, em vez de cobrir a linha do tempo e os botões.
- Com muitas contas ou a janela estreita, os cartões de uso vão para uma segunda linha da barra superior, em vez de
  cobrir os botões da direita (zoom, Meu dia, Configurações, Ajuda).
- No celular (até 480 px), a barra superior não corta mais o logo e o botão do painel lateral: os
  contadores descem para a linha dos cartões de uso.
- "Meu dia" no celular: o seletor Demonstração | Dados reais não sai mais da tela (em francês, nem a 390 px).
- Dois pedidos de permissão do mesmo agente no mesmo instante: o detalhe do mais novo não diz mais que há outro
  pedido esperando atrás dele.
- "Meu dia": o limite de 1.000 esperas por dia vale também quando todas estão abertas (antes a lista e o arquivo do
  dia cresciam sem teto).
- Um arquivo de conversa reescrito no mesmo lugar (em vez de só crescer) volta a ser lido do começo; antes o
  conteúdo novo era ignorado ou lido a partir do meio.

### Adicionado

- Terminal interativo pelo teclado: **F6** alterna o foco entre o terminal e a barra da janela (lá dentro, Tab e Esc
  são do Claude Code). Com o foco fora do terminal, **Esc** fecha a janela, e o foco volta para quem a abriu.

### Corrigido

- "Assumir daqui" numa sessão que ainda não tinha recebido nenhuma mensagem encerrava a sessão no outro terminal e o
  terminal novo saía na hora (`claude --resume` não acha conversa sem mensagens). Sem conversa gravada, o DevLand abre
  uma sessão nova na mesma pasta (não há nada a retomar).
- Janela do terminal interativo depois de reiniciar o servidor: ela ficava aberta como se a sessão continuasse. Agora
  mostra "reconectando…" enquanto a ligação tenta voltar e "encerrado" quando o servidor não tem mais aquele terminal.
  Tecla que não chega ao servidor vira um aviso na tela, em vez de sumir sem aviso.
- Colar um texto de mais de 64 K caracteres no terminal interativo: o servidor recusava e o texto sumia. Agora vai em
  pedaços, na ordem.
- Cada terminal interativo tem a sua fila de teclas: trocar de aba no meio de um envio não manda teclas ao terminal
  errado, e um terminal que não responde não segura o outro.
- O terminal de leitura (T num subagente, Histórico) abria atrás da janela do terminal interativo. As duas agora se
  revezam no mesmo lugar, como já acontecia ao abrir o interativo.
- Título da janela do terminal interativo sem título da conversa: mostrava o caminho inteiro da pasta e espremia o
  nome do agente. Agora mostra o nome da sala.

- **O Claude Code do Windows aparece no escritório quando o DevLand roda no WSL.** Antes só entravam os agentes
  abertos dentro do WSL: as sessões do Claude Code instalado no Windows (inclusive o do app de desktop) ficavam de
  fora. Agora o DevLand também observa as pastas `.claude*` do perfil do Windows (`/mnt/c/Users/<você>/`), como
  uma conta a mais, e as salas usam o caminho montado (`/mnt/c/...`). É só para acompanhar: mandar mensagens,
  responder permissões e o terminal continuam valendo para os agentes do WSL, e os instaladores (`mod:install`,
  `hooks:install`, `usage:install`) não mexem no Claude Code do Windows. `DEVLAND_CLAUDE_DIRS` continua
  substituindo a detecção.

### Mudado

- O `docker:up` instala o mod do DevLand nas contas do Claude Code que ainda não o têm (uso de 5h/semanal ao vivo,
  responder e mandar mensagens pelo escritório), pelo mesmo caminho do `npm run mod:install`. Antes ele só atualizava
  quem já tinha. Para pular: `npm run docker:up -- --no-mod`.

- **Comandos de barra pela caixa de mensagem (Claude Code):** uma mensagem que começa com `/` (`/compact`,
  `/model opus`) roda o comando na sessão, como se você o tivesse digitado no terminal dela; antes voltava como "não
  entregue". Com o agente ocupado, o comando espera o turno terminar, e um comando que a sessão não conhece volta
  como não entregue, com o motivo. Sessões abertas pegam a mudança com `/reload-plugins`.
- Comandos que abrem um painel no terminal da sessão (`/usage`, `/config`, `/help`, `/model` sem argumento…) não são
  mandados pela caixa: ela avisa por quê e o texto fica nela, em vez de deixar um painel aberto num terminal que
  ninguém está olhando. A lista desses comandos foi revisada com os comandos nativos do Claude Code 2.1.296, e só os
  nativos são barrados: um comando de plugin, seu ou de um servidor MCP com o mesmo nome passa.

- **Menu de comandos na caixa de mensagem (Claude Code):** digite `/` no começo e a caixa lista os comandos que a
  sessão do agente tem (os do Claude Code, os de plugins, os seus e os de servidores MCP), com a descrição. Filtra
  enquanto você digita; as setas andam, `Enter` ou `Tab` completam e `Esc` fecha. Os que abrem um painel vêm marcados
  com "só no terminal". A lista vem da própria sessão, pelo plugin `devland-mensagens`: sessões abertas a mandam
  depois de um `/reload-plugins`.

- **Citar arquivos com `@` na caixa de mensagem:** digite `@` e o começo do nome e a caixa lista os arquivos do
  projeto do agente que casam, com busca aproximada; `Enter` ou `Tab` põem `@caminho` na mensagem. A lista segue o
  `.gitignore` (fora de um repositório git, uma caminhada curta pela pasta) e nunca mostra arquivos de ambiente,
  chaves ou pastas de credenciais. No Docker, quem lista é o auxiliar do host (`npm run codex:bridge`), que precisa
  ser reiniciado depois desta atualização.

- **Anexos na caixa de mensagem:** cole (`Ctrl`/`⌘`+`V`) ou arraste imagens e arquivos para a caixa; eles aparecem em
  cima dela, com miniatura, e vão com a mensagem (até 5, 15 MB cada; dá para mandar só os anexos). São gravados em
  `~/.devland/attachments/`, como os do Novo agente, e a mensagem leva os caminhos para o agente ler. As pastas de
  anexos com mais de uma semana passam a ser apagadas quando chegam anexos novos de uma mensagem.

- **Terminal do agente:** a saída de um comando de barra (`/compact`, `/context`, o de um plugin…) aparece como uma
  resposta comum, e não mais numa linha "Saída de /x" com o texto escondido em "detalhes". Assim ela também aparece no
  filtro "Só prompts". Uma linha comprida demais (o comando de um hook, por exemplo) vem encurtada.

### Novo

- **OpenCode no escritório (opcional).** Com `DEVLAND_OPENCODE_URL` apontando para o `opencode serve`, as sessões dele entram no escritório como agentes principais, na sala da pasta do projeto, e os subagentes como subagentes do principal, com as atividades das ferramentas. Se o servidor cai, os agentes saem e voltam quando ele volta, sem poluir o log. Só leitura por enquanto e desligado por padrão.

- **Agentes externos: outras ferramentas no escritório (ex.: Grok).** Uma ferramenta sem suporte próprio entra no
  escritório mandando eventos para `POST /api/external/events` (de um script, hook ou wrapper; o
  `scripts/agent-event.mjs` faz isso pela linha de comando): `start`, `prompt`, `activity`, `waiting`, `idle` e `end`.
  Cada ferramenta vira uma conta e cada sessão, um personagem na sala do projeto, com o nome da ferramenta no selo
  (como o **CODEX**). Só vale pelo próprio computador, nunca sobe ao Habblaud World e `DEVLAND_EXTERNAL=0` desliga.

- **Windows nativo (sem Docker nem WSL):** o DevLand roda no Windows 10/11 com Node, inclusive o terminal
  interativo, Assumir daqui, os instaladores e o Novo agente. O acesso pelo celular funciona pelo IP (sem o
  anúncio `.local` automático). `npm run demo` passa a usar `--demo` (vale também fora do Windows); o CI roda
  no Ubuntu e no Windows.

### Corrigido

- No Windows, os arquivos entregues pelos agentes (`C:\...`, em links ou soltos no texto) eram rejeitados como
  "caminho inválido", e as pastas temporárias e scratch do Claude apareciam na lista do Novo agente. A lista do `@`
  também aceita a pasta `C:\...` do projeto.

- No Windows, `~` e `/projects/` com `\` no `CLAUDE_CONFIG_DIR` e no `transcript_path` do statusline.
- `claude.cmd` (npm) e o `claude.exe` do bun agora rodam nos instaladores, no Novo agente e no terminal: o DevLand
  roda direto o programa que eles chamam, então o pedido vai inteiro (com quebras de linha). Um `.cmd`/`.bat`
  desconhecido roda pelo `cmd.exe`, escapado (aí um pedido de várias linhas chega numa linha só).
- Terminal aberto por um intermediário (um `.bat`, um wrapper): o escritório não o reconhecia como o terminal do
  agente, porque o Claude Code é um processo filho. Agora o terminal passa a ser do Claude Code que aparece no
  registro de sessões descendendo do processo aberto.
- Agente que ficava "trabalhando" depois de terminar: duas gravações do registro de sessões no mesmo tique do relógio
  e do mesmo tamanho ("busy" -> "idle") não eram relidas. Acontecia mais no Windows (mtime avança a cada ~16 ms).
- Testes que passavam do prazo ou dependiam de `/` e de permissões POSIX agora passam no Windows.

Para atualizar: `git pull` e reinicie o DevLand (no Docker, `npm run docker:up`, que agora também cria e monta a chave
do hook do Codex): o hook novo do Codex só aceita a decisão de um DevLand atualizado. No Windows, rode
`npm run codex:install` de novo e aprove os hooks do DevLand outra vez em `/hooks` no Codex, porque o comando deles
mudou.

- **Aprovar o Codex do terminal pelo escritório, ao mesmo tempo que o terminal.** O `codex` no terminal, que roda as
  sessões no daemon do app-server, mostra o pedido de aprovação no cartão **Pede permissão** e no terminal juntos, sem
  prazo: vale o que você responder primeiro, e o cartão fecha sozinho quando a resposta é no terminal. Os botões são
  **Aprovar**, **Aprovar nesta sessão** (quando o Codex oferece) e **Recusar** (sem motivo); o cartão mostra o
  comando de dentro, sem o `pwsh.exe -Command` em volta. Um pedido de acesso à rede e o texto que o Codex quer digitar
  num terminal aberto ficam só no terminal, porque o cartão não mostraria o que está sendo aprovado. Funciona sem os
  hooks, com o DevLand no modo Node e o terminal ligado; o DevLand só se junta a um daemon que já está rodando e às
  conversas que ele já tem carregadas, nunca inicia nem configura o daemon nem carrega uma conversa, e solta cada uma
  60 s depois de o turno fechar (assina de novo quando um turno abre) e também depois de 30 min de turno aberto sem
  nenhum evento da conversa (o terminal pode ter fechado no meio do turno; com ele aberto, um cartão sem resposta por
  30 min fecha e a aprovação fica no terminal), para não segurar a sessão de um terminal que
  você fechou (o Codex a descarrega num prazo dele depois de ficar ociosa e sem ninguém inscrito, de 1 a 2 minutos no
  teste com o 0.160.1 e de até 30 no código do Codex, e a trava some). No Windows, ele usa o
  `codex.exe` do PATH (com o Codex instalado só pelo npm, aponte `DEVLAND_CODEX_BIN` para o executável nativo).
  `DEVLAND_CODEX_APPSERVER=0` desliga. Nos demais clientes do Codex (o app, a extensão do VS Code e a CLI fora do
  daemon), vale o hook, com os 25 s de espera.

- **Mais do que o Codex faz, no escritório e no terminal.** Uma pergunta do Codex deixa o personagem esperando você,
  com as perguntas; o plano do code mode atualiza as tarefas; os subagentes do multiagente novo contam e chegam com a
  tarefa como título; busca na web, espera e geração de imagem viram atividades; um comando que continua rodando
  depois do turno deixa o personagem "esperando um shell". O terminal mostra também o comando em andamento, o plano,
  as perguntas e os subagentes disparados, e o escritório e o histórico trazem o nome que a conversa tem no Codex.

### Corrigido

- Uma sessão do Codex aberta e parada sumia do escritório depois de 12 horas, e uma que fechou à força ficava até lá.
  Agora o DevLand confere se o Codex ainda segura a trava da sessão (sem nunca travá-la): no Windows e no Linux, a
  sessão fica enquanto estiver aberta e sai segundos depois de o processo que segura a trava fechar, mesmo à força
  (com o `codex` do terminal no daemon, quando o daemon descarrega a conversa, num prazo do próprio Codex); no macOS,
  no Docker e com a pasta do Codex noutro kernel ou na rede (o `/mnt/c` do WSL2, NFS, pasta compartilhada de VM),
  continua o prazo de 12 h. Uma trava que parece solta não tira a sessão enquanto o arquivo dela cresce ou chegam
  eventos de hook.
- Um subagente do Codex que ainda não tinha concluído saía do escritório, entregando no meio do trabalho, quando a
  trava dele sumia: o Codex a solta e a retoma com o mesmo id quando o pai manda um `followup_task`. Agora ele espera 2
  minutos antes de sair.
- No macOS e no Docker, um turno do Codex calado por 30 minutos (um comando longo) ficava ocioso para sempre, mesmo
  quando voltava a escrever. Agora o personagem volta a trabalhar quando o arquivo volta a crescer, e o corte dos 30
  minutos vale também para o subagente, que então entrega.
- Reiniciado no meio de um turno longo do Codex, o DevLand mostrava a sessão ociosa (e depois um tempo de turno
  errado): ele lia só o fim do arquivo. Agora lê de trás para frente até o começo do turno.
- Um subagente do Codex criado com a história do pai repetia as atividades, o título e os números do pai.
- Comandos do Codex no Windows apareciam como `pwsh.exe -Command …` ou `cmd.exe /c …`, e push e PR do GitHub rodados
  assim não contavam. Agora aparece o comando de dentro.
- O histórico do Codex perdia sessões principais para os subagentes, que tomavam as vagas, e no Windows dependia da
  data de modificação dos arquivos, que às vezes fica parada. Agora os subagentes saem antes do corte e a data é a das
  conversas.
- Numa conversa revertida do Codex (dois arquivos para a mesma conversa), o escritório e o histórico podiam abrir o
  arquivo abandonado, porque no Windows a data de modificação fica parada durante as escritas. Agora vale o arquivo
  de última linha mais recente.
- O uso do Codex num plano só semanal mostrava um "5h —" fixo, e o de uma conta sem sessão aberta não se renovava
  depois de uma sessão curta. Agora o cartão mostra só os medidores do plano, e o DevLand relê o uso a cada minuto.
- No Windows, o `codex:install` gravava um comando que o PowerShell, onde o Codex roda os hooks, não executava, e a
  limpeza de cópias antigas podia mudar de lugar os hooks de outros apps. Rode o `codex:install` de novo e aprove os
  hooks outra vez em `/hooks`.
- No Docker, `DEVLAND_CODEX=0` no `.env` não impedia montar as pastas do Codex, uma pasta do Codex sem `sessions/`
  era montada, e os nomes das conversas (`session_index.jsonl`) não eram.
- No Windows, a mesma pasta escrita de outro jeito (`\\?\C:\…`, `file:///…` ou com o drive minúsculo) virava outra sala
  entre o Claude Code e o Codex. As salas e os personagens atuais continuam.
- O canal paralelo não percebia um daemon do Codex morto ou travado: o cartão ficava aberto e o proxy do DevLand
  seguia vivo, impedindo ligar a um daemon novo. Agora o DevLand confere o daemon a cada 15 s e, sem resposta em 10 s,
  derruba a ligação: os cartões fecham, os pedidos novos vão pelo hook e ele se liga de novo logo depois. Uma ligação
  que não fica pronta cai em 15 s, e uma recusa do daemon (no handshake, no `initialize` ou no `thread/resume`) deixa
  uma linha no log.
- Depois do prazo do hook do Codex, o cartão ainda aceitava **Aprovar** e registrava "Aprovado no DevLand" sem que o
  Codex recebesse nada. Agora os botões desligam no prazo, e uma decisão atrasada é recusada.
- Um pedido do canal paralelo que só oferecia `cancel` abria um cartão sem nenhum botão. Agora ele fica só no terminal.
- No Codex 0.160.1, a mensagem do multiagente vem cifrada, e o título, a atividade e o terminal do subagente mostravam
  o texto cifrado ou o cabeçalho do envelope ("Message Type: …"). Agora vale o nome da tarefa, e o terminal mostra
  "(mensagem cifrada)".
- O subagente disparado por outro subagente do Codex sumia da barra lateral, e os detalhes do subagente não listavam
  os filhos dele. Agora ele aparece logo depois do pai, e os detalhes do pai trazem a seção **Subagentes**.
- Um comando do code mode do Codex encerrado no fim do turno virava "Erro em Bash [Código de saída -1]" depois do
  "Concluiu", e um subagente mostrava "Concluiu" duas vezes.

### Segurança

- Com a porta do Docker aberta na rede, qualquer um que alcançasse o DevLand conseguia forjar eventos do Codex (criar
  agentes, encerrar sessões). Agora os eventos do hook que não vêm pelo loopback só valem com a prova da chave local
  `~/.devland/codex-hook.key`. Rode `npm run docker:up` de novo. No Linux com o Docker Engine e um uid diferente de
  1000, a chave fica com modo 0640 e o container ganha o grupo dela, para conseguir lê-la, desde que esse grupo seja só
  seu.
- O hook do Codex aceitava a decisão de qualquer programa que ocupasse a porta do DevLand com ele parado. Agora ele
  só decide com a prova da mesma chave. Depois de atualizar, reinicie o DevLand.
- Um token cortado ao meio podia escapar da máscara de segredos nos textos que o Claude Code e o Codex mostram
  (prompts, comandos, buscas, perguntas, plano, tarefas, títulos, detalhes de erro, pedidos de subagente, mensagens,
  respostas, links do GitHub e o cartão de permissão do Codex): a máscara agora vem antes de qualquer corte.


### Créditos

Esta versão reúne os pull requests da comunidade integrados em dois passos (o primeiro no PR de integração contra a `main`, o segundo neste). A autoria de cada um permanece nos commits originais.

- Sessão que troca de worktree: segue o transcript movido e muda de sala — [#105](https://github.com/marmottajr/habblaud/pull/105) (@lucarecio)
- fix(i18n): traduz o rótulo "filtrado" do feed — [#108](https://github.com/marmottajr/habblaud/pull/108) (@lpalvess)
- fix(color): devolve magenta para cor malformada em vez de NaN — [#112](https://github.com/marmottajr/habblaud/pull/112) (@lpalvess)
- test(ordem-da-lista): cobre a ordem de agentes e salas da barra lateral — [#114](https://github.com/marmottajr/habblaud/pull/114) (@lpalvess)
- test(subagentes): cobre conclusão por inatividade e leitura de arquivos — [#115](https://github.com/marmottajr/habblaud/pull/115) (@lpalvess)
- feat(historico): botão para copiar o comando que retoma a sessão — [#116](https://github.com/marmottajr/habblaud/pull/116) (@lpalvess)
- feat(gaveta): mostra quantas vezes a conversa de cada sessão foi compactada — [#117](https://github.com/marmottajr/habblaud/pull/117) (@lpalvess)
- Registro: ignora sessão órfã com o PID reaproveitado — [#134](https://github.com/marmottajr/habblaud/pull/134) (@caixeta7)
- Fix untranslated Portuguese fragments in UI labels and the Claude Code mod — [#141](https://github.com/marmottajr/habblaud/pull/141) (@leon101noel)
- Terminal no celular: a janela sobe com o teclado virtual — [#184](https://github.com/marmottajr/habblaud/pull/184) (@andersonrfsilva)
- Terminal: tabelas de markdown de verdade e links que abrem numa aba nova — [#185](https://github.com/marmottajr/habblaud/pull/185) (@andersonrfsilva)
- Bump playwright-core from 1.64.0 to 1.65.1 — [#248](https://github.com/marmottajr/habblaud/pull/248) (@dependabot)
- Bump vite from 8.3.4 to 8.4.0 — [#267](https://github.com/marmottajr/habblaud/pull/267) (@dependabot)
- Bump vitest from 5.0.3 to 5.1.2 — [#268](https://github.com/marmottajr/habblaud/pull/268) (@dependabot)
- Bump @types/node from 22.20.5 to 22.20.7 — [#269](https://github.com/marmottajr/habblaud/pull/269) (@dependabot)
- fix(contas): conta única do Claude Code se chama Claude Code, como a do Codex — [#110](https://github.com/marmottajr/habblaud/pull/110) (@alexanderbraga)
- feat(servico): DevLand como serviço de usuário do systemd (Linux e WSL) — [#153](https://github.com/marmottajr/habblaud/pull/153) (@lpalvess)
- Personagem: aparência e nome ficam com a sessão — [#155](https://github.com/marmottajr/habblaud/pull/155) (@andreykamada)
- Salas com o título da sessão (DEVLAND_ROOM_TITLES) — [#158](https://github.com/marmottajr/habblaud/pull/158) (@HulianBuligon)
- fix(i18n): contagem regressiva e dias no idioma ativo — [#172](https://github.com/marmottajr/habblaud/pull/172) (@diegotimoteo)
- Escritório: opção de salas comuns compactas — [#174](https://github.com/marmottajr/habblaud/pull/174) (@cedric-vermeulen)
- Escritório: estado da sala na placa e shell longo não prende o agente — [#176](https://github.com/marmottajr/habblaud/pull/176) (@cedric-vermeulen)
- Cidade dos projetos: um prédio por projeto, com o escritório filtrado ao clicar — [#178](https://github.com/marmottajr/habblaud/pull/178) (@thiagovillela98-glitch)
- Configurações: os botões de Tocar voltam a ter o texto centralizado — [#179](https://github.com/marmottajr/habblaud/pull/179) (@reeny404)
- Ajuda: a seção Controles ocupa a largura toda — [#181](https://github.com/marmottajr/habblaud/pull/181) (@reeny404)
- Cartão “Pede permissão”: explicação em linguagem de leigo com selo de risco — [#183](https://github.com/marmottajr/habblaud/pull/183) (@adrianovvz)
- Terminal mais compacto: entrada das ferramentas e saída sem erro recolhidas — [#190](https://github.com/marmottajr/habblaud/pull/190) (@andersonrfsilva)
- Terminal: foco na caixa de mensagem ao abrir, maximizar e restaurar — [#196](https://github.com/marmottajr/habblaud/pull/196) (@andersonrfsilva)
- Entregas: avatar e nome do agente continuam depois que ele sai do escritório — [#201](https://github.com/marmottajr/habblaud/pull/201) (@andersonrfsilva)
- Histórico: sessões de teste (pasta temporária ou sem instrução) ficam de fora — [#202](https://github.com/marmottajr/habblaud/pull/202) (@andersonrfsilva)
- Escritório: móveis e props estáticos desenhados em camadas pré-pintadas — [#204](https://github.com/marmottajr/habblaud/pull/204) (@andersonrfsilva)
- Arte: cache de sprites descarta só os mais antigos ao encher, em vez de zerar — [#205](https://github.com/marmottajr/habblaud/pull/205) (@andersonrfsilva)
- Bundle: timelapse e janela do Habblaud World baixados só quando usados — [#206](https://github.com/marmottajr/habblaud/pull/206) (@andersonrfsilva)
- Subagente: o tipo da chamada vira o nome do personagem — [#213](https://github.com/marmottajr/habblaud/pull/213) (@freskhu)
- Responder pelo escritório: o pedido espera quem só chega depois — [#214](https://github.com/marmottajr/habblaud/pull/214) (@freskhu)
- fix(entregas): devolve ao cache os bytes da entrada substituida — [#236](https://github.com/marmottajr/habblaud/pull/236) (@AndreAlmeidaDC)
- Acesso remoto: freio do login por origem, com teto global, e proxy confiável (X-Forwarded-For e cookie Secure) — [#197](https://github.com/marmottajr/habblaud/pull/197) (@andersonrfsilva)
- Escritório a 10 qps quando nada anda na tela; economia de energia sempre a 10 — [#199](https://github.com/marmottajr/habblaud/pull/199) (@andersonrfsilva)
- Sessões favoritas: estrela no Histórico, na gaveta e no terminal — [#200](https://github.com/marmottajr/habblaud/pull/200) (@andersonrfsilva)
- Notificações no aparelho, com o DevLand fechado (Web Push) — [#215](https://github.com/marmottajr/habblaud/pull/215) (@freskhu)
- Dispensar um personagem: a sessão continua, o agente sai do escritório — [#219](https://github.com/marmottajr/habblaud/pull/219) (@yjdutra)
- Claude Code do Windows visto pelo WSL: o PID é conferido na lista do Windows — [#233](https://github.com/marmottajr/habblaud/pull/233) (@artmoura)
- Subagentes: o retomado por SendMessage volta a aparecer trabalhando — [#216](https://github.com/marmottajr/habblaud/pull/216) (@carmoviz)
- Claude Code no modo Teammate: membros ociosos entre tarefas permanecem na sala — [#266](https://github.com/marmottajr/habblaud/pull/266) (@geversonsto)
- Tarefas: lê a lista do app do Claude Code e mostra no rodapé do terminal — [#217](https://github.com/marmottajr/habblaud/pull/217) (@yjdutra)
- Responder pelo escritório as perguntas de fim de turno do app do Claude Code — [#218](https://github.com/marmottajr/habblaud/pull/218) (@yjdutra)
- Terminal interativo: o que ficou para depois do #37 e "Assumir" de sessão sem conversa — [#125](https://github.com/marmottajr/habblaud/pull/125) (@HugoMata)
- Logo da empresa: PNGs em <pasta de dados>/brand/ substituem a marca — [#106](https://github.com/marmottajr/habblaud/pull/106) (@lucarecio)
- docker:up instala o mod do DevLand nas contas do Claude Code que ainda não o têm — [#109](https://github.com/marmottajr/habblaud/pull/109) (@alexanderbraga)
- Avisa quando o uso de uma conta chega a 80% e 95% — [#118](https://github.com/marmottajr/habblaud/pull/118) (@lpalvess)
- Colar e arrastar anexos na caixa de mensagem — [#124](https://github.com/marmottajr/habblaud/pull/124) (@Alan-Augusto)
- Fonte do OpenCode: sessões e subagentes no escritório — [#170](https://github.com/marmottajr/habblaud/pull/170) (@HulianBuligon)
- Agentes externos: outras ferramentas no escritório (ex.: Grok), sem subir ao Habblaud World — [#240](https://github.com/marmottajr/habblaud/pull/240) (@janeiaraujo)
- DevLand no Windows nativo (sem Docker nem WSL) — [#163](https://github.com/marmottajr/habblaud/pull/163) (@diegotimoteo)
- Codex com paridade ao Claude: aprovar pelo escritório junto com o terminal, pelo canal do app-server, com a chave HMAC do hook. No Windows o comando do hook continua `node "<hook>"` — [#49](https://github.com/marmottajr/habblaud/pull/49) (@rsilveiradesouza)

### Também do Habblaud original (a 1.0.4 de lá, 2026-12-04)

### Corrigido

- **Codex no Windows: os hooks do DevLand passam a rodar.** O `npm run codex:install` gravava o comando do hook com
  aspas simples, como num shell POSIX, mas no Windows o Codex roda os hooks pelo PowerShell (ou pelo `cmd.exe`), e
  nenhum dos dois entende aspas simples: os hooks falhavam em silêncio, e o Codex aparecia no escritório com atraso e
  sem avisar quando precisava de você. No Windows o comando agora é `node "<caminho do hook>"`, que roda no PowerShell
  e no cmd (precisa de um Node 22+ no PATH); rode `npm run codex:install` de novo e aprove os hooks em `/hooks`. — [#275](https://github.com/marmottajr/habblaud/pull/275) (@pedwill57-sudo)
- **Segurança: pedidos que mudam o escritório só são aceitos da própria página do DevLand.** Uma página aberta em
  outra porta do computador (por exemplo, `http://localhost:8080`) não consegue mais mandar mensagens, permissões ou
  novo agente ao DevLand rodando em `http://localhost:4747`: só a página servida pelo próprio DevLand passa. Antes o
  guard de Origin conferia só o protocolo e o hostname (`http://localhost`), e qualquer porta do localhost era aceita;
  agora a porta também precisa bater. — [#187](https://github.com/marmottajr/habblaud/pull/187) (@andersonrfsilva)
- **Segurança: acesso remoto — lista de tokens encerrados ilegível invalida as sessões anteriores (falha fechada); erro no aviso de versão nova não derruba o servidor.** — [#188](https://github.com/marmottajr/habblaud/pull/188) (@andersonrfsilva)
- **Segurança: o cabeçalho Host com porta fora do intervalo (0 ou acima de 65535) passa a ser recusado.** — [#270](https://github.com/marmottajr/habblaud/pull/270) (@edu-lara)

### Interno

- **Testes: o teste do tema do uplink não depende mais da data** (o CI voltou a ficar verde). — [#264](https://github.com/marmottajr/habblaud/pull/264) (@diegotimoteo)
- **Docker: imagem base node:24-alpine atualizada.** — [#166](https://github.com/marmottajr/habblaud/pull/166) (@dependabot)

## [1.0.4] - 2026-11-09

### Adicionado

- **Causa real dos agentes duplicados:** a cada subida o container recomeça os PIDs, e os registros de sessão da rodada anterior (`sessions/<pid>.json`) passavam a apontar para processos novos com o mesmo número. No Cloud, o servidor apaga esses registros velhos antes de ler as sessões.
- **Agentes duplicados no Cloud:** a atualização nativa reinicia só o servidor, e os `claude --resume` que ele tinha aberto continuavam vivos; ao subir, ele retomava as mesmas conversas por cima e o mesmo agente aparecia 2 ou 3 vezes. Agora encerra esses terminais órfãos e retoma cada conversa uma vez só, e não retoma por cima de uma sessão que segue viva em outro lugar (ex.: segundo plano).
- **Sem a sala "workspace":** o botão do escritório vazio abre o Novo agente (para escolher o projeto) em vez de um terminal na raiz `/workspace`, e conversa aberta na raiz não volta sozinha a cada reinício.
- **Mensagem para sessão sem o plugin:** em vez de "Esta conversa começou antes do plugin", a caixa fica liberada e o envio retoma a sessão num terminal do DevLand com o texto como pedido (`claude --resume <sessão> -- <texto>`); se ela já está num terminal daqui, o texto é colado e enviado.
- **Push e merge pelos agentes (Cloud, admin):** em Ajustes, "Agentes podem fazer push e merge" grava em todas as contas do Claude as regras `Bash(git push:*)`, `Bash(git merge:*)` e `Bash(gh pr merge:*)`; o modo automático do Claude Code deixa de recusar subir na main quando você pede. Desligar tira só essas regras.
- **Aprovar dentro da conversa:** quando o agente pede permissão (ou faz uma pergunta), o cartão com Aprovar, Recusar e as regras de "sempre permitir" aparece na própria conversa, acima da caixa de mensagem.
- **Janelas arrastáveis (PC):** segure o cabeçalho de uma janela (Novo agente, Prévia, Entregas, Histórico, Ajustes, Contas, Plugins) e arraste para organizar a tela; dois cliques no cabeçalho a devolvem ao lugar.
- **Reforço da prévia:** mensagem mandada pelo DevLand pedindo para ver o site ("abre o preview", "mostra como ficou") leva junto como abrir a prévia no DevLand, então até uma sessão aberta antes da skill faz o certo.
- **Rodar o projeto pela prévia:** a janela da prévia ao vivo tem a pasta do projeto e "Rodar o projeto": o DevLand sobe o `npm run dev` (ou start/serve/preview) em segundo plano, acha a porta pela saída e abre a prévia; "Parar" encerra o servidor e os processos filhos.
- **Plugins no topo (PC):** botão próprio para a loja de plugins do Claude Code, para quem administra.
- **Aviso de entrega leva à conversa:** tocar em "fulano entregou" abre a conversa com o agente (sessão já encerrada abre a entrega).
- **O agente abre a prévia:** peça "abre o preview" e o agente sobe o servidor e abre a prévia ao vivo no DevLand, já na porta certa (skill `devland-preview` no plugin do DevLand e rota `POST /api/preview/open`, só pelo próprio computador). No Cloud o plugin se atualiza sozinho ao iniciar.
- **PC: Conversas e prévia lado a lado:** botão Conversas no topo (antes só existia na barra de baixo do celular); com a conversa aberta, a prévia ao vivo fica à esquerda dela, alta, e não fecha mais ao clicar na conversa (Esc ou o X fecham).
- **Terminal e conversas sem mensagens (Cloud):** o serviço de segundo plano do Claude Code grava a conversa na pasta da conta com que foi iniciado, e uma sessão da Conta B ficava procurada em `.claude-2` enquanto estava em `.claude`. O servidor agora procura a mesma sessão nas pastas das outras contas.
- **Colar imagem:** colar um print ou uma foto no Pedido do Novo agente, ou na caixa de mensagem de um agente (Cloud), vira anexo, como pelo botão Anexar.
- **Novo agente (Cloud):** a raiz `/workspace` não aparece mais como projeto na lista de pastas (ela só guarda os projetos clonados).
- **Loja de plugins do Claude Code:** em Configurações › Plugins do Claude Code (admin ou o próprio computador), busca no catálogo dos marketplaces configurados e instala ou remove com um toque, em todas as contas do Claude. Só instala o que está no catálogo, e a janela avisa que plugin roda código no servidor.
- **Verificação em duas etapas (Cloud):** em Configurações, "Ativar" mostra a chave e um link que abre o app autenticador (no iPhone, o app Senhas); depois de confirmar com um código, o login pede o código de 6 dígitos após a senha. Vêm 8 códigos de reserva de uso único, para quem perder o celular. Desativar pede um código.
- **Agentes agendados:** no Novo agente, "Repetir em dias e horário" agenda o pedido (ex.: revisar os PRs de segunda a sexta às 9h, no seu fuso); o agente abre sozinho na hora, pelo mesmo caminho do Novo agente. Os agendados aparecem embaixo, com Pausar e Apagar.
- **Ditado pelo servidor no Cloud:** com `OPENAI_API_KEY` definida, o áudio gravado no celular é transcrito pela API da OpenAI (Whisper), no lugar do reconhecimento de voz do iPhone, que trava no app da tela de início. O log de início diz qual motor de ditado está ligado.
- **Responder pela notificação:** no Android e no computador, a notificação de pedido de permissão traz Permitir e Negar, que respondem ali mesmo; no iPhone (que não mostra botões), tocar abre o DevLand já no agente. No Cloud, com um celular inscrito nas notificações, o pedido espera a resposta mesmo com o app fechado.
- **Alerta de uso do plano:** aviso no escritório e notificação quando uma conta passa de 80% e de 95% da sessão de 5 horas ou do limite da semana (uma vez por janela).
- **Revisão no PC e no celular:** a janela Contas, num servidor sem conexão de contas pela web, mostra um aviso em vez de carregar o escritório dentro dela; Usuários não deixa remover nem rebaixar a própria conta por engano; "Sair" e o aviso de login falam em e-mail e senha (o login é por e-mail).
- **Novo agente (celular):** o cabeçalho com o X fica no topo enquanto a lista rola, e a ajuda não cita mais a pasta antiga `~/.habblaud`.
- **Caixa de mensagem (celular):** anexo, microfone e Enviar com o mesmo tamanho e alinhados; gravando, o microfone fica vermelho pulsando, e o segundo toque sempre para a gravação (no iPhone ela às vezes ficava presa). Uma conversa sem mensagens gravadas avisa em vez de ficar em branco, e o servidor registra no log qual transcript leu, para achar a causa.
- **Celular: menus abrem abaixo do topo:** Novo agente, Entregas, Histórico e a prévia começavam atrás da barra de status no app da tela de início; agora começam logo abaixo do topo.
- **iPhone (app da tela de início): barra de baixo no fim da tela:** o layout segue o do wsat (topo com a área segura, camadas fixas em tela cheia, documento com altura de tela, sem travas de rolagem nem ajustes pela área visível). Antes, com o corpo da página vazio, o iOS deixava a área do app 62 pt mais curta que a tela: topo cortado atrás da barra de status e uma faixa morta embaixo da barra de baixo. Barra de status translúcida: quem já adicionou o ícone precisa removê-lo e adicionar de novo.
- **Sem o popup "Você está na lista de espera"** (nem os outros avisos de lançamento do Habblaud World) por cima do escritório.
- **iPhone: o app segue a área visível da tela:** nas telas de toque as camadas do app (mapa, barras e painéis) acompanham o `visualViewport` (posição e altura reais da janela), em vez de ficarem presas a uma janela que o iOS desloca. Em Configurações › Sobre há o botão "Diagnóstico da tela", que mostra os números (janela, área visível, rolagem, áreas seguras, versão do iOS) para mandar em print se o app ainda sair do lugar.
- **iPhone: o app não "sobe" mais:** a página agora fica presa à tela (`position: fixed`, `overscroll-behavior: none`, altura dinâmica `100dvh`) e uma trava devolve a rolagem a zero quando um campo ganha ou perde o foco, um seletor abre ou o teclado aparece. Antes o Safari deslocava o app para cima e deixava um vazio embaixo, com a barra de baixo flutuando.
- **Conversas sem duplicar (celular):** a mesma conversa (conta + sessão) aparece uma vez só, mesmo depois de voltar numa reimplantação, e sessões que terminaram sem fazer nada (sem ferramenta e sem título, sobras de agente automático) saem da lista.
- **Ícone da tela de início com fundo:** os ícones do app (iPhone e Android) agora têm um fundo escuro com brilho verde atrás da logo, em vez de transparente (que o iPhone pintava de preto chapado), mais uma versão "maskable" para o Android. A logo do topo e o favicon seguem sem fundo. Quem já adicionou à tela de início precisa remover e adicionar de novo para o iPhone atualizar o ícone.
- **Sem sala "worktree" avulsa:** uma conversa dentro de um worktree do Claude Code ou do Codex (`projeto/.claude/worktrees/nome`) agora cai na sala do projeto, em todo o servidor (antes só a retomada depois da reimplantação era tratada).
- **Chega de agente novo a cada abertura (Cloud):** o "primeiro agente automático" em `/workspace`, que nascia sempre que o servidor subia com o escritório vazio, agora vem desligado. O escritório vazio mostra "Abrir terminal" e "Conectar contas". Quem quiser o antigo comportamento define `HABBLAUD_AUTO_AGENT=1`.
- **Logo nova, sem fundo:** o planeta com anel e prédio (arte em alta resolução, transparente) substitui a anterior no favicon, nos ícones do app (180, 192 e 512 px), no topo da lateral, na tela de carregamento e no login. O arquivo original fica em `scripts/assets/devland-logo-master.png`; tirei o `image-rendering: pixelated` da logo, que a deixaria serrilhada.
- **Mapa no celular mostra o prédio inteiro:** tirei a aproximação de 25% que cortava as salas das pontas e os rótulos.
- **SMTP reconhece mais nomes de variável:** além de `SMTP_*`, valem `MAIL_*` e `EMAIL_*` (host, usuário, senha, remetente, porta), com ou sem o prefixo `HABBLAUD_`.
- **Placa da recepção com o nome novo:** a placa pixelada do mapa dizia "Habblaud"; agora diz "DevLand" (o gerador `scripts/assets/pixelart.py` ainda desenhava o nome antigo por baixo).
- **Entrada só por e-mail e convite direto por e-mail (Cloud):** a tela de login pede o e-mail (contas antigas, sem e-mail, ainda entram pelo nome até cadastrarem um). Em Usuários o admin preenche e-mail, nome e permissão (Usuário ou Admin) e o convite sai direto para o e-mail da pessoa, sem mostrar link; a conta nasce com esse e-mail e o nome sugerido. Precisa do SMTP configurado; se o envio falhar, o convite é desfeito.
- **Janela de Usuários refeita:** pessoas em cartões (inicial, nome, e-mail, papel, permissões em botões), convite em cartão próprio e janela do tamanho do conteúdo.
- **Corrigido (causa de vários bugs visuais):** o minificador de CSS do build (lightningcss) apagava `backdrop-filter: none`; por isso a barra do topo ficava borrada e o trilho "fixed" da lateral ficava preso à altura dela. O build agora usa o esbuild para o CSS.
- **Agentes depois da reimplantação:** conversas que demoram a voltar não saem mais da lista guardada nos primeiros 5 minutos, e o agente avulso "primeiro agente" não nasce mais quando já havia conversas para retomar.
- **Janelas Contas e Usuários mais enxutas:** no computador a janela é mais estreita e tem a altura do conteúdo (sem o vazio embaixo); sem o título repetido dentro da página; permissões viram botões de marcar (chips) em vez de texto em maiúsculas.
- **X para fechar "O escritório está vazio":** o cartão ganha um X no canto; fechado, só volta quando o escritório tiver agentes e esvaziar de novo.
- **Esqueci a senha por e-mail (Cloud):** a tela de login ganha o link "Esqueci a senha"; a pessoa digita o e-mail, recebe um link que vale 30 minutos e só funciona uma vez, escolhe a senha nova e as sessões abertas caem. A resposta é a mesma exista a conta ou não. O envio usa o SMTP do ambiente (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `SMTP_SECURE`; com o prefixo `HABBLAUD_` também vale), sem dependência nova; sem SMTP o link não aparece.
- **Teste de notificação que explica o resultado:** além do push pelo servidor, mostra um aviso local pelo service worker e diz o que aconteceu (aparelho não assinado, serviço de push recusou com o código X, ou enviado). O contato que o servidor manda ao serviço de push deixou de ser `mailto:habblaud@localhost`, que a Apple e outros serviços recusam: agora usa o domínio do acesso (ou `HABBLAUD_PUSH_SUBJECT`).
- **Login no celular mais limpo:** sem o texto de apresentação, com a chuva de código mais fraca e o cartão opaco, para o formulário ler bem.
- **Novo agente sem anexos no Cloud:** corrigido o erro "não deu para gravar os anexos (ENOENT ... chown)" que aparecia ao começar um agente sem anexar nada.
- **Sem páginas soltas: Contas e Usuários viram janelas do app.** O `/contas` e o `/admin` deixaram de ser páginas à parte (sem as abas Escritório/Contas/Usuários/Configurações): abrem em janelas dentro do escritório, por Configurações (Contas conectadas e Usuários) ou pela barra de baixo. Os endereços antigos redirecionam para o app e abrem a janela certa.
- **Páginas de administração no visual DevLand:** Escritório, Contas, Usuários e Configurações (`/admin`, `/contas`) agora são verde neon sobre preto, como o login e o escritório, e cabem no celular (as abas rolam de lado em vez de estourar a página).
- **Topo sem faixa borrada:** a barra do topo no computador não tem mais fundo nem blur, que cobriam o começo da lateral. O botão "+ Contas" saiu do topo: fica em Configurações › Contas conectadas.
- **Plugins no Cloud novo:** corrigido o erro "Plugin not found in marketplace" que aparecia numa instalação limpa (o servidor deixou de achar a própria pasta depois que o pacote virou `devland`). O prefixo do log agora é `[devland]` e o certificado local do celular se chama "DevLand local CA".
- **Nome DevLand em todo lugar:** textos da tela, notificações, ajuda, mensagens do servidor e dos plugins, manuais e nome do pacote passam a dizer DevLand. O "Habblaud World", as variáveis `HABBLAUD_*`, as pastas em `~/.habblaud` e o nome da imagem no GitHub continuam como estavam, para não quebrar instalações existentes.
- **Salas de projeto com visual DevLand:** piso de tapete escuro (grafite, azul-noite, vinho...) e paredes escuras com um neon diferente por sala (verde, roxo, ciano, âmbar, rosa...); mesas e cadeiras escuras. As decorações de Natal/Halloween agora vêm desligadas por padrão (dá para ligar em Ajustes › Aparência).
- **Mapa sem rua nem carros:** no lugar da rua há um passeio de jardim com trilha de pedra, canteiros floridos, bancos e postes.
- **Mapa no tema DevLand:** os rótulos das salas e dos agentes no mapa usam fonte de terminal, fundo preto e borda verde (o agente selecionado fica verde); vinheta escura nas bordas para destacar as salas; no celular em pé a visão geral aproxima 25% para as salas ficarem legíveis.
- **Botão da lateral como o do WCAM:** uma bolinha com seta presa na borda do trilho/painel (abre e fecha), em vez de um quadrado; o logo na lateral agora é só o planeta, sem fundo nem quadrado em volta (o ícone do app e a aba continuam com o fundo escuro).
- **Marca em duas cores:** `DEV` em verde-neon e `LAND` em branco, com o logo do planeta um pouco maior.
- **Marca integrada à lateral (computador):** recolhida, a lateral vira um trilho fino com o logo, um botão pequeno para expandir e, embaixo, os anéis de uso das contas; aberta, o mesmo bloco vira o cabeçalho da lista de salas (logo + nome + botão de recolher) e os anéis vão para o canto direito. A barra de atividade começa depois do trilho.
- **Computador: tudo flutuante e mínimo.** O topo perde a barra: ficam o logo no canto esquerdo e uma cápsula de ícones (sem textos) no canto direito, mais a ficha de quem precisa de você. O uso vira anéis flutuantes com a letra da conta na borda direita, embaixo dos ícones (saem da frente quando a gaveta do agente abre) (sem texto nem porcentagem); ao passar o mouse abre a dica com nome, plano, números e reinício.
- **Contas como mostradores circulares:** cada conta é uma cápsula com anel duplo (fora = sessão de 5 h, dentro = semana; verde, âmbar ou vermelho conforme o uso), a letra no centro, o nome e uma linha `5H 41% · SEM 21%` (o reinício e o e-mail ficam na dica). As ferramentas do topo ficam em duas cápsulas (câmera e painéis).
- **Topo com ferramentas legendadas:** ícones verdes com o nome embaixo (Visão, Menos, Mais, Novo, Feed, Ajustes, Ajuda), estado ligado em destaque e brilho; no celular ficam só os ícones. O favicon agora é só o planeta com o anel azul, sem fundo.
- **Logo do DevLand:** planeta em pixel art (oceanos, continentes, luz de um lado) com anel orbital, lua e estrelas, no topo, no login, no ícone do app e na aba (`scripts/brand-logo.py` gera os PNGs).
- **Nova marca "DevLand"** no logotipo (texto `DEVLAND_` em terminal), no título da aba, no app da Tela de Início e nas telas de entrada (`shared/brand.ts` é o único lugar para trocar). O Habblaud World e o código interno mantêm o nome original.
- **Botões, avisos, atividade e janela de Contas no tema hacker:** botões de terminal em caixa-alta que enchem de verde; avisos como cartões de log com etiqueta do nível (`alerta`, `ok`, `aviso`, `info`) e brilho na cor dele; atividade em linhas de log `[hora]`; Contas com barra de terminal.
- **Agentes por função:** cada agente principal tem uma função (front-end, back-end, testes, DevOps, revisão, design),
  escolhida em **Novo agente** (campo Função) ou deduzida dos arquivos que ele mexe e do nome do projeto. A função
  aparece como ficha neon (ícone e cor próprios) no personagem do mapa, na lateral, no cartão do agente e nas
  Conversas, e a lateral filtra por função.
- **Prévia ao vivo do site:** o botão de navegador na barra do topo abre uma janela com o site do projeto (detecta
  servidores de desenvolvimento nas portas comuns ou você digita a porta), recarrega sozinha quando um agente altera um
  arquivo e tem modo "celular". Passa por um proxy autenticado do servidor (só `127.0.0.1`, só leitura, mesma trava do
  terminal, endereço com token que expira, iframe em sandbox e sem repassar cookies); no Cloud exige a permissão
  "terminal". Funciona melhor com sites estáticos, renderizados no servidor e Vite; formulários com POST e o
  WebSocket do HMR não passam.

- **Sons diferentes por tipo de aviso:** alarme (precisa de você), arpejo (concluiu), grave (aviso) e pingo
  (informação); em Ajustes › Sons há botões para ouvir cada um.
- **Layout hacker:** topo em três zonas (marca | métricas num bloco só com número grande e divisórias | contas em etiquetas compactas com faixa colorida e ferramentas soltas), com linha de varredura; lateral como árvore de
  arquivos (`~/escritório`, `/sala`, `├─ agente`); cada grupo dos ajustes é uma janela de terminal e os interruptores
  viram `ON`/`OFF`.
- **Tema hacker em toda a interface:** verde-neon sobre preto (o mapa do escritório mantém as cores originais), fonte monoespaçada, títulos com `>` e rótulos com `$`,
  bordas com brilho, botão principal em verde e varredura de monitor antigo. Combina com a tela de login.
- **Habblaud Cloud: login por e-mail.** Criar o admin e aceitar convite pedem e-mail; o login aceita e-mail ou usuário
  (contas antigas continuam entrando pelo usuário e definem o e-mail em Ajustes › Perfil). O e-mail é único e aparece na
  lista de usuários. As telas de criar admin e convite usam a mesma moldura hacker do login.
- **Tela de login no estilo "terminal hacker":** chuva de código ao fundo, terminal que digita os agentes, cartão com
  barra de janela, agentes em pixel art andando embaixo, olho para ver a senha e erro que balança. No celular o cartão
  vira uma folha até a borda de baixo. A moldura (`server/http/auth-shell.ts`) serve também às próximas telas.
- **Habblaud Cloud: uso de toda conta conectada, mesmo sem sessão aberta.** A cada 3 min o servidor consulta o uso
  com o login da conta (somente leitura; token vencido fica sem números até uma sessão renová-lo).
- **Habblaud Cloud: escolher a conta no "Novo agente"** ("Automática" usa a de mais folga) e **anexar fotos e arquivos
  nas Conversas**, mais um microfone que dita pelo navegador (iPhone/Chrome) quando o servidor não tem Whisper.
  Os anexos agora são gravados na casa do usuário dos agentes, para o Claude conseguir ler.
- **Habblaud Cloud: vários usuários com login.** Com `HABBLAUD_CLOUD=1` (ou `docker-compose.cloud.yml`), a porta 4748
  vira um login para várias pessoas, pronto para ficar atrás de um proxy com HTTPS. O primeiro acesso cria o admin
  com o código de instalação que sai no log; depois, convites com papel (admin ou usuário) e permissões por pessoa, em
  **Configurações › Usuários**. Todos veem o mesmo escritório. A 4747, sem login, não é publicada.
- **O login não cai enquanto você usa.** A sessão da porta com login (celular e Cloud) se renova sozinha a cada dia
  de uso, em vez de vencer 30 dias depois de entrar.
- **Habblaud Cloud: o container é a máquina de desenvolvimento.** A imagem do Cloud (`Dockerfile.cloud`) traz `git`,
  o Claude Code e o Codex; o terminal interativo e o Novo agente funcionam pelo navegador, com login, para quem tem a
  permissão de terminal. Os agentes rodam com um usuário do Linux separado, sem acesso aos dados de login.
- **Habblaud Cloud: conectar contas pela web.** Em **+ Contas**, o admin conecta contas do Claude, do Codex e do
  GitHub sem abrir terminal: a página mostra o link de login (e o código, quando há). Com o GitHub conectado, dá para
  clonar os repositórios em `/workspace` e os agentes fazem `git push` com essa conta. No topo, as contas sem dados de
  uso dão lugar ao botão **+ Contas**; com o escritório vazio, **Abrir terminal** começa o primeiro agente.

- **Habblaud Cloud: páginas Contas e Usuários com abas.** Escritório, Contas, Usuários e Configurações ficam numa barra
  de abas (Configurações abre o painel no escritório). Em Contas, cada serviço virou um cartão com o estado
  (Conectado / Não conectado), o Claude ganhou "Adicionar outra conta", o código do Codex e do GitHub tem botão
  Copiar e a mensagem velha de "Conta conectada." não fica mais sobrando embaixo do botão.

- **Habblaud Cloud: Novo agente em pasta clonada funciona direto.** A pasta escolhida já entra como confiável para o
  Claude Code (antes dava "a pasta ainda não é confiável" e tentava abrir o app, que não existe no servidor), e os
  projetos clonados em `/workspace` aparecem como escolhas na lista de pastas. Em Contas, os repositórios do GitHub
  viraram cartões com busca.

- **Habblaud Cloud: Contas abre numa janela dentro do escritório.** **+ Contas** e **Conectar contas** mostram a mesma
  página como um modal, sem trocar de aba; Ctrl/Cmd+clique ainda abre a página inteira.

- **Habblaud Cloud: celular e terminal de agente sem conversa.** Contas e Usuários se ajustam à tela do celular (a
  janela de Contas ocupa a tela toda). Abrir o terminal de um agente que ainda não tem conversa gravada agora explica o
  motivo (antes dizia que só funcionava no acesso local) e o servidor registra no log.

- **Notificação do navegador quando o agente termina.** Com **Configurações › Notificações do navegador** ligado, a aba
  em segundo plano agora também avisa "concluiu" (e o fim de tarefas em segundo plano), além do "precisa de você".

- **Celular: terminal e barra de uso sem sobreposição.** No terminal de um agente, o cabeçalho passa a ter duas linhas
  ("Assumir daqui" e "Encerrar" ocupam a de baixo, em vez de espremer o nome), o botão de copiar fica só com o ícone numa
  coluna própria (antes cobria o texto) e os cartões de uso do topo não encolhem mais por cima uns dos outros.

- **Habblaud Cloud: atualizar por dentro do app.** O Habblaud agora sabe a versão da imagem em uso e confere as tags
  novas no GHCR: aparece o selo "Nova versão" e, em **Configurações › Sobre**, o botão **Atualizar agora** (só admin)
  pede ao Velix para reimplantar, e a página recarrega quando o app volta. Para o botão aparecer, crie um token de API do
  Velix (Configurações › Assistentes de IA, escopo escrita) e defina no projeto `HABBLAUD_VELIX_URL`
  (ex.: `https://velix.suaempresa.com`), `HABBLAUD_VELIX_TOKEN` e `HABBLAUD_VELIX_PROJECT` (id, slug ou nome). Sem elas,
  só avisa.
- **Celular: barra lateral em tela cheia.** No celular a barra lateral usa a largura toda (sobrava uma faixa do mapa
  ao lado) e o "+ Contas" ficou menor para a barra do topo caber melhor.
- **Terminal de agente recém-criado abre sozinho.** Um agente novo ainda não tem conversa gravada; o terminal tenta de
  novo a cada 2 s por até 30 s em vez de pedir para clicar em "Tentar de novo".

- **Celular: barra de navegação embaixo.** Até 600 px de largura, uma barra fixa na parte de baixo leva ao
  **Escritório** (volta ao mapa), **Agentes** (painel lateral, com o número de quem precisa de você), **Novo** agente e
  **Ajustes**. O painel lateral, a gaveta do agente, o feed e os avisos sobem acima dela.

- **Habblaud Cloud: aba Contas e perfil.** No celular, a barra de baixo ganha a aba **Contas** (no lugar do "+ Contas" do
  topo), e **Configurações** mostra o **Perfil** (quem está logado) e o atalho **Contas conectadas**.

- **Contas no celular como folha de baixo.** A janela de Contas sobe de baixo com largura total, alça e cantos
  arredondados; cada serviço é um cartão com ícone, nome e estado (verde quando conectado).

- **Habblaud Cloud: uso das contas.** O servidor instala sozinho o captador de uso no Claude Code de cada conta (ao subir
  e ao conectar uma conta nova), para os cartões de 5 h e semana aparecerem depois da primeira sessão interativa.

- **Habblaud Cloud: mensagens e permissões pelo escritório.** O servidor instala sozinho, em cada conta do Claude Code, os
  plugins `habblaud-mensagens` e `habblaud-permissoes` (ao subir e ao conectar uma conta), então "Mandar mensagem" e responder
  pedidos de permissão funcionam nas sessões novas. O terminal de agente ganhou o botão **Nova sessão**, e no celular o topo
  não repete o que a barra de baixo já tem.

- **Habblaud Cloud: ligar ao Velix pela tela de Ajustes.** Em **Ajustes › Sobre**, o admin cola o endereço do Velix, um
  token de API e o projeto (o servidor guarda em `<dados>/velix.json`, e o token nunca volta para a página); com isso o
  botão **Atualizar agora** aparece quando sai versão nova, sem editar variáveis do Velix. No Cloud, as instruções de
  `git pull` deixam de aparecer.
- **Ajustes no celular redesenhados.** O menu vira uma folha cheia (acima da barra de baixo, com rolagem por dentro),
  com seções em cartões, cabeçalho fixo, fundo sólido e linhas maiores para tocar.

- **Habblaud Cloud: os agentes voltam depois de reimplantar.** O servidor guarda quem estava ativo (conta, sessão e pasta) e,
  ao subir, retoma cada conversa com `claude --resume` (até 6), em vez de os personagens sumirem e você ter de criar
  agentes novos. Quem foi encerrado de propósito não volta.

- **Habblaud Cloud: atualizar sozinho.** Em **Ajustes › Sobre** o admin liga "Atualizar sozinho quando sair versão nova" e
  escolhe a janela: de madrugada (2h às 5h, no fuso dele) ou a qualquer hora. O Habblaud confere as versões a cada hora e,
  dentro da janela, pede ao Velix para reimplantar (uma vez por tentativa, com pausa de 1 h se falhar). Depende da conexão com
  o Velix já configurada ali; as conversas abertas voltam sozinhas depois do reinício.

- **Celular: o que cada agente faz aparece no mapa.** Na primeira visita em tela de celular, os balões de atividade vêm em
  "Todos" (antes só as atividades importantes), porque os personagens são pequenos. Quem já tinha preferências guardadas
  mantém as suas (Ajustes › Escritório › Balões de atividade).

- **Habblaud Cloud: atualização nativa, sem Velix.** O workflow publica o código de cada versão como um pacote público no GHCR
  (`dist-cloud-v…`); o botão **Atualizar** (e o "atualizar sozinho") baixa esse pacote, confere o sha256 e as dependências,
  guarda em `/data/app` e reinicia: o container passa a rodar o código novo, e volta sozinho à imagem se ele não ficar de pé
  em 1 minuto. Se a versão muda as dependências, o app avisa que precisa de imagem nova (aí vale o Velix, pelo formulário que
  aparece em Ajustes › Sobre).
- **Terminal do agente: a conversa aparece mesmo quando o fim do arquivo é só uma linha enorme** (a leitura inicial amplia a
  janela até achar mensagens), e no celular o campo de mensagem usa o texto curto.

- **Conversas: os agentes como num app de mensagens.** A aba **Conversas** da barra de baixo (celular; no computador abre ao lado)
  lista os agentes como conversas (foto, projeto, o que estão fazendo, quando) e, ao tocar, abre o histórico em balões: o que
  você pediu à direita, a resposta do agente à esquerda (com formatação), avisos no meio e as ferramentas em linhas discretas,
  com a caixa de resposta embaixo. Sem abrir gaveta nem terminal.

- **Habblaud Cloud: o escritório abre funcionando.** Se ao subir não houver agente para retomar, o servidor abre sozinho um
  primeiro agente em `/workspace` (com uma conta do Claude conectada), em vez de mostrar "O escritório está vazio" e pedir para
  clicar em Abrir terminal. `HABBLAUD_AUTO_AGENT=0` desliga.

- **Celular: o terminal interativo do Claude ocupa a tela toda.** Ele ficava por baixo da barra do topo (o cabeçalho sumia);
  agora cobre as barras, como o terminal da conversa.

- **Habblaud Cloud: conversas novas vão para a conta com mais folga.** Novo, Nova sessão e o primeiro agente escolhem sozinhos a
  conta conectada com menos uso (a pior entre 5 h e semana); uma conversa em andamento fica na conta dela. O mod de uso também é
  instalado em cada conta, para o uso ao vivo se atualizar a cada turno, e os agentes só são reabertos depois de os plugins
  estarem instalados (antes, o plugin de mensagens podia não carregar). O aviso de mensagens ficou claro no Cloud, sem `npm run`.

- **Cloud: a segunda conta do Claude aparece no topo.** Uma conta conectada aparecia só depois de ter números de uso; agora
  todas as contas do Claude conectadas têm o seu cartão, e os números chegam quando uma conversa dela trabalha.

- **Notificações push de verdade (iPhone e computador).** Em **Ajustes › Avisos**, ligar "Notificações do navegador" assina o
  aparelho no push do servidor (chaves VAPID e criptografia RFC 8291, sem dependência nova): quando um agente termina ou
  precisa de você, o aviso chega mesmo com o Habblaud fechado. No iPhone é preciso adicionar o Habblaud à Tela de Início e abrir
  por lá (iOS 16.4 ou mais novo). Há um botão **Enviar teste**.

- **Habblaud Cloud: versão nova avisada pelo Velix.** A imagem do Cloud não consulta mais as releases do projeto
  original; a versão nova aparece no projeto do Velix ("Atualizar para ...").

### Corrigido

- **Fundo do trilho da lateral cortado (só atrás do logo):** o fundo virou um elemento próprio preso à tela, de cima a baixo, independente do painel do topo.
- **Marca cortada na lateral em janelas menores:** até ~1040 px de largura, regras antigas escondiam o nome ou o punham por cima do logo; agora o trilho recolhido mostra o logo, a bolinha e os anéis com fundo de cima a baixo, e aberto mostra o logo e `DEVLAND_` lado a lado em qualquer largura.
- **Bolinha da lateral recolhida espremida:** uma regra antiga a esticava para 48 px de altura; agora é redonda (26 px), entre o logo e os anéis de uso, que ganharam mais espaço.
- **Revisão visual:** avisos de alerta com fundo sólido (o texto de trás aparecia); no celular um aviso por vez e nenhum por cima da caixa de mensagem dentro de uma conversa; a função do agente nas Conversas virou etiqueta pequena (ocupava a largura toda); a barra de baixo acende Ajustes quando os ajustes estão abertos; a Prévia ao vivo não cobre mais o trilho da esquerda.
- **Atualização nativa não encontrava o pacote da versão nova (404):** a imagem principal era publicada antes do pacote `dist-`, e o servidor via a versão nova antes de o pacote existir. Agora o pacote sai primeiro.
- **Celular: topo mínimo.** Uma linha fina de 48 px com o logo, os mostradores de uso (só os anéis) e o aviso de quem precisa de você; as ferramentas ficam na barra de baixo e o mapa ganha a tela. Também corrige a primeira linha dos agentes na lateral, que sobrepunha o papel e a função.
- **Atualização automática checa as versões novas a cada 30 min** (antes, a cada 6 h; quem estava na frente de uma sequência de versões demorava a receber).
- **Estilos do seletor de conta no "Novo agente" e dos anexos da caixa de mensagem não eram carregados** (estavam num
  arquivo que nenhuma página importava); agora estão em `ui/styles.css`.
- **Habblaud Cloud, segurança:** o freio de tentativas de login agora é por cliente (quem erra a senha não trava mais o
  dono da conta; há um freio global folgado contra troca de endereço); toda resposta leva HSTS, Permissions-Policy,
  proteção contra ser embutido por outro site e COOP; o nome do repositório a clonar não aceita começar com "-" nem
  ter "..".
- **Habblaud Cloud: agentes retomados não criam mais sala "worktree" nem se duplicam.** A conversa que estava num
  worktree volta para a pasta do projeto, e a mesma conversa só é retomada uma vez.
- **Habblaud Cloud: "Ativar" numa conta sem uso abre as Contas** (antes abria a ajuda com comandos `npm` que não
  servem no Cloud).
- **Habblaud Cloud: "Ver demonstração" voltou a funcionar para o admin** (antes caía em "não liberado no acesso
  remoto").

## [1.0.3] - 2026-10-16

### Corrigido

- **Cidade: “Responder” e “Mostrar no escritório” nos avisos voltam ao escritório e abrem o pedido do agente.** Com
  a cidade aberta, o clique no aviso de um pedido ou pergunta (e na notificação do navegador, no chip de pedidos da
  barra e nas Entregas) não fazia nada visível: o agente era escolhido atrás da cidade. Agora a cidade fecha, a
  gaveta abre no agente e o cartão do pedido recebe o foco.

## [1.0.2] - 2026-10-16

### Corrigido

- **Cidade: entrar e curtir voltaram a funcionar depois de deixar a aba em segundo plano.** Depois de meio minuto com
  o Habblaud em outra aba ou janela, o personagem parava de mandar a posição ao Habblaud World: andava na tela, mas
  "Entrar" e curtir diziam para chegar mais perto da porta.

## [1.0.1] - 2026-10-16

### Corrigido

- **Cidade: as teclas voltaram a andar.** Na 1.0.0, com os popups de lançamento e a janela do Habblaud World na
  página, WASD, as setas e os atalhos do escritório paravam de responder mesmo com tudo fechado: um `<dialog>`
  fechado continua na página e era tomado por um modal aberto. Só os diálogos abertos contam agora.

## [1.0.0] - 2026-10-16

Por que 1.0: o escritório (salas, personagens, subagentes, uso por conta, terminal, timelapse, celular com login) está
estável há várias versões, e o Habblaud World chega inteiro: conta, personagem, prédio, cidade, visitas e o social
leve. Para atualizar: `git pull` e `npm run docker:up`.

### Habblaud World

A cidade online do Habblaud está no ar: cada Habblaud vira um prédio, aceso ao vivo enquanto os agentes trabalham, e
cada pessoa passeia pela cidade com um personagem. **Vem ligado por padrão**, apontando para `server.habblaud.com`;
**nada sai do computador até você criar a conta** e entrar, e `HABBLAUD_WORLD=0` desliga tudo (esconde até as
rotas). O acesso é liberado por lista de espera. O que pode sair e o que nunca sai está em
[`docs/world/privacidade.md`](docs/world/privacidade.md); o README tem a seção **Habblaud World** completa, nos quatro
idiomas.

- **Configurar e testar:** sem `HABBLAUD_WORLD_URL`, o servidor oficial (`https://server.habblaud.com`; o `npm run
  docker:up` e o log do servidor dizem "(padrão)"); definida, vale a definida (só `https://` ou `wss://`; recusada, o
  World fica desligado, com o motivo no log). `HABBLAUD_WORLD=0` desliga tudo, e `HABBLAUD_WORLD_DEV=1` aceita um
  servidor do mundo local sem TLS em `http://127.0.0.1:<porta>` (o `npm run dev` já aceita) ou, de dentro do Docker, em
  `http://host.docker.internal:<porta>`. O `docker-compose.yml` repassa as três variáveis e liga `host.docker.internal`
  ao host (`extra_hosts` com `host-gateway`, inofensivo no macOS), e o `npm run docker:up` termina dizendo se o World
  está ligado e para qual servidor. O build grava `dist/build.json` com o commit e se a cópia estava modificada (vai na
  primeira mensagem da conexão do prédio).
- **Janela própria:** o Habblaud World tem um botão só dele na barra do topo (o ícone de cidade, ao lado de
  Configurações; só aparece com o servidor do mundo configurado) e abre num modal só dele, fora das Configurações: o
  prédio em pixels, o estado da conta no cabeçalho e tudo o que segue num corpo rolável. O chip "no mundo" ao lado da
  versão, os popups de lançamento e o aviso "Enquanto você estava fora" abrem a mesma janela, na tela certa.
- **Conta:** na janela do Habblaud World. **Criar conta** (e-mail e senha de 12
  caracteres ou mais, o resumo do que sai e do que nunca sai do computador, a linha dos dados verdadeiros e o aceite
  obrigatório dos Termos de Uso e da Política de Privacidade; o desafio anti-robô é resolvido pelo próprio Habblaud) ou
  **Já tenho conta**; código de 6 dígitos com reenvio; **Esqueci a senha**; **Dispositivos** (até 3, com revogar) e
  sair. Na lista de espera, só o aviso, sem posição nem previsão, e o Habblaud aberto confere sozinho a cada 30 minutos
  se o acesso foi liberado. Tudo só pelo próprio computador: nunca pela porta do celular, e o que age pela conta só com
  o acesso local (a trava do terminal). O token do dispositivo fica em `~/.habblaud/world.json` (permissão 600; no
  Docker, no volume `/data`) e nunca vai ao navegador, ao snapshot, aos logs nem à URL.
- **Nome de jogador escolhido no cadastro (fica reservado na lista de espera):** o cadastro pede o nome de jogador
  (3 a 20 caracteres, único no mundo) junto com o e-mail e a senha, conferido na hora e, se já estiver em uso, com o
  aviso no próprio campo. Ele fica reservado para a conta enquanto espera na lista (a tela da espera mostra "Seu nome
  de jogador: X (reservado)") e vira o nome do personagem, que nasce com ele sem pedir o nome de novo (dá para trocar
  depois, uma vez a cada 30 dias); contas antigas, sem reserva, seguem escolhendo o nome ao criar o personagem.
  `docs/world/privacidade.md` passa a dizer que o servidor do mundo guarda, além do país, o IP do cadastro e o do
  último login com senha, para auditoria (só a administração vê; apagados com a conta; incluídos em "Baixar meus
  dados"), e nenhum outro.
- **Popups de lançamento:** três avisos em janela modal, por cima do escritório (e de Configurações). **Novidade:
  Habblaud World**, para quem ainda não tem conta, com o botão **Criar conta**: "Agora não" o traz de volta em 3 dias
  (no máximo 3 vezes), "Não mostrar de novo" encerra e, com a conta criada, ele não volta. **Você está na lista de
  espera**, logo depois do cadastro (ou ao abrir a página já na espera), uma vez por navegador. **Acesso liberado!**,
  quando chega a sua vez e o personagem ainda não existe, com **Criar personagem** levando direto à tela dele. Nenhum
  deles aparece pela porta do celular, no timelapse ou no modo demonstração.
- **Personagem:** nome de jogador, dica visual, o mesmo editor de aparência da gaveta do agente, 2 ou 3 traços de
  personalidade (os que não combinam ficam desabilitados) e uma frase de apresentação da lista; dá para criar ainda na
  lista de espera. Se a moderação trocar o nome, a seção pede um nome novo, que entra sem esperar os 30 dias.
- **Visibilidade do prédio:** ao vivo ou discreto, fechado a visitas, esconder o país, tokens (só em faixas), placar,
  compactações e **Avisar quando baterem na porta** (desligado por padrão).
- **Conta e dados** (nova tela da janela do Habblaud World): o interruptor **Avisar por e-mail antes de retirar
  meu prédio por inatividade**; **Baixar meus dados**, que salva `habblaud-world-dados.json` com o que o mundo guarda da
  conta (uma vez por dia); e **Excluir conta** em três etapas: o que some e quando (o prédio e o perfil na hora; a
  conta, os likes, os bloqueios, as denúncias feitas e os dispositivos do banco em 7 dias; dos backups, em até 30), a
  confirmação, que manda um código ao e-mail, e o código. Com a conta excluída (daqui ou de outro computador), a conexão
  do prédio fecha e o `world.json` some deste computador; a seção avisa que a conta foi excluída.
- **Seu prédio no mundo:** com o acesso liberado e o personagem criado, o cartão **Seu prédio** mostra se o prédio está
  conectado, reconectando, pausado ou fora do mundo (ou se ainda falta o personagem), quantos andares e agentes ele
  tem, quando saiu a última remessa e, se o mundo recusar uma remessa, o motivo. Quando o servidor do mundo para o
  prédio, o cartão diz por quê: **Atualize o Habblaud** (versão antiga), **Conectado em outro computador** (com
  **Trazer para este computador**), conta suspensa ou banida (com **Recorrer por e-mail**, que abre um e-mail para
  privacidade@habblaud.com com o id da conta no assunto) ou conta excluída. Um prédio marcado como **não verificado**
  mostra o selo e **Contestar por e-mail**, e o mundo em manutenção aparece como **Em manutenção** (o Habblaud tenta de
  novo sozinho, com espera). **Pausar** interrompe o envio na hora e apaga o prédio, guardando o lote; **Retomar**
  acende de novo. **Sair do mundo** (em dois cliques, com a diferença para a pausa ao lado) retira o prédio na hora e
  libera o lote; a conta e o personagem continuam, e **Voltar ao mundo** cria um prédio novo, em outro lote (sair em
  outro computador também vale aqui). **Ver o que foi enviado** abre o JSON exato da última remessa, com o horário, o
  tamanho em bytes, a resposta do mundo (com os bytes que ele contou) e um botão para copiar: é tudo o que saiu do
  computador. O tema escolhido em **Aparência › Tema do escritório** também vale para o prédio (e o tema guardado para o
  prédio vale para o escritório), e a barra do topo ganha o selo "🏙️ no mundo" / "⏸ pausado" / "⚠️ parado", que abre
  a seção (some na barra apertada e no celular).
- **O prédio sobe ao mundo:** com a conta liberada e o personagem criado, o Habblaud abre uma conexão (WebSocket) com o
  servidor do mundo e manda o prédio ao vivo: um andar por sala com alguém presente e, por agente, só um id aleatório,
  principal ou subagente, a ferramenta, o status, um nome sorteado e a aparência; mais o tema, as tarefas concluídas no
  dia em faixa, os tokens do prédio arredondados (desligável) e, se você ligar, as compactações. Os ids dos andares e
  dos agentes são aleatórios e trocam a cada 24 h (±6 h); caminhos, nomes de sala, títulos, atividades, modelo, branch,
  conta e nomes editados nunca saem. Manda ao mudar (no máximo uma vez a cada 5 s), reconecta sozinho com espera
  crescente (2 s a 60 s, também na manutenção do mundo) e para quando o servidor pede (conta suspensa, banida ou
  excluída, versão antiga, conectada em outro lugar). Agentes do modo demonstração nunca sobem. As tarefas e as
  compactações são contadas também com o prédio pausado ou sem conexão, e vão na remessa seguinte.
- **A cidade (botão Mundo):** com a cena disponível (`meta.world.scene.available`), o botão **Mundo** ao lado do
  Timelapse troca o escritório pela cidade do Habblaud World, em pixel art 3/4 no mesmo estilo: quarteirões de 6 lotes
  com calçada, meio-fio, postes, árvores, faixas de pedestres e a praça central com a fonte, os bancos e o totem; lotes
  vazios viram jardins (parque, lago, pomar, café). Cada prédio tem a altura dos projetos abertos (até 12 andares
  desenhados, com placa "+N" acima disso), janelas acesas na proporção dos agentes trabalhando e piscando em âmbar as de
  quem espera, o tema do dono (abóboras, teias e morcegos no Halloween; neve, luzes, festão e árvore no Natal), tudo
  apagado com a tabuleta "Fechado" quando o prédio está fora, cor e acabamento pela semente do lote e a placa com a
  bandeira, o nome do dono e os ❤️ likes. A fileira de baixo de cada quarteirão mostra a fachada com a vitrine e a
  porta; a de cima, com a porta virada para o norte, mostra o telhado com a marquise da entrada e os fundos. À noite os
  postes e as janelas acendem. Anda com setas/WASD (Shift corre) ou clicando (o A* do escritório); a câmera segue, com o
  zoom de sempre e afastando até ver uns 200 prédios; perto de uma porta aparece **Entrar (E)** (veja "Visitar um
  prédio", abaixo). Passar o mouse num prédio abre o cartão (dono, país, estado, andares até "24+", agentes trabalhando,
  esperando e à toa ou "modo discreto", likes, "no mundo desde"); clicar num jogador abre o perfil (personagem, país,
  traços, frase, prédio e likes recebidos). Os outros jogadores andam suaves, um pouco atrás, no ritmo em que as
  posições chegam (5 por segundo para os 20 mais perto, 2,5 para os outros), com o nome em cima; quem para em cima de um
  banco aparece sentado (você também), e ausente o seu personagem fica parado onde está. O minimapa no canto mostra os
  quarteirões em volta, mais acesos quanto mais prédios ligados, e leva a câmera até onde você clicar. Esc ou
  **Escritório** voltam, e reabrir a cidade volta exatamente onde você estava (o personagem, a câmera e o zoom, sem
  piscar); Configurações continua aberta na cidade, e o escritório para de desenhar enquanto isso. A cena é carregada só
  quando abre. **Pausado ou fora do mundo, seu prédio fica apagado, mas você pode andar pela cidade**: com a cena
  aberta, a conexão leva só a primeira mensagem, o sinal de vida e os comandos da cena, nunca o pacote do prédio, e
  fecha junto com a cena. Conta banida, suspensa ou excluída (ou o prédio parado por versão antiga ou por outro
  computador): o botão Mundo some; ele também só aparece pela página do próprio computador (nunca pela porta do celular
  nem sem o acesso só local).
- **A cidade pelo servidor local:** com a cena aberta, o Habblaud pede ao servidor do mundo o pedaço da cidade em volta
  do seu personagem (`view`) pela mesma conexão do prédio e repassa ao navegador por `GET /api/world/stream` (SSE: o
  estado inteiro ao abrir, depois cada mudança na ordem); fechada a cena, avisa (`view.off`) e nada mais desce. Prédios
  por chunk com revisão (um salto pede a área de novo), jogadores por perto, minimapa e a sua posição ficam só em
  memória. Os comandos do personagem (`POST /api/world/cmd`: andar, perfil, entrar e sair de um prédio e os do social
  leve) são conferidos campo a campo, no máximo 5 lotes por segundo e só o último passo de cada lote; no máximo 4 abas
  com a cidade. Só pelo próprio computador e só pela própria página (nunca por outro site). A geometria da cidade
  (lotes, quarteirões, portas, chunks e o que é caminhável) fica em `shared/world/city.ts`, a mesma do servidor do
  mundo. O seu personagem entra na rua na posição que o servidor do mundo validou (na calçada da sua porta ou na praça).
- **Visitar um prédio:** a até 2 tiles da porta de um prédio, **Entrar (E)** leva para dentro: o escritório do dono como
  ele vê o dele, com o tema dele, as salas com os nomes fictícios do dia ("Projeto Ipê", "Projeto Jade"...) e os agentes
  no status de agora (digitando, de mão levantada, de olho no terminal ou à toa, com a vida social simulada no seu
  navegador), mudando na hora a cada pacote do dono. Você entra pelo elevador com o seu personagem e o crachá de
  **visitante** e anda com o teclado ou clicando (sem sentar nas mesas). A faixa do topo diz de quem é o prédio, quantos
  andares e agentes e se está em modo discreto (salas vazias, com a luz acesa) ou apagado (pausado: tudo escuro); o
  painel ao lado lista as salas e os agentes (nome, papel, ferramenta e status; clicar abre um cartão com isso e nada
  mais). Nada do que vem do mundo tem horário, então lá dentro não existe pipoca, teia, cronômetro nem "espera há X".
  **Sair** pelo botão, pelo Esc ou pelo elevador da recepção volta para a calçada em frente à porta. No painel,
  **Curtir** (com o total; de dentro, sem a distância da porta) e **Deixar um carimbo** (um dos 8 carimbos da portaria,
  um por prédio por dia); o quadro de cortiça da recepção mostra o carimbo que você deixou hoje e, no seu próprio
  prédio, os do "Enquanto você estava fora". Prédio fechado a visitas, cheio (20 visitantes), bloqueado ou longe demais
  dá um aviso na tela. Nada que age no escritório existe na visita (nem terminal, gaveta, feed, avisos, pedidos de
  permissão, mensagens, Meu dia, timelapse, editor ou renomear sala): ela roda num mundo à parte, que só fala com
  `/api/world/*`, e nenhum passo seu lá dentro sai do computador. As moedinhas da vida social dos agentes visitados
  ficam numa chave à parte e somem ao sair. **Ver como os outros veem** (no cartão **Seu prédio** e na porta do seu
  prédio) entra no seu próprio prédio. **Para o dono:** o selo do topo ganha "👀 N" e o cartão **Seu prédio**, "N
  visitantes agora" (só a contagem, nunca quem); o primeiro visitante de cada conexão dá o aviso "Alguém entrou no seu
  prédio", desligável em **Habblaud World › Avisar quando alguém visitar**. Pelo servidor local, o
  stream da cena repassa o interior (`building`, `building.patch` com a revisão conferida e `resync {building}` num
  salto) e os visitantes (`visitors`, também em `meta.world.building.visitors`).
- **O social leve, sem nenhum texto livre:** na cidade, **L** (ou o botão ❤️ que aparece perto da porta, até 4 passos)
  curte um prédio, e o coração voa até a placa, cujo contador pula; **G** abre a roda com os 10 cumprimentos (teclas 1–9
  e 0, setas ou toque), para quem acabou de te cumprimentar, quem está no cartão ou quem está mais perto, com balões de
  5 s sobre as cabeças (um não cobre o outro) e "G para responder" quando alguém te cumprimenta; **K** bate na porta de
  quem aceita (até 2 passos). O cartão do jogador ganha **Cumprimentar**, **Bloquear** (em dois cliques: vocês deixam de
  se ver) e **Denunciar** (motivos fixos, "Denúncia enviada"); o do prédio, **Curtir**, **Bater**, o código do prédio e
  o selo "não verificado". No minimapa, **Ir para HB-XXXX** e **Visitar um prédio aleatório**, com um fade enquanto o
  personagem vai até a calçada da porta. Na praça, o termômetro da meta coletiva da semana ("10 mil horas de agentes
  trabalhando") e a placa da prefeitura (os prédios acesos e "a cidade consumiu ≈ X esta semana", só com 10 prédios ou
  mais); batida a meta, 20 s de fogos (às vezes em forma de coração) e, para todos, bandeirinhas com lampadazinhas e o
  enfeite da estação. Nas fachadas, o medidor de tokens do dia ao lado da porta, o letreiro com 5 intensidades pela
  faixa da semana (de apagado a neon com faíscas) e confete quando um prédio termina o turno. No celular, os botões
  ficam no canto, só com os ícones. **No escritório:** o chip da barra ganha "❤️ N hoje"; ao conectar, o cartão
  **Enquanto você estava fora** (visitas, likes e os carimbos deixados na portaria, sem quem) aparece no canto e também
  em **Seu prédio**, com o código do prédio para mandar a um amigo; **Avisar quando baterem na porta** (Visibilidade,
  desligado por padrão) mostra "Alguém bateu na porta do seu prédio"; **Habblaud World › Bloqueados**
  lista quem você bloqueou, com **Desbloquear**. **Pelo servidor local:** `POST /api/world/summary/seen` e
  `/api/world/unblock`, e os comandos `like`, `unlike`, `greet`, `block`, `unblock`, `report`, `stamp`, `teleport`,
  `knock` e `summary.seen` na cena, conferidos campo a campo.
- **Rotas locais** (`/api/world/*`, só pelo próprio computador): a conta (cadastro, código, entrar, sair, reenviar,
  trocar a senha, personagem, visibilidade com o aviso de inatividade opcional, dispositivos); o prédio
  (`POST /api/world/pause` e `/resume`, que param o envio antes de responder; `/leave`, que só responde depois de o
  servidor do mundo retirar o prédio; `/join`, que pede a volta antes de reconectar; `PUT /api/world/theme`, com o
  automático virando o tema do dia; `GET /api/world/last-uplink`, a última remessa guardada em
  `~/.habblaud/world-last-uplink.json`, permissão 600); e a conta e os dados (`POST /api/world/delete-account` e
  `/delete-account/confirm`, que só responde depois de fechar o prédio e apagar o `world.json`; `GET /api/world/export`,
  o JSON da conta como anexo, só pela própria página). Uma retomada que o servidor do mundo não confirmou tenta de novo
  com a espera da reconexão. O status do World e o snapshot (`meta.world.building`) trazem o resumo do prédio:
  conectado, pausado, fora do mundo, parado, andares, agentes e a última remessa.
- **Protocolo aberto e transparência:** `shared/world/protocol.ts` e `schema.json` definem tudo o que o Habblaud troca
  com o World (a Fase 4 acrescenta os avisos da porta, os visitantes do dono e o `resync` do prédio; a Fase 5, os
  nomes do social leve: carimbos, metas da cidade, likes do dia, o resumo "enquanto você estava fora", bater na porta e
  o código do prédio; a Fase 6, o `goodbye` `deleted`, o erro `maintenance`, a recusa `implausible` do pacote, o
  `notifyInactivity` da visibilidade, o selo `unverified` do prédio e os formatos da exclusão e da exportação); as
  regras do nome de jogador, os 14 traços, as 20 frases de apresentação, os 10 cumprimentos e os 60 nomes fictícios de
  andar ("Projeto Ipê", "Projeto Jade"...) ficam em `shared/world/`. `docs/world/privacidade.md` lista cada campo do
  pacote e da conexão, com um teste que confere a página contra o `schema.json`; os testes da projeção conferem cada
  chave e que nenhum texto do escritório aparece no pacote. O aviso sobre dados verdadeiros, para pessoas e agentes de
  IA, está no `CLAUDE.md`, no `AGENTS.md`, no `shared/world/README.md` e nos arquivos do World, e o `CONTRIBUTING.md`
  tem a regra de revisão de PRs que mexem nele.
- **Modo demonstração:** `?mock=1&world=logged_out` (ou `waiting`, `approved`) simula o servidor (o código é 123456),
  com o prédio e a remessa de exemplo de `docs/world/privacidade.md`; `?mock=1&world=approved&scene=city` abre uma
  cidade de mentira (20 prédios, o seu no lote (3,1), 5 pessoas andando e uma sentada num banco da praça; `&perf=N`
  enche N lotes), com prédios para visitar (ao vivo, discreto e apagado) e o social leve (bots que se cumprimentam e
  respondem, a meta a 80 % e, com `&fireworks=1`, um botão de teste dos fogos). `npm run shots:world` refaz as capturas
  `docs/screenshots/world-predio.png`, `world-enviado.png`, `world-cidade.png`, `world-cartao.png`, `world-visita.png`,
  `world-visita-painel.png`, `world-social.png` e `world-praca.png`.

### Corrigido

- Uma sessão que morreu sem limpar o registro (crash, terminal fechado, reinício do computador) não deixa mais uma
  sala com o agente parado quando o PID dela é reaproveitado por outro processo (no Windows, muitas vezes um
  `svchost`): o DevLand confere o início real do processo contra o do registro.
- Em inglês, espanhol e francês, trechos que ficavam em português passam a ser traduzidos: a contagem regressiva dos
  cartões de uso ("em 4 h"), a dica dos itens do feed, o ranking das maiores esperas em "Meu dia", os contadores
  filtrados do histórico de sessões e da lista de subagentes e o "com" / "e" das rodas da vida social.
- O mod do Claude Code fala o idioma de `DEVLAND_LANG` (no ambiente do Claude Code): o aviso embaixo do prompt, o
  `/devland` e as mensagens de fora do ar. Sem a variável, continua em português.
### Mudado

- Com uma conta só do Claude Code (e sem atalho no shell), ela se chama **Claude Code**, como a do Codex se chama
  Codex, no lugar de "Conta A". Com várias contas, continua "Conta <atalho>"; `DEVLAND_ACCOUNTS` continua mandando.

## [0.11.0] - 2026-10-13

Para atualizar: `git pull` e `npm run docker:up` (ele também atualiza o mod do Habblaud nas contas). O acesso pelo
celular é opcional e fica desligado até você rodar `npm run remote:setup`; o passo a passo está no README, em
"Celular com login e HTTPS". O Novo agente precisa de `HABBLAUD_PTY=1` no `.env`.

### Adicionado

- **Celular com login e HTTPS (opcional, desligado até configurar):** `npm run remote:setup` pergunta usuário, senha
  (guardada só como hash scrypt no `.env`), um nome para o endereço (`https://<nome>.local`) e, se quiser, um endereço
  próprio (ex.: `meuclaude.home`). Ele cria uma CA local e o certificado do servidor e deixa o anúncio do
  `<nome>.local` rodando como serviço. O celular entra numa **segunda porta** (443 se estiver livre, senão 4748), que
  só é publicada depois do setup: toda requisição nela exige login, e por padrão o celular **aprova e recusa pedidos
  de permissão**; mensagens, terminal (com as **Entregas**: o que cada agente terminou, com resumo e anexos) e o
  Novo agente só com `HABBLAUD_REMOTE_ALLOW`. A porta 4747 continua só no computador e sem login. **Configurações ›
  Acesso pelo celular › Sair** encerra o login daquele aparelho (uma cópia do cookie também deixa de valer). Contribuição de
  @jasminaladdn (#96).
- **Novo agente (botão + na barra do topo, opt-in com `HABBLAUD_PTY=1`):** começa uma sessão do Claude Code em
  segundo plano no computador (`claude --bg`), na pasta escolhida (os projetos recentes vêm sugeridos), com o pedido
  escrito e anexos; ela aparece no escritório e recebe mensagens e permissões pelo Habblaud. Numa pasta que o Claude
  Code ainda não conhece, abre a tela de sessão nova do app do Claude preenchida. No Docker, quem começa é o auxiliar
  do host (`npm run codex:bridge`, que agora roda também sem o Codex). Pelo celular, também precisa de `spawn` em
  `HABBLAUD_REMOTE_ALLOW`.
- **Ditado** no Novo agente e na caixa de mensagem: o navegador grava e o **Whisper local** transcreve (`whisper-cli`
  + `ffmpeg` + um modelo multilíngue); a voz não sai do computador. Sem eles, o botão não aparece.
- **Espera de até 24 h pelo escritório:** `HABBLAUD_PERMISSION_TIMEOUT` aceita até 86400 s (antes 1800, e o plugin
  cortava em 330 s). O padrão continua 5 min. Numa espera longa, sem nenhuma página que responda por 5 min (e sem o
  celular com login configurado para responder), o pedido volta ao terminal.
- **Mensagens para sessões do app desktop do Claude:** o plugin `habblaud-mensagens` também pergunta ao Habblaud nas
  sessões com `CLAUDE_CODE_ENTRYPOINT=claude-desktop` (antes só nas que tinham terminal na tela).
- Pedido esperando sem botões no escritório (o hook já devolveu ao terminal, ou a sessão abriu sem o plugin): o
  rodapé do terminal diz para responder no Claude Code (ou no Codex).

### Segurança

- Na porta remota, quem separa "do próprio computador" de "da rede" é a porta em que a conexão chegou, nunca o
  cabeçalho Host. As rotas dos hooks, dos plugins e do auxiliar do host, o terminal interativo, o editor de
  personagem e renomear salas nunca valem por ela, nem com login.
- A CA local só assina `localhost`, nomes `.local`, o endereço próprio e IPs de rede privada (`nameConstraints`
  crítico): mesmo com a chave vazada, um certificado para outro site é recusado. A chave nunca vai para o container.
- Sessão em cookie `HttpOnly`, `SameSite=Strict` e `Secure`, assinado com HMAC (trocar a senha derruba todas). Uma
  conferência de senha por vez, contada antes do scrypt; depois de 5 senhas erradas seguidas, cada tentativa espera
  de 1 s a 5 min.
- No Docker, o auxiliar do host só lê arquivos de entrega de pastas de projeto conhecidas (as que o Claude Code tem em
  `<conta>/projects`), da pasta temporária e dos anexos, e nada com cara de segredo. Arquivos e ditado usam rodadas
  com espera (o servidor só responde quando chega trabalho), em vez de perguntar a cada meio segundo.

### Corrigido

- Sessão que troca de worktree (ou de pasta) no meio do caminho continua aparecendo como é: o agente e os
  subagentes mudam para a sala nova e a atividade segue. Antes, o escritório congelava na sala antiga, sem atividade
  nem subagentes, até reiniciar o DevLand.
- Celular: tocar num campo de texto não dá mais zoom (o Safari do iPhone amplia campos com letra menor que 16 px).
- No timelapse, os avisos do canto ficam acima da barra de reprodução, em vez de cobrir a linha do tempo e os botões.
- Com muitas contas ou a janela estreita, os cartões de uso vão para uma segunda linha da barra superior, em vez de
  cobrir os botões da direita (zoom, Meu dia, Configurações, Ajuda).
- No celular (até 480 px), a barra superior não corta mais o logo e o botão do painel lateral: os
  contadores descem para a linha dos cartões de uso.
- "Meu dia" no celular: o seletor Demonstração | Dados reais não sai mais da tela (em francês, nem a 390 px).
- Dois pedidos de permissão do mesmo agente no mesmo instante: o detalhe do mais novo não diz mais que há outro
  pedido esperando atrás dele.
- "Meu dia": o limite de 1.000 esperas por dia vale também quando todas estão abertas (antes a lista e o arquivo do
  dia cresciam sem teto).
- Um arquivo de conversa reescrito no mesmo lugar (em vez de só crescer) volta a ser lido do começo; antes o
  conteúdo novo era ignorado ou lido a partir do meio.

## [0.10.0] - 2026-10-13

Para atualizar: `git pull` e `npm run docker:up`. A interface segue o idioma do navegador (ou Configurações › Idioma).
Os textos que o servidor monta continuam em português; para outro idioma, defina `HABBLAUD_LANG` (`en`, `es` ou `fr`)
no `.env` antes do `docker:up`. Em outubro, o tema automático já deixa o escritório no clima de Halloween; para o
visual de sempre, escolha **Nenhum** em Configurações › Aparência.

### Adicionado

- **Temas do escritório** em Configurações › Aparência: decoração em pixel art (árvores com presentes, guirlandas e
  neve nas janelas no Natal; abóboras, fantasmas, teias e morcegos no Halloween), luzes, tapetes e acessórios nos
  personagens. **Automático**, o padrão, segue o calendário: Halloween de 1º a 31 de outubro e Natal de 1º de
  novembro a 26 de dezembro (no resto do ano, o visual de sempre). **Nenhum** deixa o visual de sempre o ano todo, e
  **Natal** e **Halloween** fixam um tema. A escolha fica salva no navegador.
- **Interface em inglês, espanhol e francês.** Os textos passam por `tr()` (`shared/i18n.ts`), com o português como
  língua de origem: um texto sem tradução continua em PT. A interface segue o navegador e pode ser fixada em
  **Configurações › Idioma**. Os textos montados pelo servidor (atividades, avisos, terminal, logs e scripts de
  instalação) seguem `HABBLAUD_LANG` (`pt-BR`, `en`, `es` ou `fr`) e, sem ele, o idioma do sistema, menos o inglês
  (muita máquina e todo container vêm em inglês por padrão): para o servidor em inglês, `HABBLAUD_LANG=en`.
  `npm run i18n:check` lista os textos ainda sem tradução. O francês veio da comunidade (#67).
- **README em inglês**, com versões em português (`README.pt-BR.md`), espanhol e francês, e a linha de idiomas no
  topo de cada um.

## [0.9.0] - 2026-10-13

Para atualizar: `git pull` e `npm run docker:up`. O terminal interativo vem desligado e só funciona fora do Docker:
`npm install`, `npm run build` e `HABBLAUD_PTY=1 npm start` (leia antes o aviso em "Privacidade e segurança" no
README).

### Adicionado

- **Terminal interativo (opt-in, `HABBLAUD_PTY=1`):** o Claude Code de verdade numa janela do escritório, com abas para
  os agentes do mesmo projeto. **Nova sessão** abre um Claude Code na pasta da sala; **Assumir daqui** encerra a sessão
  aberta noutro terminal e continua a mesma conversa aqui (`claude --resume`); **Encerrar** e o X das abas fecham a
  sessão, aqui ou noutro terminal. Só para sessões do Claude Code (nem Codex nem demo). Antes de encerrar um processo de
  fora, o Habblaud confere que o PID ainda é aquele Claude Code. Usa `node-pty` e `@xterm/headless` (dependências
  opcionais); a tela volta inteira ao reconectar ou trocar de aba, com os modos que o Claude ligou. Ao iniciar, abre
  um terminal de teste: se o `node-pty` ou o `claude` não funcionarem, o recurso fica desligado, com o motivo no log
  (no macOS, antes ele corrige a permissão de execução que falta no `spawn-helper` do `node-pty` 1.1.0).
- **Abas e atalho do terminal:** a janela de terminal ganhou abas com os agentes principais do mesmo projeto (com o
  começo do que cada um faz), e a lista lateral, um atalho ao lado de cada agente que abre o terminal dele. Com um
  terminal aberto, clicar noutro agente da lista troca a janela para o dele. Valem também para o terminal ao vivo, com
  o interativo desligado.

### Corrigido

- Mensagem mandada pelo escritório não vai mais para a conversa errada: se o agente trocar de conversa (`/clear`,
  `/resume` ou outro thread no Codex) antes de buscá-la, ela falha com o motivo em vez de entrar na conversa nova.
- As tarefas antigas e seus estados são preservados ao recuperar sessões com histórico longo que ganharam novas tarefas.
- O detalhe da atividade não mostra mais o segredo de webhooks (Slack, Discord e Telegram) nem de tokens `npm_` e
  `hf_` colados num comando.
- Mensagens ao Codex no Docker agora são entregues uma por vez por sessão e confirmadas individualmente, reduzindo
  falhas prematuras e reenvios duplicados.
- Listas de tarefas malformadas do Claude Code não interrompem a leitura; o escritório preserva as demais atividades
  do mesmo lote, inclusive nos subagentes.
- Uma imagem do Codex gravada no Windows (disco `C:` ou pasta de rede `\\servidor\...`) aparecia com o caminho
  errado na atividade e no terminal (`/C:/...`, ou a pasta sem o servidor). Agora o caminho é o do arquivo de origem.
- Salvar um personagem ou voltar ao sorteio não fecha mais outra edição aberta enquanto a resposta chega, nem mostra
  nela um erro da edição anterior.
- Uma linha enorme numa conversa, ou uma linha que nunca fechava, ficava inteira na memória e a leitura
  ia ficando mais lenta. Uma linha acima de 8 MB agora é ignorada, e o Habblaud segue na linha seguinte.
- Sessões do Codex revertidas passam a mostrar o turno atual no escritório e no terminal, mesmo quando o arquivo da
  conversa anterior continua no disco.
- No timelapse, a linha do tempo do agente deixa de mostrar o que aconteceu depois do momento reproduzido quando se
  volta no tempo. Uma resposta de histórico que ainda estava a caminho também não entra durante o replay.
- No timelapse, os tempos dos painéis acompanham a reprodução e ficam parados ao pausar, junto com o escritório e o
  selo do replay.
- O feed pausado guarda só os 50 eventos mais recentes e libera os dados de sessões antigas, mantendo a contagem de
  novidades.
- No timelapse, as setas no controle de velocidade passam a trocar a velocidade, em vez de mover a câmera do escritório.
- O escritório evita conexões ao vivo duplicadas e libera os recursos de rede e fontes ao ser fechado.
- `usage:install`, `hooks:install`, `mod:install` e `codex:install` param quando o arquivo de configuração muda
  no meio da instalação, em vez de apagar essa edição (ela também sumia do backup). Rode o comando de novo; o
  backup passa a ser o arquivo que foi substituído.

## [0.8.0] - 2026-10-09

Para atualizar: `git pull` e `npm run docker:up`. Renomear salas e editar o personagem funcionam só pelo próprio
computador (a mesma trava do terminal). Os nomes das salas ficam em `rooms.json` e os personagens em `names.json`, na
pasta de dados do Habblaud; voltar para a 0.7 faz os personagens escolhidos sumirem na primeira gravação.

### Adicionado

- A lista lateral e a dica do personagem mostram o título da sessão (nos subagentes, a tarefa) embaixo do nome. Na
  lista, o agente principal parado há 1 minuto ou mais mostra **ocioso 12 min** no lugar de "Principal"; na dica, o
  estado vem com há quanto tempo ele está assim (**há 12 min**).
- **Janelas móveis:** o terminal e a gaveta do agente se soltam do lugar arrastando pela barra, mudam de tamanho por
  qualquer borda ou quina e voltam ao lugar com um duplo clique na barra. O terminal ganha o botão **Expandir na tela
  toda**. Posição e tamanho ficam guardados no navegador; em tela estreita tudo continua fixo. Solta, a gaveta deixa de
  reservar a lateral do escritório.
- **Reordenar a lista lateral:** arrastar a linha de um agente principal muda a ordem dos agentes da sala, e arrastar
  o cabeçalho de uma sala muda a ordem das salas (no prédio elas ficam onde estão). A ordem fica guardada no
  navegador; a dos agentes vai pela sessão do Claude Code e sobrevive a retomar a sessão.
- **Renomear sala:** botão direito numa sala (na lista lateral ou no escritório) abre um campo para dar outro nome a
  ela; vazio volta ao nome da pasta. O nome fica no servidor (`rooms.json`, na pasta de dados do Habblaud), por pasta:
  vale em qualquer navegador e sobrevive a reinícios. Na gaveta da sala, um lápis ao lado do nome abre o mesmo campo.
  Só pelo próprio computador; as salas de demonstração não mudam.
- **Editar o personagem de um projeto.** Nos detalhes do agente principal, o lápis ao lado do nome abre um editor
  com o nome, **Sortear** e as peças (pele, cabelo, barba, olhos, roupa, sapatos e acessório), com prévia. A escolha
  vale para o projeto: a próxima sessão na mesma sala chega com o mesmo personagem, e **Voltar ao sorteio** desfaz.
  Só funciona pelo próprio computador, como o terminal.

### Alterado

- A linha do tempo do agente mostra os 15 itens mais recentes, com **Mostrar mais** (mais 15 a cada clique, até
  os 200 guardados) e **Mostrar menos** (volta aos 15). Antes eram 80 de uma vez.

### Corrigido

- No Windows, as mensagens ao Codex procuravam `codex` no PATH e achavam o script que o npm instala ao lado do
  executável: o Habblaud dizia que as mensagens estavam ligadas, mas cada entrega falhava, porque o script não roda
  sem shell. Agora a busca é pelo `codex.exe`. Com o Codex instalado só pelo npm, aponte `HABBLAUD_CODEX_BIN` para um
  `codex.exe`.
- No Windows, o comando de statusline que já existia antes do `npm run usage:install` (o Habblaud o guarda e
  continua rodando) era executado pelo `cmd.exe`, e o que funcionava no Claude Code (aspas simples, variáveis, pipes)
  quebrava. Agora ele roda no Git Bash, como no Claude Code: o de `CLAUDE_CODE_GIT_BASH_PATH` ou o da instalação do
  Git. Sem o Git Bash, continua no `cmd.exe`.
- No Windows, os instaladores (`usage:install`, `hooks:install`, `codex:install` e `mod:install`) mostravam os
  caminhos da pasta do usuário por inteiro (`C:\Users\...`) em vez de `~/...`.
- A suíte de testes (`npm test`) passa no Windows: os testes que supunham caminhos, shell ou permissões do Linux e do
  macOS agora valem nos três sistemas, e os poucos que dependem de algo que o Windows não tem são pulados nele.

## [0.7.0] - 2026-10-09

Para atualizar: `git pull` e `npm run docker:up` (o Codex aparece sozinho, se houver uma pasta `~/.codex`). Para ver o
Codex ao vivo e aprovar pelo escritório: `npm run codex:install` e aprove os hooks do Habblaud em `/hooks` no Codex
(reinicie o Codex antes, se ele estava aberto). Com o Habblaud no Docker, para mandar mensagens ao Codex deixe
`npm run codex:bridge` rodando no Mac.

### Adicionado

- **Codex no escritório.** As sessões do Codex da OpenAI (a CLI `codex` e o app) entram no escritório como as do
  Claude Code: cada projeto é uma sala (a mesma do Claude Code, quando os dois estão no mesmo projeto), cada sessão um
  personagem com o selo **CODEX**, com atividade, subagentes, terminal, histórico, uso de 5 horas e semanal (com a
  idade dos números e "sem cota" quando acabam os créditos) e o Meu dia (só tokens: o Codex não informa custo). Sem
  instalar nada, o Habblaud lê os arquivos do Codex (`~/.codex`, `CODEX_HOME` ou `~/.codex*`; `HABBLAUD_CODEX_DIRS`
  escolhe as pastas e `HABBLAUD_CODEX=0` desliga). Uma sessão entra com a primeira mensagem, que é quando o Codex diz
  a pasta do projeto (uma CLI aberta e ainda sem conversa não aparece). No Docker, só `sessions/`,
  `archived_sessions/` e `thread-writer-locks/` são montadas, somente leitura.
- **Codex ao vivo e aprovar pelo escritório:** `npm run codex:install` acrescenta os hooks do Habblaud no
  `~/.codex/hooks.json` (com backup; os hooks de outros apps ficam no mesmo lugar) e, depois de aprová-los em `/hooks`
  no Codex, a atividade é a de agora (e não só quando cada passo termina) e os pedidos de aprovação esperam a sua resposta no
  escritório por até 25 s (`-- --espera <s>`) antes de irem ao terminal. `codex:status` confere e `codex:uninstall`
  tira.
- **Mensagens ao Codex** pela mesma caixa **Mandar mensagem**, via `codex queue` (entram quando a sessão termina o que
  está fazendo). No Docker, deixe `npm run codex:bridge` rodando no Mac.

### Alterado

- Uma pasta do Codex nunca vira conta do Claude Code, nem listada em `HABBLAUD_CLAUDE_DIRS` ou `CLAUDE_CONFIG_DIR`; o
  servidor e o `docker:up` avisam.
- Com quatro contas ou mais, os cartões de uso do topo ficam mais estreitos e os botões de zoom somem até 1700 px de
  largura, para não invadir os botões da direita.

## [0.6.0] - 2026-10-09

Para atualizar: `git pull`, `npm run docker:up` e `npm run mod:install` (traz o plugin de permissões novo e o de
mensagens); nas sessões já abertas, `/reload-plugins`.

### Adicionado

- **Responder as perguntas do agente pelo escritório.** Quando o agente faz uma pergunta (`AskUserQuestion`), o cartão
  de perguntas mostra cada uma com as opções e as descrições: escolha uma (ou várias, quando a pergunta deixa),
  escreva a sua em "Outro" ou recuse. Como nas permissões, o diálogo continua no terminal e vale o que você responder
  primeiro; a tecla `P` e o contador "precisam de você" também levam às perguntas. Precisa do plugin
  `habblaud-permissoes` desta versão.
- **Mandar mensagens aos agentes pelo escritório.** Os detalhes de cada agente principal ganham a seção "Mandar
  mensagem": o texto entra na sessão como se você tivesse digitado no terminal dela (com o agente ocupado, entra
  quando ele terminar o turno), e a caixa mostra se a mensagem está na fila, foi entregue ou não. Vem de um plugin
  novo, `habblaud-mensagens` (Claude Code 2.1.287+), instalado pelo `npm run mod:install` (`-- --sem-mensagens` deixa
  de fora); o `npm run docker:up` não o instala sozinho, só avisa. Segue a trava do terminal (só acesso local) e
  `HABBLAUD_MENSAGENS=0` desliga. Leia o aviso em "Privacidade e segurança" no README: qualquer programa desta máquina
  consegue mandar mensagem às sessões que têm o plugin.

### Alterado

- **O terminal (tecla `T`) aceita digitação.** Deixou de ser "somente leitura": nos agentes principais, o rodapé
  virou a caixa de mensagem (`Enter` manda, `Shift+Enter` quebra a linha). Subagentes e sessões do histórico continuam
  só para ler.
- `npm run mod:install`, `mod:status` e `mod:uninstall` cuidam também do plugin `habblaud-mensagens`, e o
  `mod:status` diz se o Habblaud está com as mensagens ligadas.

## [0.5.0] - 2026-10-09

### Adicionado

- O cartão "Precisa de você" mostra as perguntas do `AskUserQuestion` completas, com as opções e as descrições
  (até 4 perguntas, com 6 opções cada). É só para ler: a resposta continua sendo dada no Claude Code.
- Verificação automática no GitHub (Actions): a cada push na `main` e a cada pull request, o projeto roda
  `typecheck`, testes e build no Node 22.12, a versão mínima que o `package.json` declara.

### Corrigido

- Quando um arquivo de transcript era apagado e outro, maior, era criado no lugar, o Habblaud podia não perceber a
  troca: alguns sistemas de arquivos reaproveitam o número (inode) do arquivo apagado, e só o inode era comparado.
  Agora também contam o momento de criação do arquivo (quando o sistema o informa) e o começo dele, e a leitura
  recomeça do início do arquivo novo.
- No Windows, com o Node 23 até o 24.19, o hook do plugin `habblaud-permissoes` caía ao sair (código 0xC0000409,
  um bug do Node: nodejs/node#56645) logo depois de receber a resposta do escritório. A decisão chegava antes da
  queda, mas sem decisão (como em "Responder no terminal") a sessão podia registrar um erro do hook. Agora o hook
  sai sem cair.
- O `npm install` alterava o `package-lock.json` (o do repositório estava desatualizado em relação ao
  `package.json`), e por isso o `git pull` da versão seguinte parava com "Your local changes … would be
  overwritten". Agora o arquivo fica igual. Quem já tem a alteração roda uma vez `git checkout -- package-lock.json`
  antes do `git pull`.
- No Windows, o mod não gravava o uso de 5 horas e semanal quando o `HOME` não estava definido (o normal fora do Git
  Bash): agora usa o `USERPROFILE`. E um `CLAUDE_CONFIG_DIR` com `\` (ex.: `C:\Users\voce\.claude-conta2`) virava um
  nome de arquivo inválido; agora dá a mesma conta, inclusive com o Habblaud no Docker.

## [0.4.0] - 2026-10-08

### Alterado

- **O CodeTown agora se chama Habblaud.** O nome muda em toda parte: interface, logotipo, placa da recepção, totem da
  entrada, prévia de link, repositório (`github.com/marmottajr/habblaud`), marketplace e plugins do Claude Code
  (`habblaud` e `habblaud-permissoes`, com o comando `/habblaud`), variáveis de ambiente (`HABBLAUD_*`), pasta de
  estado (`~/.habblaud`) e Docker (container e imagem `habblaud`, volume `habblaud-data`).
- Para quem vem do CodeTown: rode `npm run mod:install` uma vez (troca o marketplace e os plugins antigos pelos novos
  em cada conta) e `npm run docker:up` (tira o container antigo e copia os nomes, a linha do tempo e as estatísticas
  do volume `codetown_codetown-data` para o novo, sem apagar o antigo). A pasta `~/.codetown` e as preferências e
  moedinhas guardadas no navegador passam para os nomes novos sozinhas. As variáveis `CODETOWN_*` não valem mais:
  renomeie para `HABBLAUD_*` no `.env` (o servidor e o `docker:up` avisam). Detalhes no README, em
  "Vindo do CodeTown".

## [0.3.2] - 2026-10-08

### Corrigido

- Quando um terminal fechava e a sala dele era desmontada, ficava um jardim no meio do prédio, entre salas. Agora a
  sala mais distante se muda para a vaga: é montada lá, ainda apagada; o primeiro a chegar acende a luz e cada um
  volta para a mesma mesa. O endereço antigo apaga e é desmontado, e o prédio encolhe. Uma sala que abre ocupa a
  primeira vaga livre, e a carga inicial já vem sem buracos.
- Quem estava a caminho de algo que deixou de existir, como o bebedouro de uma coluna do corredor que sumiu quando o
  prédio encolheu, era teletransportado. Agora muda de plano e segue andando.

## [0.3.1] - 2026-10-08

### Corrigido

- Quem cochilava na mesa (ocioso há mais de 10 minutos) e levantava para uma roda, uma festa ou um passeio saía
  andando com o "zzz" na cabeça. Agora o "zzz" só aparece enquanto o personagem dorme.

## [0.3.0] - 2026-10-08

### Adicionado

- **Mod do Habblaud para o Claude Code** (2.1.287 ou mais novo): `npm run mod:install` instala, em cada conta, o
  marketplace desta pasta com o mod `habblaud` (uso de 5 horas e semanal ao vivo, uma linha no terminal quando outra
  sessão precisa de você e o comando `/habblaud`) e o plugin `habblaud-permissoes` (responder permissões pelo
  escritório; `-- --sem-permissoes` deixa de fora). `npm run mod:status` mostra o que cada conta tem e
  `npm run mod:uninstall` tira tudo. O `npm run docker:up` atualiza o mod de quem já instalou.

### Mudado

- O tap de statusline (`npm run usage:install`) e o hook de permissão (`npm run hooks:install`) viram o jeito antigo,
  para o Claude Code anterior ao 2.1.287. O `npm run mod:install` tira os dois da conta (com backup), porque o mod faz
  o mesmo. A interface e o README passam a ensinar o `npm run mod:install`.
- O script do hook de permissão mudou para `mod/habblaud-permissoes/hooks/permission-hook.mjs`. O caminho antigo
  (`scripts/permission-hook.mjs`) virou um atalho, então quem instalou o hook antes continua funcionando.
- Em Contas e uso, a origem dos números diz quando vêm do mod ("ao vivo (mod do Habblaud)").
- O leitor do uso ao vivo ignora um arquivo lido pela metade e fica com o último número bom, em vez de esconder a
  conta por um ciclo.

## [0.2.0] - 2026-10-08

Primeira versão publicada.

### Adicionado

- **Versão e atualizações:** a versão em uso aparece na barra superior e em Configurações › Sobre. A cada 6 horas o
  Habblaud confere as releases no GitHub; quando sai uma versão nova, aparece o selo **Nova versão**, com um aviso e o
  link do que mudou. `HABBLAUD_UPDATE_CHECK=0` desliga a consulta.
- **Meu dia** (tecla M): para onde foi o tempo dos agentes, quanto tempo esperaram você, tokens e custo, com 30 dias
  de histórico.
- **GitHub no escritório:** PR aberto ou mergeado e release publicada viram festa na sala; CI vermelho liga o alarme,
  até um CI verde.
- **Responder pelo escritório** (tecla P): com o hook instalado (`npm run hooks:install`), aprovar, recusar ou
  "sempre permitir" pedidos de permissão sem ir ao terminal. Só com acesso local.
- **Timelapse do dia** (tecla L): o escritório reproduz o dia em alta velocidade.
- **Terminal somente leitura** (tecla T): a conversa de cada agente, ao vivo, no estilo do Claude Code, com busca,
  filtro, botão de copiar e histórico das sessões dos últimos 7 dias. Só com acesso local.
- **Dia e noite** pela hora local e **sons** sintetizados no navegador (desligados por padrão).
- **Vida social:** quem está à toa se junta em rodas (TV, videogame, pingue-pongue, papo na copa, jokenpô valendo
  moedinhas), com personalidades, amizades e rivalidades.
- **Esperando o shell:** o agente que espera um comando longo fica na mesa com a ampulheta, e a espera vira uma gag.
- Forks de sessão aparecem no escritório.
- A página aberta se recarrega sozinha quando o servidor passa a servir outra versão.
- O container usa o fuso horário do computador.
- **O escritório:** cada projeto aberto no Claude Code vira uma sala e cada sessão, um personagem com nome próprio.
  Subagentes chegam, trabalham e entregam ao principal. Mostra as duas contas, com o uso de 5 horas e semanal de
  cada uma (tap de statusline), além de feed de atividade, avisos e modo demonstração. Roda no Node ou no Docker local.

[Não lançado]: https://github.com/Jhonata-php/devland/compare/v1.0.4...HEAD
[1.0.4]: https://github.com/Jhonata-php/devland/compare/v1.0.3...v1.0.4
[1.0.7]: https://github.com/marmottajr/habblaud/compare/v1.0.6...v1.0.7
[1.0.6]: https://github.com/marmottajr/habblaud/compare/v1.0.5...v1.0.6
[1.0.5]: https://github.com/marmottajr/habblaud/compare/v1.0.4...v1.0.5
[1.0.3]: https://github.com/marmottajr/habblaud/compare/v1.0.2...v1.0.3
[1.0.2]: https://github.com/marmottajr/habblaud/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/marmottajr/habblaud/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/marmottajr/habblaud/compare/v0.11.0...v1.0.0
[0.11.0]: https://github.com/marmottajr/habblaud/releases/tag/v0.11.0
[0.10.0]: https://github.com/marmottajr/habblaud/releases/tag/v0.10.0
[0.9.0]: https://github.com/marmottajr/habblaud/releases/tag/v0.9.0
[0.8.0]: https://github.com/marmottajr/habblaud/releases/tag/v0.8.0
[0.7.0]: https://github.com/marmottajr/habblaud/releases/tag/v0.7.0
[0.6.0]: https://github.com/marmottajr/habblaud/releases/tag/v0.6.0
[0.5.0]: https://github.com/marmottajr/habblaud/releases/tag/v0.5.0
[0.4.0]: https://github.com/marmottajr/habblaud/releases/tag/v0.4.0
[0.3.2]: https://github.com/marmottajr/habblaud/releases/tag/v0.3.2
[0.3.1]: https://github.com/marmottajr/habblaud/releases/tag/v0.3.1
[0.3.0]: https://github.com/marmottajr/habblaud/releases/tag/v0.3.0
[0.2.0]: https://github.com/marmottajr/habblaud/releases/tag/v0.2.0
