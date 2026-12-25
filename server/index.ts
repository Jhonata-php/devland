// Servidor do DevLand: observa as sessões abertas do Claude Code (todas as contas),
// mantém o modelo do escritório e transmite via SSE. Sem dependências de runtime.
//   npm run dev    -> tsx server/index.ts --dev (Vite em middleware mode, HMR no mesmo servidor)
//   npm run demo   -> idem, com --demo (simulador ligado, como DEVLAND_DEMO=1)
//   npm start      -> node dist/server/index.js (serve dist/client)
import { startPreviewHost } from './http/preview-host';
import './env-compat';
import { McpStore } from './accounts/mcp';
import { gitIdle } from './github/projects';
import { AutoPull } from './github/autopull';
import { LocalAi, LOCAL_ACCOUNT_DIR } from './ai/local';
import { setAiAuth } from './ai/openai';
import { existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { asAgent } from './spawn/asagent';
import { gitPushAllowed, setGitPush } from './accounts/git-permissions';
import http from 'node:http';
import { basename, dirname, join } from 'node:path';
import { codexDirsRefused, isDefaultDir } from './accounts/detect';
import { AccountsService } from './accounts/service';
import { codexAppServerOffReason, isTruthy, loadConfig, messagesOffReason, terminalOffReason, worldSocketUrl } from './config';
import { createApiHandler, sendJson } from './http/app';
import { createRequestGuard, isLoopbackHost } from './http/guard';
import { createRemoteGate, isRemoteRequest, loadSecret, RemoteSessions, startRemoteListener, type RemoteFeature, type RemoteListener } from './http/remote';
import { createCloud, userKeyOf } from './http/cloud';
import { UserStore } from './cloud/users';
import { ConnectService } from './cloud/connect';
import { findExecutable } from './claude-bin';
import { agentRunAs } from './spawn/runas';
import { Hub } from './http/sse';
import { createBrandHandler } from './http/brand';
import { createStaticHandler } from './http/static';
import { createPreview } from './http/preview';
import { TerminalStreams } from './http/terminal';
import { createTimelineHandler } from './http/timeline';
import { TIMELINE_DIR, TimelineRecorder } from './history/timeline';
import { DayStatsService } from './history/daystats';
import { describeStateMigration, legacyEnvWarning, migrateLegacyStateDir } from './legacy';
import { errMsg, log } from './log';
import { mailerFromEnv, mailConfigFromEnv } from './mail/smtp';
import { NameStore } from './model/names';
import { Office } from './model/office';
import { RoomAliases } from './model/room-aliases';
import { createPtyRoutes } from './http/pty';
import { claudeBinFrom, isExecutableFile, loadPty, PtyManager, type ScreenFactory, type SpawnPty } from './pty/manager';
import { loadHeadlessScreen } from './pty/screen';
import { openMainAgent, SessionHistory } from './sources/history';
import { HistorySet, SourceSet } from './sources/source';
import { createPermissionRoutes } from './permissions/http';
import { PermissionRegistry } from './permissions/registry';
import { codexAccountOf } from './codex/http';
import { HOOK_KEY_FILE, loadHookKey } from './codex/key';
import { createCodexQueueRunner, findCodexBin } from './messages/codex';
import { createMessageRoutes } from './messages/http';
import { MessageRegistry } from './messages/registry';
import { CodexAppServerService } from './sources/codex/appserver/service';
import type { CodexLive } from './sources/codex/live';
import { ClaudeWatcher } from './sources/watcher';
import { discoverCodexDirs } from './sources/codex/accounts';
import { CodexHistory } from './sources/codex/history';
import { CodexSource } from './sources/codex/source';
import { discoverGrokDirs } from './sources/grok/accounts';
import { GrokSource } from './sources/grok/source';
import { OpenCodeSource } from './sources/opencode/source';
import { ExternalSource } from './sources/external/source';
import { createLinkReceiver, LinkToken } from './link/receiver';
import { LinkUplink } from './link/uplink';
import { createBuildReader, readBuildInfo } from './build';
import { ensureDevLandPlugins } from './accounts/plugins';
import { PushService } from './push/service';
import { pickAccountByLoad } from './pty/pick-account';
import { AutoSwitcher } from './pty/auto-switch';
import { BrowserService } from './browser/service';
import { createBrowserRoutes } from './http/browser';
import { dedupeLive, loadLiveAgents, saveLiveAgents, transcriptCwd, withResuming, type LiveAgent } from './pty/live-agents';
import { ensureUsageTap } from './accounts/usage-tap';
import { UpdateChecker } from './updates/checker';
import { stageVersion } from './updates/self-update';
import { ghcrLatest, loadVelixFile, parseVelixTarget, saveVelixFile, velixRedeploy, velixTargetFromEnv } from './updates/cloud';
import { getLocale, tr } from '../shared/i18n';
import type { PermissionRequestInfo, PlainExplanation } from '../shared/types';
import type { WorldLocale } from '../shared/world/protocol';
import { createCliRunner, createOpener, SpawnService } from './spawn/spawn';
import { runnableClaudeBin } from './claude-bin';
import { createClaudeRefiner } from './permissions/explain-claude';
import { fetchOAuthUsage } from './accounts/oauth-usage';
import { UsageAlerts } from './accounts/usage-alert';
import { dueSchedules, ScheduleStore } from './schedule/schedules';
import { PluginStore } from './plugins/store';
import { locateTranscript } from './sources/transcript-locate';
import { killOrphanResumes } from './pty/orphans';
import { connectPtyHost, ptyHostAlive, type HostClient } from './pty/host-client';
import { clearStaleSessions } from './accounts/stale-sessions';
import { DevRunner } from './preview/devrun';
import { withPreviewHint } from './messages/preview-hint';
import { AttachmentStore, attachmentsRoot, pruneAttachments, writeAttachments, type Attachment } from './spawn/attachments';
import { mergeFolders, recentFolders, workspaceFolders } from './spawn/folders';
import { WORKSPACE } from './cloud/connect';
import { isDemoId } from '../shared/timeline';
import { DictationService } from './dictation/dictation';
import { createWhisperTranscriber, findWhisper } from './dictation/whisper';
import { createOpenAITranscriber, openAIKeyFromEnv } from './dictation/openai';
import { DeliveryIndex } from './deliveries/deliveries';
import { FileFetcher } from './deliveries/fetcher';
import type { AgentInfo } from '../shared/types';
import { WorldClient } from './world/client';
import { createWorldRoutes } from './world/http';
import { WorldService } from './world/service';
import { WorldSettingsStore } from './world/settings';
import { OwnerSocial } from './world/social';
import { BuildingTokens } from './world/tokens';
import { BuildingUplink } from './world/uplink';
import { WorldViewer } from './world/viewer';
import { createProjectSizes } from './projects/sizes';
import { groupProjects } from '../shared/projects';

const config = loadConfig();
const startedAt = Date.now();

// Nome antigo (CodeTown, até a 0.3.2): leva ~/.codetown para ~/.devland antes de ler qualquer estado e avisa
// das variáveis CODETOWN_* que não valem mais. No Docker, quem migra é o docker:up.
if (!config.inDocker) {
  const r = migrateLegacyStateDir(config.home);
  const msg = describeStateMigration(r);
  if (msg) (r.error ? log.warn : log.info)(msg);
}
const legacyEnv = legacyEnvWarning(Object.keys(process.env));
if (legacyEnv) log.warn(legacyEnv);

const names = new NameStore(join(config.dataDir, 'names.json'));
names.load();
// Nomes de sala escolhidos pelo usuário (botão direito > Renomear).
const roomAliases = new RoomAliases(join(config.dataDir, 'rooms.json'));
roomAliases.load();

// Office, contas e fontes de agentes se referenciam (avisos de mudança / fontes): ligação tardia.
const late: { connect?: ConnectService; office?: Office; agents?: SourceSet; permissions?: PermissionRegistry; messages?: MessageRegistry; codexAppServer?: CodexAppServerService; ptys?: PtyManager; ptyOff?: string } = {};
// Versão nova: consulta a release mais recente no GitHub a cada 6 h (DEVLAND_UPDATE_CHECK=0 desliga).
// Cloud (imagem com DEVLAND_CLOUD_VERSION): a versão mais recente vem das tags da imagem no GHCR e o admin atualiza
// por um botão que pede ao Velix para reimplantar (DEVLAND_VELIX_URL/TOKEN/PROJECT; sem elas, só avisa).
const velixFile = join(config.dataDir, 'velix.json');
let velix = config.cloudVersion ? (velixTargetFromEnv(process.env) ?? loadVelixFile(velixFile)) : undefined;
const updates = new UpdateChecker({
  current: config.version,
  repo: config.repo,
  enabled: config.updateCheck,
  file: join(config.dataDir, 'updates.json'),
  source: config.cloudVersion && config.repo ? ghcrLatest(config.repo) : undefined,
  // Atualização nativa: baixa o código da versão nova do GHCR para <dados>/app e reinicia (o entrypoint o usa); o Velix só entra
  // como plano B quando a versão muda as dependências e a conexão com ele foi configurada.
  apply: config.cloudVersion
    ? async () => {
        const latest = updates.status().latest;
        if (latest && config.repo) {
          const r = await stageVersion({ image: config.repo, version: latest, dataDir: config.dataDir, depsHashFile: join(config.rootDir, 'deps.hash') });
          if (r.ok) {
            setTimeout(() => shutdown('update'), 1_500);
            return { ok: true as const };
          }
          if (!r.needsImage || !velix) return r;
        }
        return velix ? velixRedeploy(velix) : { ok: false as const, error: tr('falta configurar a conexão com o Velix') };
      }
    : undefined,
  canApply: () => true,
  // O entrypoint marca como ruim a versão que não ficou de pé: o automático não a instala de novo.
  isBad: (version) => existsSync(join(config.dataDir, 'app', `bad-${version}`)),
  autoFile: join(config.dataDir, 'auto-update.json'),
  onChange: () => late.office?.markDirty(),
});
/** Cloud: o admin informa a conexão com o Velix pela tela (Ajustes › Sobre); fica em <dataDir>/velix.json. */
const configureVelix = (raw: unknown): { ok: true } | { ok: false; error: string } => {
  const t = parseVelixTarget(raw);
  if ('error' in t) return { ok: false, error: t.error };
  try {
    saveVelixFile(velixFile, t);
  } catch (err) {
    return { ok: false, error: errMsg(err) };
  }
  velix = t;
  late.office?.markDirty();
  return { ok: true };
};
updates.load();
updates.loadAuto();
// Habblaud World (server/world/): a conta e o personagem neste computador. Ligado por padrão (server.habblaud.com, ou
// HABBLAUD_WORLD_URL); nada sai do computador antes de a pessoa criar a conta e entrar. HABBLAUD_WORLD=0 esconde tudo
// (rotas 404 e nada na interface); uma HABBLAUD_WORLD_URL recusada deixa o recurso desligado.
const worldStore = new WorldSettingsStore(join(config.dataDir, 'world.json'));
if (config.world.enabled && config.world.url) worldStore.load();
// O social leve do dono (world/social.ts): likes do dia, "enquanto você estava fora", batidas na porta e bloqueados.
const worldSocial = config.world.enabled ? new OwnerSocial({ session: () => worldStore.get()?.deviceId, onChange: () => late.office?.markDirty() }) : undefined;
const world = config.world.enabled
  ? new WorldService({
      config: config.world,
      terminal: config.terminal,
      store: worldStore,
      client: config.world.url ? new WorldClient({ baseUrl: config.world.url, version: config.version }) : undefined,
      onChange: () => late.office?.markDirty(),
      social: worldSocial,
    })
  : undefined;
// Cloud: o container acabou de subir, nenhum Claude da rodada anterior está vivo; os registros de sessão velhos (PIDs
// reaproveitados) faziam o mesmo agente aparecer 2, 3 vezes. Sai antes de alguém ler a pasta (accounts/stale-sessions.ts).
// Com o hospedeiro dos terminais no ar foi só o servidor que reiniciou: os Claude seguem vivos e os registros deles ficam.
if (config.remote?.cloud && !(await ptyHostAlive(join(config.dataDir, 'pty.sock')))) {
  const n = clearStaleSessions(config.claudeDirs, Date.now() - 2_000);
  if (n) log.info(tr('Apaguei {0} registro(s) de sessão da rodada anterior (evita agentes duplicados).', [n]));
}
const accounts = new AccountsService({
  dirs: config.claudeDirs,
  stateFile: join(config.dataDir, 'accounts-state.json'),
  home: config.home,
  env: process.env,
  usageDir: config.usageDir,
  onChange: () => late.office?.markDirty(),
});
const office = new Office({
  names,
  roomAlias: (path) => roomAliases.get(path),
  roomTitles: config.roomTitles,
  version: config.version,
  // No modo dev o Vite serve o cliente direto do código-fonte: não há build para comparar.
  build: config.dev ? undefined : createBuildReader(config.rootDir),
  startedAt,
  // Cloud: as conversas voltam sozinhas depois de cada atualização; 3 minutos sem avisos de chegada.
  arrivalQuietMs: config.remote?.cloud ? 180_000 : 0,
  accounts: (sessions) => accounts.list(sessions),
  sources: () => late.agents?.sources() ?? [],
  accountName: (id) => accounts.find(id)?.detected.name,
  terminal: config.terminal,
  permissions: () => late.permissions?.snapshot() ?? new Map(),
  messages: config.messages ? () => late.messages?.reachable() ?? new Set() : undefined,
  ptys: () => (late.ptys ? { status: late.ptys.status(), list: late.ptys.list() } : { status: { enabled: false, reason: late.ptyOff ?? tr('desligado') }, list: [] }),
  updates: () => updates.status(),
  world: () => world?.meta() ?? { enabled: false, configured: false, state: 'off' },
});
// Fontes de agentes, uma por ferramenta (sources/source.ts): a do Claude Code e, depois dela, a do Codex (quando há
// pastas do Codex; DEVLAND_CODEX=0 desliga), com o histórico dela no HistorySet abaixo e as contas registradas por
// ela mesma (accounts.setProviderAccounts). `codex` também recebe os eventos dos hooks do Codex (CodexLive).
const claude = new ClaudeWatcher({ accounts, office, inDocker: config.inDocker });
const agents = new SourceSet([claude]);
// Cloud: a pasta do Codex (DEVLAND_CODEX_DIRS) só nasce quando alguém entra no Codex pela web, depois de o servidor já
// ter iniciado; sem ela aqui, a fonte do Codex não existia e a conta conectada nunca aparecia em Contas. Cria a pasta
// (do usuário dos agentes, que é quem roda o `codex login`) para a fonte já começar olhando para ela.
if (config.remote?.cloud && config.codex) {
  const who = agentRunAs();
  for (const raw of (process.env.DEVLAND_CODEX_DIRS ?? '').split(',').map((d) => d.trim()).filter(Boolean)) {
    try {
      if (!existsSync(raw)) {
        asAgent(() => mkdirSync(raw, { recursive: true, mode: 0o700 }), who);
      }
    } catch {
      // sem permissão: segue como antes (a conta aparece depois de reiniciar)
    }
  }
}
const codexDirs = config.codex ? discoverCodexDirs(process.env, config.home) : [];
// O turno de cada thread vai ao canal paralelo (criado mais abaixo, só com ele ligado), que solta a thread de um TUI
// fechado: lido na hora de cada aviso, pela ligação tardia.
const codex = codexDirs.length
  ? new CodexSource({ accounts, office, dirs: codexDirs, env: process.env, home: config.home, onTurn: (a, t, open) => late.codexAppServer?.setTurnOpen(a, t, open) })
  : undefined;
if (codex) agents.add(codex);
// Fonte do Grok Build (CLI `grok`, sources/grok/): pastas ~/.grok* / GROK_HOME; DEVLAND_GROK=0 desliga. Sem pasta, não entra.
const grokDirs = config.grok ? discoverGrokDirs(process.env, config.home) : [];
const grok = grokDirs.length ? new GrokSource({ accounts, office, dirs: grokDirs, env: process.env, home: config.home }) : undefined;
if (grok) agents.add(grok);
// Fonte do OpenCode (sources/opencode/): desligada por padrão; liga com DEVLAND_OPENCODE_URL (ver config.ts).
const opencode = config.opencode ? new OpenCodeSource({ accounts, office, config: config.opencode }) : undefined;
if (opencode) agents.add(opencode);
// Eventos dos hooks do Codex (POST /api/codex/events, mod/devland-codex/hook.mjs): vão para a fonte do Codex ao vivo
// (CodexLive); sem ela (nenhuma pasta do Codex ou DEVLAND_CODEX=0) a rota responde {ok: false}.
const codexLive: CodexLive | undefined = codex;
// Agentes externos (ferramentas sem suporte próprio): entram por POST /api/external/events;
// DEVLAND_EXTERNAL=0 desliga (a rota responde 404).
const external = config.external ? new ExternalSource({ accounts, office, ttlMin: config.externalTtlMin }) : undefined;
if (external) agents.add(external);
// Chave local do hook do Codex (codex/key.ts), só com o Codex no escritório: a prova das chamadas do hook que não vêm
// pelo loopback (no Docker, todas). Fora do Docker, ~/.devland/codex-hook.key (a pasta do codex-hook.json que o hook lê),
// criada se faltar, depois da migração do ~/.codetown lá em cima; no Docker, só lida do arquivo que o docker:up monta
// (DEVLAND_CODEX_HOOK_KEY, terminado em codex-hook.key).
function loadCodexHookKey(): Buffer | undefined {
  if (!config.inDocker) return loadHookKey(join(config.home, '.devland'), { create: true });
  const file = process.env.DEVLAND_CODEX_HOOK_KEY?.trim();
  return file && basename(file) === HOOK_KEY_FILE ? loadHookKey(dirname(file)) : undefined;
}
const codexHookKey = codex ? loadCodexHookKey() : undefined;
if (codex && !codexHookKey) {
  log.warn(
    config.inDocker
      ? tr('Codex: sem a chave do hook (DEVLAND_CODEX_HOOK_KEY); os eventos do hook do Codex vão ser recusados no container. Rode o npm run docker:up de novo.')
      : tr('Codex: não consegui ler nem criar {0} (precisa ter 32 bytes; apague para recriar); as chamadas do hook do Codex só valem pelo loopback.', [join(config.home, '.devland', HOOK_KEY_FILE)]),
  );
}
late.office = office;
late.agents = agents;
// Página que pode responder pelo escritório: Host local na porta local; na remota, só com permissions liberado.
// Porta remota com login: sessões e, no DevLand Cloud (DEVLAND_CLOUD=1), os usuários de <dataDir>/users.json.
const cloudStore = config.remote?.cloud ? new UserStore(join(config.dataDir, 'users.json')) : undefined;
const remoteSessions = config.remote
  ? new RemoteSessions(
      loadSecret(join(config.dataDir, 'remote-secret')),
      config.remote,
      Date.now,
      join(config.dataDir, 'remote-revoked.json'),
      cloudStore && userKeyOf(cloudStore),
    )
  : undefined;
/** Atrás do Traefik o TLS termina no proxy: o cookie leva Secure quando ele diz que a conexão era HTTPS. */
const viaHttps = (req: http.IncomingMessage) => req.headers['x-forwarded-proto'] === 'https';
// Ligação com computadores (só no Cloud): o DevLand de um computador manda os agentes de lá (POST /api/link/events,
// com a chave que o admin vê em Contas). Precisa dos agentes externos ligados.
const linkToken = cloudStore && external ? new LinkToken(config.dataDir, process.env.DEVLAND_LINK_TOKEN) : undefined;
const linkReceiver = linkToken && external ? createLinkReceiver({ token: () => linkToken.get(), live: external }) : undefined;
const cloud = cloudStore && remoteSessions ? createCloud({ accountAction: async (id, action, closeAgents, name) => {
      const account = accounts.find(id);
      if (!account || (account.provider !== 'claude' && account.provider !== 'codex')) throw new Error(tr('conta não encontrada'));
      if (action === 'rename') return accounts.rename(account.dir, name ?? '');
      if (action !== 'remove') return accounts.setState(account.dir, action === 'off' ? 'off' : undefined);
      if (!late.connect) throw new Error(tr('Conectar contas pela web está desligado.'));
      if (hub.current().accounts.find((a) => a.id === id)?.sessions) {
        if (!closeAgents) throw new Error(tr('encerre os agentes desta conta antes de removê-la'));
        const open = hub.current().agents.filter((a) => a.account === id && a.kind === 'main');
        // Os de fora do DevLand (e os do Claude que já saíram) um a um; os terminais daqui, de qualquer ferramenta, juntos.
        for (const a of open) await late.ptys?.stop(a.id).catch((e: unknown) => log.info(`conta ${id}: ${e instanceof Error ? e.message : String(e)}`));
        if (late.ptys && !(await late.ptys.closeAccount(id))) throw new Error(tr('algum agente desta conta não encerrou; tente de novo'));
      }
      await late.connect.logout(account.provider, account.dir);
      accounts.setState(account.dir, 'removed');
      // A pasta pode ser reaproveitada por outra conta: o nome não vai junto.
      accounts.rename(account.dir, '');
    }, publicUrl: /^https?:\/\/[^\s/]+\/?$/.test(process.env.DEVLAND_PUBLIC_URL ?? '') ? process.env.DEVLAND_PUBLIC_URL!.replace(/\/$/, '') : undefined,
      store: cloudStore,
      sessions: remoteSessions,
      secure: viaHttps,
      mailer: mailerFromEnv(),
      warn: (m) => log.warnOnce(`reset-mail:${m}`, m),
      setupCode: process.env.DEVLAND_SETUP_CODE?.trim() || undefined,
      connect: () => late.connect,
      claudeDirs: () => accounts.allEntries().filter((e) => e.provider === 'claude' && accounts.stateOf(e.dir) !== 'removed').map((e) => e.dir),
      link: linkToken,
    }) : undefined;
/** O que a requisição remota pode fazer: a lista do usuário (Cloud) ou DEVLAND_REMOTE_ALLOW. */
const remoteAllows = (req: http.IncomingMessage, f: RemoteFeature): boolean => (cloud ? cloud.allows(req, f) : !!config.remote?.allow.has(f));
const hub = new Hub(office, {
  canAnswer: (req) => (isRemoteRequest(req) ? remoteAllows(req, 'permissions') : isLoopbackHost(req.headers.host)),
});
// Notificações push (push/service.ts): no Cloud e no acesso remoto, para avisar o celular mesmo com o DevLand fechado.
const push = cloud || config.remote ? new PushService({ dir: join(config.dataDir, 'push'), subject: process.env.DEVLAND_PUSH_SUBJECT?.trim() || `mailto:push@${[...config.allowedHosts].find((h) => h.includes('.')) ?? 'devland.example.com'}`, may: cloudStore ? (uid) => {
  const u = cloudStore.get(uid);
  if (!u) return 'none';
  return u.role === 'admin' || u.allow.includes('permissions') ? 'answer' : 'see';
} : undefined }) : undefined;
if (push) {
  push.load();
  hub.onNotice((n) => {
    // "Precisa de você" e "concluiu" (o texto do aviso de conclusão começa com ✅); o resto não vira notificação.
    if (n.level !== 'alert' && !(n.level === 'success' && n.text.startsWith('✅'))) return;
    // Tocar abre o agente; pedido de permissão (não pergunta) leva o id para Permitir/Negar direto da notificação.
    const pending = n.level === 'alert' && n.agentId ? late.permissions?.snapshot().get(n.agentId) : undefined;
    void push.notify({
      title: n.level === 'alert' ? tr('DevLand — precisa de você') : tr('DevLand — terminou'),
      body: n.text,
      tag: n.agentId ?? n.id,
      url: n.agentId ? `/?agent=${encodeURIComponent(n.agentId)}` : '/',
      ...(pending && !pending.questions?.length
        ? { permissionId: pending.id, labels: { allow: tr('Permitir'), deny: tr('Negar'), done: tr('Resposta enviada ao agente.'), failed: tr('Não deu para responder daqui: abra o DevLand.') } }
        : {}),
    });
  });
}
// "Meu dia": amostra o escritório a cada segundo e persiste em <dataDir>/stats/ (ver history/daystats.ts).
const stats = new DayStatsService({ dir: join(config.dataDir, 'stats'), snapshot: () => hub.current() });
stats.load();
// O prédio no Habblaud World (world/uplink.ts): só com o servidor do mundo aceito. Conecta sozinho com a conta aprovada, o
// personagem criado, a trava do terminal e sem pausa; o pacote sai só da projeção (shared/world/projection.ts).
const worldTokens = new BuildingTokens({ stats });
const worldUplink =
  world && config.world.url
    ? new BuildingUplink({
        url: worldSocketUrl(config.world.url),
        version: config.version,
        build: () => {
          const b = readBuildInfo(config.rootDir);
          return { commit: b.commit, dirty: b.dirty };
        },
        locale: () => getLocale() as WorldLocale,
        store: worldStore,
        canAct: () => config.terminal,
        agents: () => office.list(),
        subscribe: (cb) => office.onChange(cb),
        booting: () => office.isBooting(),
        tokens: () => worldTokens.read(),
        lastFile: join(config.dataDir, 'world-last-uplink.json'),
        onGoodbye: (reason) => world.goodbye(reason),
        onLeft: () => world.leftElsewhere(),
        onChange: () => office.markDirty(),
      })
    : undefined;
if (world && worldUplink) world.attachUplink(worldUplink);
// A cena Mundo (world/viewer.ts): a cidade pela mesma conexão do prédio, só com a cena aberta no navegador.
const worldViewer = worldUplink ? new WorldViewer() : undefined;
if (worldUplink && worldViewer) {
  worldViewer.attach(worldUplink);
  worldUplink.attachCity(worldViewer);
}
if (worldUplink && worldSocial) {
  worldSocial.attach(worldUplink);
  worldUplink.attachOwner(worldSocial);
}
// Terminal: só existe com bind local (ver terminalOffReason em config.ts).
// Cada agente com o parser da ferramenta dele (o do Claude Code por padrão).
const terminals = config.terminal
  ? new TerminalStreams({ office, transcriptPathOf: (id) => locateTranscript(agents.transcriptPathOf(id), config.claudeDirs), parserFor: (id) => agents.parserFor(id) })
  : undefined;
// Histórico do terminal (sessões recentes, abertas ou encerradas, de todas as ferramentas): mesma trava.
const history = config.terminal
  ? new HistorySet([new SessionHistory({ accounts: () => accounts.entries(), openAgentOf: (acc, sid) => openMainAgent(office.list(), acc, sid) })])
  : undefined;
if (history && codex) history.add(new CodexHistory({ accounts: () => accounts.entriesOf('codex'), openAgentOf: (acc, sid) => openMainAgent(office.list(), acc, sid) }));
// Último estado do agente de cada sessão: entregas de quem já saiu do escritório (sem agentId) mantêm nome e avatar.
// shortcut: só em memória, some ao reiniciar o servidor; persistir se isso incomodar.
const seenAgents = new Map<string, AgentInfo>();
office.onChange(() => {
  for (const a of office.list()) if (a.kind === 'main') seenAgents.set(`${a.account}:${a.sessionId}`, a);
});
// Entregas: o fim de cada pedido, lido dos transcripts do histórico (mesma trava do terminal). Os arquivos entregues
// são lidos aqui (Node, ou pasta de conta montada no Docker) ou pelo auxiliar do host.
const deliveries = history
  ? new DeliveryIndex({
      sessions: () => history.list(),
      resolve: (account, sessionId) => {
        const r = history.resolve(account, sessionId);
        return 'path' in r ? r : undefined;
      },
      isBusy: (id) => {
        const st = office.list().find((a) => a.id === id)?.status;
        return st === 'working' || st === 'waiting' || st === 'shell';
      },
      agentName: (id) => office.list().find((a) => a.id === id)?.name,
      lastSeen: (account, sessionId) => {
        const a = seenAgents.get(`${account}:${sessionId}`);
        return a && { name: a.name, appearance: { seed: a.seed, look: a.look, kind: a.kind, ...(a.parts ? { parts: a.parts } : {}) } };
      },
    })
  : undefined;
const deliveryFiles = deliveries
  ? new FileFetcher({
      direct: !config.inDocker,
      mapHostPath: (p) => {
        for (const e of accounts.entries()) {
          const host = e.detected.configDir.replace(/\/+$/, '');
          if (host && p.startsWith(`${host}/`)) return `${e.dir.replace(/\/+$/, '')}${p.slice(host.length)}`;
        }
        return undefined;
      },
    })
  : undefined;
// Linha do tempo do timelapse: grava cada snapshot novo (com throttle) em <dataDir>/timeline.
const timelineDir = join(config.dataDir, TIMELINE_DIR);
const timeline = config.timeline ? new TimelineRecorder({ dir: timelineDir }) : undefined;
if (timeline) hub.onSnapshot((snap) => timeline.ingest(snap));
// Ligação com a nuvem (DEVLAND_LINK_URL + DEVLAND_LINK_TOKEN; npm run link:setup): os agentes daqui aparecem lá.
const linkUrl = process.env.DEVLAND_LINK_URL?.trim();
const linkKey = process.env.DEVLAND_LINK_TOKEN?.trim();
if (!cloud && linkUrl && linkKey) {
  try {
    new LinkUplink({ url: linkUrl, token: linkKey, machine: process.env.DEVLAND_LINK_NAME, snapshot: () => hub.current() }).start();
    log.info(tr('   Ligação com a nuvem: os agentes daqui aparecem em {0}.', [new URL(linkUrl).origin]));
  } catch (err) {
    log.warn(tr('   Ligação com a nuvem: DEVLAND_LINK_URL inválido ({0}).', [errMsg(err)]));
  }
}
// Uso do plano: UM aviso (escritório e celular) ao chegar perto do limite da sessão de 5 h ou da semana, e UM quando renova.
// O estado fica em <dataDir>/usage-alerts.json: reiniciar o servidor não avisa tudo de novo (ver accounts/usage-alert.ts).
const usageAlerts = new UsageAlerts(join(config.dataDir, 'usage-alerts.json'));
hub.onSnapshot((snap) => {
  for (const u of usageAlerts.check(snap.accounts)) {
    const five = u.window === 'fiveHour';
    const text = u.kind === 'limit'
      ? five
        ? tr('📊 {0} chegou a {1}% da sessão de 5 horas. Avisamos de novo quando renovar.', [u.accountName, u.utilization])
        : tr('📊 {0} chegou a {1}% do limite da semana. Avisamos de novo quando renovar.', [u.accountName, u.utilization])
      : five
        ? tr('✅ {0}: a sessão de 5 horas renovou. Já dá para trabalhar de novo.', [u.accountName])
        : tr('✅ {0}: o limite da semana renovou. Já dá para trabalhar de novo.', [u.accountName]);
    // 'warn' (não 'alert'): o aviso de "precisa de você" viraria uma segunda notificação. Mesma `tag`: a notificação de
    // renovação substitui a do limite no aparelho em vez de empilhar.
    office.noticeSystem(`usage:${u.accountId}`, u.kind === 'limit' ? 'warn' : 'success', text);
    void push?.notify({ title: tr('DevLand — uso do plano'), body: text, tag: `usage-${u.accountId}-${u.window}`, url: '/' });
  }
});

// Explicação em linguagem de leigo dos pedidos (shared/explain.ts) refinada pelo Claude Code local: opt-in com
// DEVLAND_EXPLICAR=claude (usa o plano de quem roda o DevLand; sem o `claude`, fica só a explicação automática).
const explicar = process.env.DEVLAND_EXPLICAR?.trim().toLowerCase();
let explainRefiner: ((info: PermissionRequestInfo, plain: PlainExplanation) => Promise<string | undefined>) | undefined;
if (explicar === 'claude') {
  const bin = runnableClaudeBin();
  if (bin) {
    explainRefiner = createClaudeRefiner({ claudeBin: bin });
    log.info(tr('Explicação dos pedidos refinada pelo Claude Code local (DEVLAND_EXPLICAR=claude): usa o seu plano, uma chamada curta por pedido.'));
  } else log.warn(tr('DEVLAND_EXPLICAR=claude, mas o executável "claude" não foi encontrado: fica só a explicação automática.'));
} else if (explicar && explicar !== '0' && explicar !== 'off' && explicar !== 'false' && explicar !== 'no') {
  log.warn(tr('DEVLAND_EXPLICAR={0} não é reconhecido (só "claude"): fica só a explicação automática.', [explicar]));
}

// Responder pelo escritório (hook PermissionRequest): age sobre as sessões, então segue a mesma trava.
const permissions = config.terminal
  ? new PermissionRegistry({
      office,
      // No Cloud, um celular com as notificações ligadas também conta: o pedido espera a resposta pela notificação
      // mesmo com o app fechado (sem isso, ele ia direto para o terminal, que no Cloud ninguém vê).
      viewers: () => hub.localSize + (cloud && push ? push.count() : 0),
      answerLater: () => !!config.remote?.allow.has('permissions') || (!!cloud && !!push && push.count() > 0),
      // Só o Claude Code: a busca da resposta dada no terminal lê o formato do transcript dele.
      transcriptPathOf: (id) => claude.transcriptPathOf(id),
      // Pedidos do hook do Codex: a conta pela pasta CODEX_HOME que ele manda.
      codexAccount: (account, codexHome) => codexAccountOf(accounts.entriesOf('codex'), account, codexHome),
      demoDecide: (id, d) => office.decideDemoPermission(id, d),
      demoDetail: (id) => office.demoPermission(id),
      home: () => config.home,
      refine: explainRefiner,
    })
  : undefined;
late.permissions = permissions;
// Aprovação do codex no terminal pelo escritório (canal paralelo, sources/codex/appserver/service.ts): junta-se ao daemon
// do app-server que o TUI já subiu em cada conta Codex (nunca o inicia). Mesma trava do terminal, fora do Docker e
// DEVLAND_CODEX_APPSERVER=0 desliga (config.codexAppServer). O binário é procurado aqui, à parte do das mensagens (que só
// é procurado com elas ligadas).
const codexAppServerBin = codex && config.codexAppServer ? findCodexBin(process.env) : undefined;
const codexAppServer =
  permissions && codex && config.codexAppServer
    ? new CodexAppServerService({
        accounts: () => accounts.entriesOf('codex').map((e) => ({ id: e.id, home: e.detected.configDir })),
        registry: permissions,
        codexBin: codexAppServerBin,
        version: config.version,
      })
    : undefined;
late.codexAppServer = codexAppServer;
permissions?.setParallelSink(codexAppServer);
// Mensagens pelo escritório (plugin devland-mensagens): entram na sessão como se você as tivesse digitado, então
// seguem a mesma trava (e DEVLAND_MENSAGENS=0 desliga só elas). Ao Codex vão por `codex queue` (messages/codex.ts):
// fora do Docker o próprio servidor roda o comando (DEVLAND_CODEX_BIN ou `codex` do PATH); no Docker, o auxiliar do
// host (npm run codex:bridge).
const codexBin = config.messages && !config.inDocker ? findCodexBin(process.env) : undefined;
// Terminal interativo e Novo agente: os dois rodam o Claude Code neste computador, então pedem a mesma liberação,
// DEVLAND_PTY=1 (aceita os mesmos valores do DEVLAND_TERMINAL).
const ptyFlag = process.env.DEVLAND_PTY?.trim();
const ptyOptIn = isTruthy(ptyFlag);
// Novo agente pelo escritório (sessão do Claude Code em segundo plano, ou a tela do app do Claude preenchida): a
// liberação acima mais a trava das mensagens. No Docker, quem roda é o auxiliar do host (npm run codex:bridge).
const spawnOn = config.messages && ptyOptIn;
function pickAccountId(list: { id: string; dir: string }[]): string | undefined {
  const snap = hub.current();
  return pickAccountByLoad(
    list.filter((a) => !accounts.stateOf(a.dir)).map((a) => {
      const u = snap.accounts.find((x) => x.id === a.id)?.usage;
      return { id: a.id, connected: !cloud || existsSync(join(a.dir, '.credentials.json')), fiveHour: u?.fiveHour?.utilization, sevenDay: u?.sevenDay?.utilization };
    }),
  );
}
const attachments = spawnOn ? new AttachmentStore() : undefined;
// Anexos gravados na casa de quem roda os agentes (Cloud: o usuário "dev", dono dos arquivos; o servidor roda como root).
function saveAttachments(id: string, files: readonly Attachment[]): string[] {
  const who = agentRunAs();
  const root = who ? join(who.home, '.devland', 'attachments') : attachmentsRoot();
  return asAgent(() => {
    pruneAttachments(root); // anexos de mais de 7 dias saem quando chegam novos
    return writeAttachments(root, id, files);
  }, who);
}
const spawnBin = config.inDocker ? undefined : runnableClaudeBin(process.env);
const spawn = spawnOn
  ? new SpawnService({
      writeFiles: saveAttachments,
      ...(config.inDocker ? { attachments } : { opener: createOpener(), cli: spawnBin ? createCliRunner(spawnBin) : undefined, attachments }),
      // Cloud: a conta escolhida na tela; sem escolha ("Automática"), a de mais folga (a mesma regra das sessões novas).
      localAgent: async () => {
        const who = agentRunAs();
        const a = await localAi.agent(who?.home ?? config.home, who);
        if (a) accounts.addDir(a.dir);
        return a;
      },
      accountDir: (id) => {
        // A conta "IA local" só entra quando escolhida pelo nome (ver localAgent): a escolha automática fica nas do Claude.
        const list = accounts.entries().filter((e) => !e.dir.endsWith(LOCAL_ACCOUNT_DIR) && !accounts.stateOf(e.dir));
        const a = (id && id !== 'auto' ? list.find((e) => e.id === id) : undefined) ?? (cloud ? list.find((e) => e.id === pickAccountId(list.map((x) => ({ id: x.id, dir: x.dir, isDefault: isDefaultDir(x.dir, config.home) })))) : undefined);
        return a && !isDefaultDir(a.dir, config.home) ? a.dir : undefined;
      },
    })
  : undefined;
// Ditado: no Docker quem transcreve é o auxiliar do host; no Node, o servidor, se achar o Whisper local.
const whisper = config.messages && !config.inDocker ? findWhisper() : undefined;
// Sem Whisper local (ex.: Cloud), a API da OpenAI transcreve se houver chave (OPENAI_API_KEY): opt-in, o áudio sai daqui.
const openAIKey = openAIKeyFromEnv();
const dictation = config.messages
  ? new DictationService(
      whisper && !('missing' in whisper)
        ? { transcriber: createWhisperTranscriber(whisper) }
        : openAIKey
          ? { transcriber: createOpenAITranscriber(openAIKey, process.env.DEVLAND_DICTATION_MODEL?.trim() || 'whisper-1') }
          : {},
    )
  : undefined;
const messages = config.messages
  ? new MessageRegistry({
      office,
      demoAgent: (id) => office.demoAgent(id),
      demoDeliver: (id, text) => office.deliverDemoMessage(id, text),
      codex: {
        run: codexBin ? createCodexQueueRunner(codexBin) : undefined,
        homeOf: (account) => accounts.entriesOf('codex').find((e) => e.id === account)?.detected.configDir,
      },
    })
  : undefined;
late.messages = messages;

// Terminal interativo (abrir/assumir sessões e encerrar agentes): opt-in com DEVLAND_PTY=1, só com bind local, fora
// do Docker, com node-pty e o executável do claude no PATH.
const claudeBinSetting = process.env.DEVLAND_CLAUDE_BIN?.trim();
const claudeBin = claudeBinFrom();
// Loja de plugins (Configurações): instala nas contas do Claude Code pelo CLI; rotas só para admin ou o próprio computador.
const pluginStore = claudeBin ? new PluginStore(claudeBin, () => accounts.entriesOf('claude').map((a) => a.dir)) : undefined;
// IA local (Ollama na pasta de dados): sobe sozinho se já estiver instalado; rotas só para admin ou o próprio computador.
const localAi = new LocalAi(config.dataDir);
void localAi.start();
setAiAuth((bearer) => localAi.tokens.find(bearer));
// Conta "IA local" já usada antes: as sessões dela aparecem no escritório desde a subida.
{
  const localDir = join(agentRunAs()?.home ?? config.home, LOCAL_ACCOUNT_DIR);
  if (existsSync(localDir)) accounts.addDir(localDir);
}
process.once('exit', () => localAi.stop());
// Agentes agendados: a cada 30 s, abre pelo Novo agente os agendamentos cuja hora chegou (no fuso de quem agendou).
const schedules = spawn ? new ScheduleStore(join(config.dataDir, 'schedules.json')) : undefined;
if (schedules && spawn) {
  schedules.load();
  const tickSchedules = () => {
    const now = Date.now();
    for (const s of dueSchedules(schedules.all(), now)) {
      schedules.markRun(s.id, now);
      const r = spawn.submit({ folder: s.folder, prompt: s.prompt, account: s.account, role: s.role, model: s.model });
      if ('error' in r) log.warn(tr('Agendamento em {0} não abriu: {1}', [s.folder, r.reason]));
      else log.info(tr('Agendamento: agente novo em {0} ({1}).', [s.folder, s.time]));
    }
  };
  setInterval(tickSchedules, 30_000).unref();
}
let spawnPty: SpawnPty | null = null;
let ptyScreen: ScreenFactory | undefined;
let ptyOff: string | undefined;
if (!ptyOptIn) ptyOff = ptyFlag ? tr('desligado por DEVLAND_PTY={0}', [ptyFlag]) : tr('desligado (ligue com DEVLAND_PTY=1)');
else if (config.inDocker) ptyOff = tr('indisponível no Docker (rode com npm start)');
else if (!config.terminal) ptyOff = tr('mesma trava do terminal ({0})', [terminalOffReason(process.env, config.host, config.inDocker)]);
else if (!claudeBin) ptyOff = claudeBinSetting ? tr('DEVLAND_CLAUDE_BIN não encontrado no PATH ({0})', [claudeBinSetting]) : tr('executável "claude" não encontrado no PATH (defina DEVLAND_CLAUDE_BIN)');
else if (!isExecutableFile(claudeBin)) ptyOff = tr('o executável do Claude Code não roda: {0} (confira o DEVLAND_CLAUDE_BIN)', [claudeBin]);
else {
  const loaded = await loadPty();
  spawnPty = loaded.spawn;
  ptyOff = loaded.reason;
  if (spawnPty) {
    const screen = await loadHeadlessScreen();
    ptyScreen = screen.create ?? undefined;
    if (screen.reason) log.warn(tr('Terminal interativo sem a tela completa ({0}): ao reconectar, modos como a colagem entre colchetes podem se perder.', [screen.reason]));
  }
}
// Os terminais ficam num processo à parte (pty/host.ts), que sobrevive ao reinício do servidor: os agentes continuam
// trabalhando e voltam com a mesma tela. DEVLAND_PTY_HOST=0 desliga; no Windows ainda ficam dentro do servidor.
let ptyHost: HostClient | undefined;
const hostFlag = process.env.DEVLAND_PTY_HOST?.trim();
if (spawnPty && process.platform !== 'win32' && !(hostFlag && !isTruthy(hostFlag))) {
  try {
    ptyHost = await connectPtyHost({ path: join(config.dataDir, 'pty.sock') });
  } catch (err) {
    log.warn(tr('Os terminais ficam dentro do servidor e param se ele reiniciar ({0}).', [errMsg(err)]));
  }
}
const ptys = spawnPty
  ? new PtyManager({
      spawn: ptyHost?.spawn ?? spawnPty,
      claudeBin: claudeBin ?? 'claude',
      codexBin: config.codex ? findExecutable('codex', process.env) : undefined,
      codexAccounts: () => accounts.entriesOf('codex').map((a) => ({ id: a.id, dir: a.dir, isDefault: false })),
      accounts: () => accounts.entries().map((a) => ({ id: a.id, dir: a.dir, isDefault: isDefaultDir(a.dir, config.home) })),
      // Sessão nova sem conta pedida (Novo, Nova sessão, primeiro agente): a conta conectada com mais folga (o maior uso entre 5 h e
      // semana, o menor vence); sem números, a padrão. Uma conversa em andamento fica na conta dela.
      pickAccount: pickAccountId,
      sessionOpen: (account, sessionId) => hub.current().agents.some((a) => a.account === account && a.sessionId === sessionId && a.status !== 'offline' && a.status !== 'done'),
      agent: (id) => {
        const a = office.get(id);
        return a && { id: a.id, kind: a.kind, account: a.account, sessionId: a.sessionId, cwd: office.roomPath(a.roomId) };
      },
      onChange: () => office.markDirty(),
      createScreen: ptyScreen,
    })
  : undefined;
late.ptys = ptys;
const restoredPtys = ptys && ptyHost ? ptys.restore(ptyHost.restored) : 0;
if (restoredPtys) log.info(tr('{0} terminal(is) seguiram rodando durante o reinício.', [restoredPtys]));
late.ptyOff = ptyOff;
// Troca automática de conta: agente cuja conta estourou o limite vai sozinho para a conta do Claude com mais folga (o mesmo
// caminho do botão "Continuar na <conta>"). Precisa do terminal interativo; DEVLAND_AUTO_SWITCH=0 desliga.
const autoSwitchFlag = process.env.DEVLAND_AUTO_SWITCH?.trim();
if (ptys && !(autoSwitchFlag && !isTruthy(autoSwitchFlag))) {
  const accountName = (id: string) => hub.current().accounts.find((a) => a.id === id)?.name ?? id;
  const switcher = new AutoSwitcher({
    switchAccount: (agentId, accountId, prompt) => ptys.switchAccount(agentId, accountId, prompt),
    onSwitched: (p) => {
      const text = tr('🔀 {0} ficou sem limite: o agente {1} continuou na {2}.', [accountName(p.from), p.agentId, accountName(p.to)]);
      log.info(text);
      office.noticeSystem(`autoswitch:${p.agentId}`, 'success', text);
    },
    connected: (id) => !cloud || existsSync(join(accounts.find(id)?.dir ?? '', '.credentials.json')),
    eligible: (agentId) => ptys.list().some((t) => t.agentId === agentId && t.exitedAt === undefined),
    onBlocked: (p) => office.noticeSystem(`autoswitch:${p.agentId}`, 'warn', tr('{0} ficou sem limite. O agente {1} roda fora do DevLand: abra o terminal dele e clique em "Continuar na {2}".', [accountName(p.from), p.agentId, accountName(p.to)])),
    onFailed: (p, err) => log.warn(tr('Não deu para trocar o agente {0} de conta sozinho: {1}', [p.agentId, errMsg(err)])),
  });
  hub.onSnapshot((snap) => switcher.check(snap.agents, snap.accounts, snap.serverTime));
  // O snapshot só sai quando algo muda: com todos parados, conferir também de tempos em tempos.
  setInterval(() => {
    const snap = hub.current();
    switcher.check(snap.agents, snap.accounts, Date.now());
  }, 30_000).unref();
}
// DevLand Cloud: conectar contas pela web roda os logins num terminal escondido, como o usuário dos agentes.
const agentUser = agentRunAs();
// Cloud: o tap de uso (cartões de 5 h e semana) entra sozinho no statusLine de cada conta do Claude Code.
const usageTapPath = join(config.rootDir, 'scripts', 'statusline-tap.mjs');
if (cloud && agentUser) ensureUsageTap(config.claudeDirs, usageTapPath);
// Cloud: uso de toda conta conectada, mesmo sem sessão (consulta com o login da conta; a cada 3 min).
const pollUsage = () => {
  for (const e of accounts.entries()) void fetchOAuthUsage(e.dir).then((u) => u && accounts.setUsage(e.id, u));
};
if (cloud) {
  setTimeout(pollUsage, 5_000).unref();
  setInterval(pollUsage, 180_000).unref();
}
// Cloud: mensagens e permissões pelo escritório dependem de plugins do Claude Code (marketplace = a pasta do DevLand na imagem).
const pluginsReady: Promise<void> = cloud && agentUser && claudeBin ? ensureDevLandPlugins(config.claudeDirs, claudeBin, config.rootDir) : Promise.resolve();
if (cloud && spawnPty && claudeBin && agentUser) {
  late.connect = new ConnectService({
    spawn: spawnPty,
    home: agentUser.home,
    env: process.env,
    claudeBin,
    codexBin: findCodexBin(process.env),
    ghBin: findExecutable('gh'),
    onCodexDir: (dir) => accounts.setState(dir, undefined),
    onClaudeDir: (dir) => {
      // A conta nova recebe a mesma permissão de push/merge que as outras já têm.
      const others = accounts.allEntries().filter((e) => e.provider === 'claude' && e.dir !== dir).map((e) => e.dir);
      if (gitPushAllowed(others)) setGitPush([dir], true);
      accounts.setState(dir, undefined);
      accounts.addDir(dir);
      ensureUsageTap([dir], usageTapPath);
      pollUsage(); // o cartão já aparece com o uso, sem esperar a próxima volta nem um agente
      void ensureDevLandPlugins([dir], claudeBin, config.rootDir);
    },
    onChange: () => office.markDirty(),
  });
}

/** Pastas de projeto conhecidas: as salas do escritório e, no Cloud, as de /workspace. */
function projectDirs(): string[] {
  return [...hub.current().rooms.map((r) => r.path), ...(cloud ? workspaceFolders(WORKSPACE).map((f) => f.path) : [])].filter((p) => p !== WORKSPACE);
}
const autoPull = new AutoPull({
  file: join(config.dataDir, 'autopull.json'),
  dirs: projectDirs,
  isBusy: (dir) => {
    const { rooms, agents: open } = hub.current();
    // Vale também o agente aberto numa pasta acima (ex.: /workspace), que pode estar mexendo nesta.
    const inside = new Set(rooms.filter((r) => r.path === dir || r.path.startsWith(`${dir}/`) || dir.startsWith(`${r.path}/`)).map((r) => r.id));
    return open.some((a) => inside.has(a.roomId) && (a.status === 'working' || a.status === 'shell' || a.status === 'waiting'));
  },
});
setInterval(() => void autoPull.tick().catch((e: unknown) => log.info(`autopull: ${e instanceof Error ? e.message : String(e)}`)), 60_000).unref();

if (config.demo) office.setDemo(true);
// As fontes síncronas (a do Claude Code) terminam o boot aqui, antes de o hub começar a transmitir.
void agents.start();
accounts.start();
hub.start();
if (timeline) {
  timeline.start();
  timeline.ingest(hub.current());
}
permissions?.start();
codexAppServer?.start();
messages?.start();
stats.start();
updates.start();
updates.startAuto();
worldUplink?.start();
const ticker = setInterval(() => {
  try {
    office.tick();
  } catch (err) {
    log.warnOnce(`tick:${errMsg(err)}`, tr('Falha no relógio do escritório: {0}', [errMsg(err)]));
  }
}, 250);

// Prévia num domínio próprio (Cloud): DEVLAND_PREVIEW_URL = endereço público (https://preview.seu-dominio), servido pela
// porta DEVLAND_PREVIEW_PORT (4749). Sem ela, a prévia segue pelo caminho /preview/ do próprio DevLand.
const previewOrigin = (() => {
  const raw = (process.env.DEVLAND_PREVIEW_URL ?? process.env.HABBLAUD_PREVIEW_URL ?? '').trim().replace(/\/+$/, '');
  try {
    const u = new URL(raw);
    return /^https?:$/.test(u.protocol) && u.hostname ? u.origin : undefined;
  } catch {
    return undefined;
  }
})();
const previewHostPort = Number(process.env.DEVLAND_PREVIEW_PORT ?? 4749);
const preview = createPreview({ blockedPorts: () => [config.port, config.remote?.port ?? 0, previewHostPort] });
if (previewOrigin) startPreviewHost({ port: previewHostPort, host: config.remote?.host ?? '0.0.0.0', preview, log: (m) => log.info(m) });
// Rodar o projeto para a prévia: só pastas das salas do escritório (ou dentro de /workspace no Cloud).
const devRunner = new DevRunner({
  allowed: (folder) => (cloud && (folder === WORKSPACE || folder.startsWith(`${WORKSPACE}/`)) && folder !== WORKSPACE) || hub.current().rooms.some((r) => r.path === folder),
});
process.once('exit', () => devRunner.stopAll());
// Navegador do DevLand: um Chrome sem janela que a pessoa vê e usa no painel e que os agentes usam pela API (abas, print,
// clicar, digitar). Com o terminal ligado e fora do Docker (abre sites e roda scripts neles). No Cloud roda o Chromium
// da imagem como o usuário dos agentes. Sem navegador instalado, o painel diz o que instalar. DEVLAND_BROWSER=0 desliga.
const browserFlag = process.env.DEVLAND_BROWSER?.trim();
const browserUser = cloud ? agentRunAs() : undefined;
// Como root e sem usuário dos agentes não abre: seria um navegador sem isolamento com poder total.
const browser = !config.inDocker && config.terminal && !(cloud && !browserUser && process.getuid?.() === 0) && !(browserFlag && !isTruthy(browserFlag))
  ? new BrowserService({ profileDir: browserUser ? join(browserUser.home, '.devland-browser') : join(config.dataDir, 'browser-profile'), dataDir: config.dataDir, runAs: browserUser, log: (m) => log.info(m) })
  : undefined;
process.once('exit', () => browser?.stop());
const projectSizes = createProjectSizes();

const api = createApiHandler({
  sealedLocal: !!cloud && !!agentRunAs(),
  preview,
  previewOrigin,
  renameRoom: (id, name) => {
    const path = office.roomPath(id);
    if (!path) return undefined;
    roomAliases.set(path, name);
    office.refreshRoomNames();
    return office.roomName(id);
  },
  office,
  hub,
  accounts,
  sources: () => agents.sources(),
  version: config.version,
  inDocker: config.inDocker,
  terminal: config.terminal,
  terminals,
  sessions: history,
  timeline: createTimelineHandler({ dir: timelineDir, recording: !!timeline }),
  permissions: permissions ? createPermissionRoutes(permissions) : undefined,
  messages: messages ? createMessageRoutes(messages, deliveryFiles ? (root) => deliveryFiles.list(root) : undefined, attachments && { store: attachments, save: saveAttachments }) : undefined,
  // DevLand Cloud: o terminal interativo também pela porta com login, para quem tem a permissão "terminal".
  pty: ptys ? createPtyRoutes(ptys, cloud ? (req) => isRemoteRequest(req) && remoteAllows(req, 'terminal') : undefined) : undefined,
  spawn,
  schedules,
  plugins: pluginStore,
  localAi,
  mcp: claudeBin ? new McpStore(claudeBin, () => accounts.entriesOf('claude').map((a) => a.dir), join(config.dataDir, 'mcp-names.json')) : undefined,
  ghBin: findExecutable('gh'),
  projectDirs,
  autoPull,
  devRunner,
  resumeWithMessage: ptys ? (id, text) => ptys.sendMessage(id, withPreviewHint(text)) : undefined,
  onPreviewFail: (reason) => office.noticeSystem('preview-fail', 'warn', tr('🌐 A prévia não abriu: {0}', [reason])),
  onPreviewOpen: (port) => {
    // Com o navegador do DevLand, a prévia pedida pelo agente abre numa aba dele (endereço de verdade, sem proxy).
    if (browser?.binary) {
      browser.open(`http://localhost:${port}`).then(
        () => office.noticeSystem('preview', 'info', tr('🌐 Abrindo o site (localhost:{0}) no navegador do DevLand.', [port]), { browser: true }),
        () => office.noticeSystem('preview', 'info', tr('🌐 Abrindo a prévia do site na porta {0}.', [port]), { previewPort: port }),
      );
      return;
    }
    office.noticeSystem('preview', 'info', tr('🌐 Abrindo a prévia do site na porta {0}.', [port]), { previewPort: port });
  },
  browser: browser ? createBrowserRoutes({ browser, devRunner, remoteOk: cloud ? (req) => isRemoteRequest(req) && remoteAllows(req, 'terminal') : undefined, onOpened: () => office.noticeSystem('browser', 'info', tr('🌐 Um agente abriu uma página no navegador do DevLand.'), { browser: true }) }) : undefined,
  attachments,
  dictation,
  deliveries,
  files: deliveryFiles,
  spawnFolders: async () => {
    const snap = hub.current();
    const last = new Map<string, number>();
    for (const a of snap.agents) last.set(a.roomId, Math.max(last.get(a.roomId) ?? 0, a.lastEventAt ?? 0));
    const rooms = snap.rooms.filter((r) => !isDemoId(r.id)).map((r) => ({ path: r.path, lastAt: last.get(r.id) ?? 0 }));
    const recent = recentFolders(history ? await history.list().catch(() => []) : [], rooms);
    // A raiz /workspace não é projeto (só guarda os projetos clonados): não aparece como opção de pasta.
    return cloud ? mergeFolders(recent, workspaceFolders(WORKSPACE)).filter((f) => f.path.replace(/\/+$/, '') !== WORKSPACE) : recent;
  },
  codexLive,
  projects: () => {
    const snap = hub.current();
    return projectSizes(groupProjects({ rooms: snap.rooms.filter((r) => !isDemoId(r.id)), agents: [] }).map((g) => g.root));
  },
  externalLive: external,
  codexHookKey,
  stats,
  push,
  updates: config.cloudVersion ? Object.assign(updates, { configure: configureVelix }) : updates,
  remote: config.remote ? { is: isRemoteRequest, allows: remoteAllows, isAdmin: cloud?.isAdmin, userId: cloud?.userId } : undefined,
  world: world ? createWorldRoutes(world, worldViewer, worldSocial) : undefined,
});

const server = http.createServer();
let closeVite: (() => Promise<void>) | undefined;

function parseUrl(req: http.IncomingMessage): URL {
  try {
    return new URL(req.url ?? '/', 'http://localhost');
  } catch {
    return new URL('/', 'http://localhost');
  }
}

/** Quem atende o que não é /api: o Vite (dev) ou os arquivos de dist/client (produção). */
let fallback: (req: http.IncomingMessage, res: http.ServerResponse, url: URL) => void;
if (config.dev) {
  // Import dinâmico: o bundle de produção nunca carrega o Vite.
  const { createServer } = await import('vite');
  const vite = await createServer({
    configFile: join(config.rootDir, 'vite.config.ts'),
    server: { middlewareMode: true, ws: { server } },
    appType: 'spa',
  });
  closeVite = () => vite.close();
  fallback = (req, res) => vite.middlewares(req, res);
} else {
  const serveStatic = createStaticHandler(join(config.rootDir, 'dist', 'client'));
  fallback = (req, res, url) => serveStatic(req, res, url.pathname);
}

// Marca customizada (<pasta de dados>/brand/) vem antes do cliente padrão, no dev, na produção e na porta remota.
const brand = createBrandHandler(config.dataDir);

// Host/Origin/Content-Type: barra DNS rebinding e CSRF antes de qualquer rota (inclusive o Vite).
const guard = createRequestGuard({ allowedHosts: config.allowedHosts, looseLoopbackOrigin: config.dev });

server.on('request', (req, res) => {
  const url = parseUrl(req);
  try {
    if (guard(req, res)) return;
    if (preview.handle(req, res, url)) return;
    if (!api(req, res, url) && !brand(req, res, url.pathname)) fallback(req, res, url);
  } catch (err) {
    log.warn(tr('Erro ao responder {0} {1}: {2}', [req.method, url.pathname, errMsg(err)]));
    if (!res.headersSent) sendJson(res, 500, { error: tr('erro interno') });
    else res.destroy();
  }
});

server.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EADDRINUSE') log.error(tr('A porta {0} já está em uso (defina DEVLAND_PORT para usar outra).', [config.port]));
  else log.error(tr('Erro no servidor HTTP: {0}', [errMsg(err)]));
  process.exit(1);
});

/**
 * Porta remota (celular na rede local): o mesmo app, mas toda requisição passa pelo login (http/remote.ts) antes da
 * API. A porta principal segue só local; quem separa as duas é a porta em que a conexão chegou.
 */
let remoteListener: RemoteListener | undefined;
if (config.remote) {
  const remote = config.remote;
  const gate = createRemoteGate({
    config: remote,
    sessions: remoteSessions!,
    secure: cloud ? viaHttps : !!remote.tls,
    trustProxy: remote.trustProxy,
    caFile: remote.tls?.caFile,
    cloud: cloud?.gate,
    selfAuth: preview.verify,
  });
  remoteListener = startRemoteListener(
    remote,
    (req, res) => {
      const url = parseUrl(req);
      try {
        if (guard(req, res)) return;
        // A ligação com um computador se autentica pela chave dela, não pelo login da página.
        if (linkReceiver?.(req, res, url)) return;
        if (gate(req, res, url)) return;
        if (preview.handle(req, res, url)) return;
        if (cloud?.api(req, res, url)) return;
        if (!api(req, res, url) && !brand(req, res, url.pathname)) fallback(req, res, url);
      } catch (err) {
        log.warn(tr('Erro ao responder (remoto) {0} {1}: {2}', [req.method, url.pathname, errMsg(err)]));
        if (!res.headersSent) sendJson(res, 500, { error: tr('erro interno') });
        else res.destroy();
      }
    },
    log,
    config.allowedHosts,
  );
  remoteListener.server.once('listening', () => {
    if (cloud) {
      log.info(tr('   DevLand Cloud: login com usuários na porta {0} (HTTP, para ficar atrás do proxy com HTTPS).', [remote.port]));
      const smtp = mailConfigFromEnv();
      log.info(smtp ? tr('   Esqueci a senha: ligado (e-mail por {0}:{1}).', [smtp.host, smtp.port]) : tr('   Esqueci a senha: desligado (defina SMTP_HOST, SMTP_USER, SMTP_PASS e SMTP_FROM para enviar o e-mail).'));
      log.info(whisper && !('missing' in whisper) ? tr('   Ditado: Whisper local.') : openAIKey ? tr('   Ditado: API da OpenAI (o áudio vai para a OpenAI).') : tr('   Ditado: desligado (defina OPENAI_API_KEY para transcrever pela OpenAI).'));
      const code = cloud.setupCode();
      if (code) log.info(tr('   DevLand Cloud: primeiro acesso. Abra /setup e use o código de instalação {0}', [code]));
      return;
    }
    const allow = [...remote.allow].join(', ') || tr('só ver');
    const where = config.inDocker ? tr('publicada pelo DEVLAND_REMOTE_BIND') : remote.host;
    const scheme = remote.tls ? 'HTTPS' : tr('HTTP SEM criptografia (DEVLAND_REMOTE_INSECURE_HTTP)');
    log.info(tr('   Acesso remoto: ligado na porta {0} ({1}), {2}, com login; libera: {3}.', [remote.port, where, scheme, allow]));
    if (remote.trustProxy.size) log.info(tr('   Acesso remoto: confia em {0} como proxy (X-Forwarded-For e X-Forwarded-Proto).', [[...remote.trustProxy].join(', ')]));
    for (const bad of remote.trustProxyInvalid) log.warn(tr('   Acesso remoto: DEVLAND_REMOTE_TRUST_PROXY ignorou "{0}" (não é um endereço IP).', [bad]));
    if (remote.allow.has('spawn') && !spawn) log.warn(tr('   Acesso remoto: "spawn" liberado, mas o Novo agente está desligado (ligue com DEVLAND_PTY=1).'));
  });
} else if (config.remoteWarning) {
  log.warn(`   ${config.remoteWarning}.`);
}

server.listen(config.port, config.host, () => {
  const host = config.host === '0.0.0.0' || config.host === '::' ? 'localhost' : config.host;
  log.info(tr('🏢 DevLand {0}{1}{2} em http://{3}:{4}', [config.version, config.dev ? ' (dev)' : '', config.inDocker ? ' (docker)' : '', host, config.port]));
  const list = accounts.entries();
  if (!list.length) log.warn(tr('Nenhuma pasta do Claude Code encontrada (defina DEVLAND_CLAUDE_DIRS).'));
  for (const dir of codexDirsRefused(process.env, config.home)) {
    log.warn(tr('{0} é uma pasta do Codex, não do Claude Code: fica fora das contas do Claude Code.', [dir]));
  }
  for (const a of list) {
    const src = agents.sources().find((s) => s.label === a.id);
    const usage = accounts.usageView(a.id).status;
    log.info(tr('   Conta {0} ({1}): {2} sessão(ões) aberta(s) · uso: {3} · {4}', [a.detected.short, a.id, src?.sessions ?? 0, usage, a.dir]));
  }
  if (codex) {
    const codexAccounts = codex.accountEntries();
    const open = codex.sources().reduce((n, s) => n + s.sessions, 0);
    log.info(tr('   Codex: {0} conta(s), {1} sessão(ões) aberta(s).', [codexAccounts.length, open]));
    for (const a of codexAccounts) {
      log.info(tr('   Conta {0} do Codex ({1}): uso: {2} · {3}', [a.detected.short, a.id, accounts.usageView(a.id).status, a.detected.configDir]));
    }
    // Sem o binário, o próprio serviço já avisou no start().
    if (!codexAppServer) log.info(tr('   Aprovação do codex no terminal pelo escritório: desligada ({0}).', [codexAppServerOffReason(process.env, config.host, config.inDocker)]));
    else if (codexAppServerBin) log.info(tr('   Aprovação do codex no terminal pelo escritório: pelo daemon do app-server, quando o codex o deixar no ar ({0}).', [codexAppServerBin]));
  } else {
    log.info(tr('   Codex: {0}.', [config.codex ? tr('nenhuma pasta do Codex encontrada (defina DEVLAND_CODEX_DIRS)') : tr('desligado (DEVLAND_CODEX=0)')]));
  }
  if (grok) {
    const open = grok.sources().reduce((n, s) => n + s.sessions, 0);
    log.info(tr('   Grok Build: {0} conta(s), {1} sessão(ões) aberta(s).', [grokDirs.length, open]));
  } else {
    log.info(tr('   Grok Build: {0}.', [config.grok ? tr('nenhuma pasta do Grok Build encontrada (defina DEVLAND_GROK_DIRS)') : tr('desligado (DEVLAND_GROK=0)')]));
  }
  const oc = config.opencode;
  if (oc) log.info(tr('   OpenCode: ligado em {0} ({1}).', [oc.url, oc.password ? tr('com senha') : tr('sem senha')]));
  else if (config.opencodeWarning) log.warn(`   ${config.opencodeWarning}`);
  log.info(tr('   Agentes externos: {0}.', [external ? tr('aceitos em POST /api/external/events (scripts/agent-event.mjs)') : tr('desligados (DEVLAND_EXTERNAL=0)')]));
  if (office.isDemo()) log.info(tr('   Modo demonstração ligado (agentes simulados misturados aos reais).'));
  if (config.terminal) log.info(tr('   Terminal: ligado (acesso só local).'));
  else log.info(tr('   Terminal: desligado ({0}).', [terminalOffReason(process.env, config.host, config.inDocker)]));
  log.info(ptys ? tr('   Terminal interativo: ligado ({0}).', [claudeBin]) : tr('   Terminal interativo: {0}.', [ptyOff ?? tr('desligado')]));
  log.info(
    !spawn
      ? tr('   Novo agente: desligado ({0}).', [!ptyOptIn ? tr('ligue com DEVLAND_PTY=1') : tr('mesma trava das mensagens')])
      : config.inDocker
        ? tr('   Novo agente: ligado, pelo auxiliar do host (deixe npm run codex:bridge rodando no computador).')
        : spawnBin
          ? tr('   Novo agente: ligado ({0} --bg; pasta ainda não confiável abre no app do Claude).', [spawnBin])
          : tr('   Novo agente: ligado, só pelo app do Claude (claude não encontrado no PATH).'),
  );
  log.info(timeline ? tr('   Linha do tempo (timelapse): gravando em {0}.', [timelineDir]) : tr('   Linha do tempo (timelapse): gravação desligada (DEVLAND_TIMELINE).'));
  log.info(tr('   Responder pelo escritório: {0}.', [config.terminal ? tr('ligado (precisa do mod: npm run mod:install; ou do hook antigo: npm run hooks:install)') : tr('desligado (mesma trava do terminal)')]));
  log.info(
    config.messages
      ? tr('   Mensagens pelo escritório: ligadas (precisa do plugin devland-mensagens: npm run mod:install).')
      : tr('   Mensagens pelo escritório: desligadas ({0}).', [messagesOffReason(process.env, config.host, config.inDocker)]),
  );
  if (config.messages) {
    log.info(
      codexBin
        ? tr('   Mensagens ao Codex: pelo codex queue ({0}).', [codexBin])
        : config.inDocker
          ? tr('   Mensagens ao Codex: pelo auxiliar do host (deixe npm run codex:bridge rodando no Mac).')
          : tr('   Mensagens ao Codex: sem o binário do Codex (codex no PATH ou DEVLAND_CODEX_BIN); o auxiliar npm run codex:bridge também serve.'),
    );
  }
  if (config.world.warning) log.warn(`   ${config.world.warning}.`);
  log.info(
    !world
      ? tr('   Habblaud World: escondido (HABBLAUD_WORLD=0).')
      : !config.world.url
        ? tr('   Habblaud World: desligado (HABBLAUD_WORLD_URL recusada).')
        : tr('   Habblaud World: {0}, conta neste computador: {1}{2}.', [
            config.world.defaultUrl ? tr('{0} (padrão)', [config.world.url]) : config.world.url,
            world.state(),
            config.terminal ? '' : tr(' (só leitura: a trava do terminal está desligada)'),
          ]),
  );
  log.info(
    updates.enabled
      ? config.cloudVersion
        ? tr('   Versão nova: verificando as tags de ghcr.io/{0} a cada 6 h{1}.', [config.repo, velix ? tr(' (botão Atualizar ligado ao Velix)') : tr(' (sem DEVLAND_VELIX_*: só avisa)')])
        : tr('   Versão nova: verificando as releases de github.com/{0} a cada 6 h.', [config.repo])
      : tr('   Versão nova: verificação desligada ({0}).', [config.repo ? 'DEVLAND_UPDATE_CHECK' : tr('package.json sem repositório no GitHub')]),
  );
});

// Cloud: a versão baixada (<dados>/app) só vale se o servidor ficar de pé; passado 1 minuto no ar, tira o marcador de "subindo".
if (cloud) setTimeout(() => rmSync(join(config.dataDir, 'app', 'booting'), { force: true }), 60_000).unref();

// Cloud: guarda quem está ativo (a cada 10 s) e retoma essas conversas ao subir; congela a lista ao encerrar, antes de os
// processos morrerem junto com o container.
let persistLive = true;
if (cloud && agentUser && ptys) {
  const liveFile = join(config.dataDir, 'live-agents.json');
  const wasLive = loadLiveAgents(liveFile);
  const liveNow = (): LiveAgent[] => {
    const snap = hub.current();
    const out: LiveAgent[] = [];
    for (const a of snap.agents) {
      const cwd = snap.rooms.find((r) => r.id === a.roomId)?.path;
      // A raiz /workspace não é projeto: conversa aberta lá não volta sozinha a cada reinício (criava a sala "workspace").
      if (a.kind === 'main' && a.sessionId && a.status !== 'offline' && cwd && cwd !== WORKSPACE && !isDemoId(a.id)) out.push({ account: a.account, sessionId: a.sessionId, cwd });
    }
    return dedupeLive(out);
  };
  // Só depois de os plugins estarem instalados: uma sessão que começa antes deles nunca carrega o plugin de mensagens.
  // Terminais da rodada anterior que ficaram vivos (a atualização nativa reinicia só o Node): encerra antes de retomar,
  // senão a mesma conversa voltava 2, 3 vezes no escritório (pty/orphans.ts).
  const orphans = killOrphanResumes();
  if (orphans.size) log.info(tr('Encerrei {0} terminal(is) da rodada anterior para retomar cada conversa uma vez só.', [orphans.size]));
  const recentlyWritten = (sessionId: string): boolean => {
    const path = locateTranscript(join(config.claudeDirs[0] ?? '', 'projects', '-', `${sessionId}.jsonl`), config.claudeDirs);
    try {
      if (!path) return false;
      const at = statSync(path).mtimeMs;
      // No Cloud, o que foi gravado antes de este servidor subir era do container anterior: não há quem o mantenha vivo,
      // então retoma (senão justamente quem estava trabalhando sumia depois de reimplantar).
      if (cloud && agentRunAs() && at < Date.now() - process.uptime() * 1000) return false;
      return Date.now() - at < 3 * 60_000;
    } catch {
      return false;
    }
  };
  const transcriptOf = (sessionId: string) => locateTranscript(join(config.claudeDirs[0] ?? '', 'projects', '-', `${sessionId}.jsonl`), config.claudeDirs);
  void pluginsReady.then(() =>
    setTimeout(() => {
      const present = new Set(liveNow().map((a) => a.sessionId));
      for (const saved of wasLive) {
        // A pasta do histórico manda: a lista salva já veio trocada uma vez e repetia o erro a cada reinício.
        const a = { ...saved, cwd: transcriptCwd(transcriptOf(saved.sessionId)) ?? saved.cwd };
        // Órfão encerrado acima: volta aqui, uma vez. Fora isso, quem já está no escritório ou foi gravado há pouco
        // (viva em outro lugar, ex.: o serviço de segundo plano do Claude) não é retomada por cima.
        if (a.cwd === WORKSPACE || ptys.holds(a.account, a.sessionId)) continue;
        if (!orphans.has(a.sessionId) && (present.has(a.sessionId) || recentlyWritten(a.sessionId))) continue;
        try {
          ptys.resume(a);
          log.info(tr('Retomando a conversa {0} em {1}.', [a.sessionId, a.cwd]));
        } catch (err) {
          log.warn(tr('Não deu para retomar {0}: {1}', [a.sessionId, errMsg(err)]));
        }
      }
    // 15 s: dá tempo de o escritório ver as sessões que seguem vivas (ex.: as de segundo plano) antes de decidir.
    }, 15_000).unref(),
  );
  const liveBootAt = Date.now();
  // Primeiro agente automático: DESLIGADO por padrão (criava um agente avulso em /workspace a cada reimplantação, e as pessoas
  // reclamavam do agente "novo" a cada abertura). DEVLAND_AUTO_AGENT=1 liga: com o escritório vazio ao subir, abre um agente
  // em /workspace, como o botão "Abrir terminal". Só com uma conta do Claude conectada.
  void pluginsReady.then(() =>
    setTimeout(() => {
      // Se havia conversas para retomar, elas já estão voltando: o primeiro agente avulso só nasce com o escritório mesmo vazio.
      if (process.env.DEVLAND_AUTO_AGENT !== '1' || liveNow().length > 0 || wasLive.length > 0) return;
      if (!config.claudeDirs.some((d) => existsSync(join(d, '.credentials.json')))) return;
      try {
        ptys.create({ cwd: '/workspace' });
        log.info(tr('Escritório vazio: abri um primeiro agente em /workspace.'));
      } catch (err) {
        log.warn(tr('Não deu para abrir o primeiro agente: {0}', [errMsg(err)]));
      }
    }, 30_000).unref(),
  );
  setInterval(() => {
    // Só depois de as conversas retomadas aparecerem (senão a foto perderia quem ainda está voltando).
    if (!persistLive || shuttingDown || Date.now() - liveBootAt < 45_000) return;
    try {
      saveLiveAgents(liveFile, withResuming(liveNow(), wasLive, Date.now() - liveBootAt));
    } catch (err) {
      log.warnOnce('live-agents', tr('Não deu para guardar os agentes ativos: {0}', [errMsg(err)]));
    }
  }, 10_000).unref();
}

// Local (Mac/PC, fora do Cloud): os terminais abertos pelo DevLand morrem quando ele reinicia (atualização, queda, reinício do
// serviço). Guarda as conversas desses terminais e, ao subir, retoma cada uma (`claude --resume`, na mesma pasta e conta).
// Sessões abertas noutro terminal não entram: essas continuam vivas lá. DEVLAND_RESUME_ON_START=0 desliga.
if (!cloud && ptys && !(process.env.DEVLAND_RESUME_ON_START?.trim() && !isTruthy(process.env.DEVLAND_RESUME_ON_START.trim()))) {
  const localLiveFile = join(config.dataDir, 'pty-sessions.json');
  const wasOpen = loadLiveAgents(localLiveFile);
  const bootAt = Date.now();
  const ownNow = (): LiveAgent[] => {
    const out: LiveAgent[] = [];
    for (const t of ptys.list()) {
      if (t.exitedAt !== undefined) continue;
      const a = office.get(t.agentId);
      const sessionId = a?.sessionId || t.resumed;
      if (sessionId && t.cwd) out.push({ account: t.account, sessionId, cwd: t.cwd });
    }
    return dedupeLive(out);
  };
  if (wasOpen.length) {
    setTimeout(() => {
      // A mesma conversa aberta noutra conta (ex.: o app do Claude reabriu na conta antiga) não conta: compara conta e sessão.
      const present = new Set(hub.current().agents.filter((a) => a.status !== 'offline' && a.status !== 'done').map((a) => `${a.account}:${a.sessionId}`));
      for (const a of wasOpen) {
        if (present.has(`${a.account}:${a.sessionId}`) || ptys.holds(a.account, a.sessionId)) continue;
        try {
          ptys.resume(a);
          log.info(tr('Retomando a conversa {0} em {1}.', [a.sessionId, a.cwd]));
        } catch (err) {
          log.warn(tr('Não deu para retomar {0}: {1}', [a.sessionId, errMsg(err)]));
        }
      }
    }, 8_000).unref();
  }
  setInterval(() => {
    if (!persistLive || shuttingDown) return;
    try {
      saveLiveAgents(localLiveFile, withResuming(ownNow(), wasOpen, Date.now() - bootAt));
    } catch (err) {
      log.warnOnce('pty-sessions', tr('Não deu para guardar os agentes ativos: {0}', [errMsg(err)]));
    }
  }, 5_000).unref();
}

let shuttingDown = false;
function shutdown(signal: string): void {
  if (shuttingDown) return;
  shuttingDown = true;
  persistLive = false;
  log.info(tr('Encerrando ({0})…', [signal]));
  clearInterval(ticker);
  stats.stop();
  agents.stop();
  accounts.stop();
  hub.stop();
  terminals?.stop();
  browser?.stop();
  timeline?.stop();
  codexAppServer?.stop();
  permissions?.stop();
  messages?.stop();
  ptys?.stopAll();
  ptyHost?.close();
  updates.stop();
  worldViewer?.stop();
  worldUplink?.stop();
  world?.stop();
  names.flush();
  void closeVite?.();
  remoteListener?.close();
  // Atualização no Cloud: 75 pede ao entrypoint para subir só o servidor de novo, sem reiniciar o container.
  const code = signal === 'update' && process.env.DEVLAND_SUPERVISED === '1' ? 75 : 0;
  // Um pull pela metade deixaria as alterações só no stash: espera o git terminar (até 8 s).
  const exit = () => void Promise.race([gitIdle(), new Promise((ok) => setTimeout(ok, 8_000))]).then(() => process.exit(code));
  server.close(exit);
  setTimeout(exit, 1_500).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
// Ctrl+Break no console do Windows (no macOS e no Linux o Node só ignora o registro).
process.on('SIGBREAK', () => shutdown('SIGBREAK'));
