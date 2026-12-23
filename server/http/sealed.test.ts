import { describe, expect, it } from 'vitest';
import { isAgentPath } from './app';

describe('porta local do Cloud', () => {
  it('só atende o que os agentes usam', () => {
    for (const p of ['/api/permissions', '/api/permissions/abc/wait', '/api/mod/inbox', '/api/mod/summary', '/api/codex/events', '/api/external/events', '/api/health', '/api/browser/open', '/api/preview/open']) expect(isAgentPath(p), p).toBe(true);
    for (const p of ['/api/pty', '/api/permissions/abc', '/api/permissions/abc/decision', '/api/plugins/install', '/api/mcp', '/api/ai/api-tokens', '/api/dash/push', '/api/dash/merge', '/api/spawn', '/api/spawn/attachments', '/api/messages', '/api/stream']) expect(isAgentPath(p), p).toBe(false);
  });
});
