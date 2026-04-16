export async function register() {
  // Node 25+ has a broken global localStorage when --localstorage-file is not set.
  // Patch it with a no-op implementation to prevent crashes.
  if (typeof globalThis.localStorage !== 'undefined') {
    const ls = globalThis.localStorage;
    if (typeof ls.getItem !== 'function') {
      const store = new Map<string, string>();
      globalThis.localStorage = {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => store.set(key, String(value)),
        removeItem: (key: string) => store.delete(key),
        clear: () => store.clear(),
        get length() { return store.size; },
        key: (index: number) => [...store.keys()][index] ?? null,
      } as Storage;
    }
  }

  // Soul template cache — pre-load all 12 character.md files on boot
  // so the first chat:message doesn't pay disk I/O latency.
  if (process.env.NEXT_RUNTIME !== 'edge') {
    try {
      const { warmTemplateCache } = await import('@/lib/soul/assemble');
      warmTemplateCache();
    } catch (err) {
      console.warn('[soul] warmTemplateCache failed:', err);
    }
  }

  // Heartbeat scheduler — runs every 60s in Node.js runtime only.
  // Reference: paperclip-reference/server/src/services/heartbeat.ts :: tickTimers()
  if (process.env.NEXT_RUNTIME !== 'edge') {
    // Delay start by 10s to let the server fully initialize before hitting the DB.
    setTimeout(() => {
      const HEARTBEAT_INTERVAL_MS = 60_000;

      const tick = async () => {
        try {
          const { checkAndTriggerHeartbeats, checkAndTickRoutines } = await import('@/lib/heartbeat-service');
          const [hbResult, routineResult] = await Promise.all([
            checkAndTriggerHeartbeats(),
            checkAndTickRoutines(),
          ]);
          if (hbResult.enqueued > 0) {
            console.log(`[HEARTBEAT] tick: checked=${hbResult.checked} enqueued=${hbResult.enqueued} skipped=${hbResult.skipped}`);
          }
          if (routineResult.enqueued > 0) {
            console.log(`[ROUTINES] tick: checked=${routineResult.checked} enqueued=${routineResult.enqueued} skipped=${routineResult.skipped}`);
          }
        } catch (err) {
          console.error('[HEARTBEAT] tick error:', err);
        }
      };

      // Run immediately on startup, then every 60s
      tick();
      setInterval(tick, HEARTBEAT_INTERVAL_MS);
    }, 10_000);

    // R1: Task Sweeper — cleans up stale RUNNING/QUEUED tasks, reconciles agent status.
    // Pattern: Multica server/cmd/server/runtime_sweeper.go (30s interval, timeout-based cleanup)
    // COCREATORS uses 60s interval since we run in-process (no daemon latency).
    setTimeout(() => {
      const SWEEP_INTERVAL_MS = 60_000;

      const sweepTick = async () => {
        try {
          const { sweepStaleTasks } = await import('@/lib/task-sweeper');
          await sweepStaleTasks();
        } catch (err) {
          console.error('[SWEEPER] tick error:', err);
        }
      };

      sweepTick(); // Run once on boot
      setInterval(sweepTick, SWEEP_INTERVAL_MS);
    }, 20_000); // Start 20s after boot

    // Wiki Maintainer — elke 15 minuten synchroniseert de Company Wiki
    // met alle interacties sinds de vorige run (CRUD + chat + kanban + CRM
    // activity + sales + facturen + agent tasks + time entries).
    // Skipt automatisch als de vorige run nog bezig is.
    setTimeout(() => {
      const WIKI_INTERVAL_MS = 15 * 60_000;
      let wikiRunning = false;

      const wikiTick = async () => {
        if (wikiRunning) {
          console.log('[WIKI] tick skipped — previous run still in progress');
          return;
        }
        wikiRunning = true;
        try {
          const { runMaintainer } = await import('@/lib/wiki/maintainer');
          const result = await runMaintainer();
          if (result.pagesUpdated > 0 || result.changesFound > 0) {
            console.log(
              `[WIKI] tick: changes=${result.changesFound} pages=${result.pagesUpdated} ` +
                `(c=${result.sources.contactsTouched} p=${result.sources.projectsTouched} ` +
                `e=${result.sources.employeesTouched} a=${result.sources.agentsTouched}) ` +
                `errors=${result.errors.length}`
            );
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          // Geen hard fail — als de wiki (nog) niet geseed is wordt deze error
          // bij elke tick gelogd maar de server blijft draaien.
          if (!msg.includes('Wiki Maintainer agent niet gevonden') && !msg.includes('/Wiki root folder')) {
            console.error('[WIKI] tick error:', err);
          }
        } finally {
          wikiRunning = false;
        }
      };

      // Eerste run na 30s zodat de server volledig klaar is, daarna elke 15m
      wikiTick();
      setInterval(wikiTick, WIKI_INTERVAL_MS);
    }, 30_000);

    // ── MCP Server Activation ──────────────────────────────────────────
    // Code exists in lib/mcp/ (ported from claw-code-main), just needs wiring.
    // Reads McpServer records from DB, spawns stdio processes, registers tools.
    setTimeout(async () => {
      try {
        const { prisma } = await import('@/lib/prisma');
        const { McpServerManager, registerMcpTools } = await import('@/lib/mcp');
        const { getToolRegistry } = await import('@/lib/tool-registry');

        const mcpServers = await prisma.mcpServer.findMany({
          where: { isEnabled: true },
        });

        if (mcpServers.length === 0) {
          console.log('[MCP] No enabled MCP servers found — skipping');
          return;
        }

        const { bootstrapFromConfig } = await import('@/lib/mcp/transport');
        const bootstraps = mcpServers.map((s) => {
          const config: Record<string, unknown> = {
            transport: s.transport,
            command: s.command,
            args: JSON.parse(s.args || '[]'),
            env: JSON.parse(s.env || '{}'),
            url: s.url,
            headers: JSON.parse(s.headers || '{}'),
          };
          return bootstrapFromConfig(s.name, config as any);
        });

        const manager = new McpServerManager(bootstraps);
        const registry = getToolRegistry();
        const tools = await registerMcpTools(manager, registry);
        console.log(`[MCP] Activated ${mcpServers.length} servers, ${tools.length} tools registered`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        // Non-fatal — MCP is optional
        if (!msg.includes('does not exist') && !msg.includes('no such table')) {
          console.error('[MCP] Activation error:', err);
        }
      }
    }, 15_000); // 15s after boot — after heartbeat + sweeper

    // ── Plugin System Activation ───────────────────────────────────────
    // Code exists in lib/plugins/ (ported from claw-code-main), just needs wiring.
    // Reads Plugin records from DB, parses manifests, constructs registry + hook runner.
    setTimeout(async () => {
      try {
        const { prisma } = await import('@/lib/prisma');
        const { PluginRegistry, HookRunner, parsePluginManifest } = await import('@/lib/plugins');

        const dbPlugins = await prisma.plugin.findMany({
          where: { enabled: true },
        });

        if (dbPlugins.length === 0) {
          console.log('[PLUGINS] No enabled plugins found — skipping');
          return;
        }

        const installed = dbPlugins.map((p) => ({
          id: p.id,
          name: p.name,
          version: p.version || '0.0.0',
          description: p.description || '',
          kind: 'external' as const,
          source: p.source || 'local',
          manifest: p.manifest ? parsePluginManifest(JSON.parse(p.manifest)) : { name: p.name, version: '0.0.0', description: '' },
          enabled: p.enabled,
          installedAt: p.createdAt,
          updatedAt: p.updatedAt,
        }));

        const pluginRegistry = new PluginRegistry(installed);
        const hookRunner = HookRunner.fromRegistry(pluginRegistry);

        // Store globally for hook execution during tool calls
        (globalThis as any).__pluginRegistry = pluginRegistry;
        (globalThis as any).__hookRunner = hookRunner;

        console.log(`[PLUGINS] Activated ${installed.length} plugins, hooks: ${hookRunner.hasHooks() ? 'yes' : 'no'}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (!msg.includes('does not exist') && !msg.includes('no such table')) {
          console.error('[PLUGINS] Activation error:', err);
        }
      }
    }, 16_000); // 16s — just after MCP

    // ── Event Bus Initialization ───────────────────────────────────────
    setTimeout(async () => {
      try {
        const { initializeEventBus } = await import('@/lib/events/bus');
        initializeEventBus();
      } catch (err) {
        console.error('[EVENT-BUS] Init error:', err);
      }
    }, 5_000); // 5s — early, before other systems
  }
}
