# 04.2 — `streamText` vs `generateText` voor onboarding specialists

**Kort antwoord**: huidige pipeline gebruikt `generateText` (synchroon, één response aan het eind). Voor v3 is **`streamText` de juiste keuze** omdat (a) de UI-DB desync in de hands-off test deels komt door "big-bang" response-arrival, (b) `maxOutputTokens: 8000+` op Sonnet 4.6 rechtvaardigt streaming voor SDK-timeout vermijding, en (c) realtime token-streaming is een expliciete V2.1 plan-eis. Nadeel: extra complexiteit in SSE wire-up. Alternatief: blijf bij `generateText` maar gebruik de bestaande seed-documents SSE voor per-specialist updates (niet per-token).

---

## Huidige state

`app/src/app/api/onboarding/seed-documents/route.ts:366` gebruikt `generateText`:

```ts
const result = await generateText({
  model,
  system: prompt.system,
  messages: [{ role: 'user', content: prompt.user }],
  maxOutputTokens: 4000,
  temperature: 0.3,
  abortSignal: abortController.signal,
});
```

- Return type: `GenerateTextResult<...>` met `result.text`, `result.usage`, `result.finishReason`.
- Blocking: wacht tot Anthropic de complete response heeft gestuurd.
- Timeout: 90s via `PER_SPECIALIST_TIMEOUT_MS` + AbortController.

De SSE-stream die de UI ziet is een **hogere laag** (de seed-documents route's eigen SSE), niet de Vercel AI SDK stream. Route stuurt events `{type: 'round-start'}`, `{type: 'generating'}`, `{type: 'done'}` — dus de UI weet *per specialist* wat er gebeurt, maar niet per-token.

---

## Wat `streamText` biedt

```ts
const result = streamText({
  model,
  system: prompt.system,
  messages: [{ role: 'user', content: prompt.user }],
  maxOutputTokens: 8000,
  temperature: 0.3,
  abortSignal: abortController.signal,
  onFinish({ text, usage, finishReason, response }) {
    // Full text available here, usage metrics, etc.
  },
});

// Consume tokens:
for await (const textDelta of result.textStream) {
  // Send delta via WebSocket / SSE to client
}

// Or await full text at the end:
const fullText = await result.text;
const usage = await result.usage;
```

Voordelen:

1. **First-token-latency feedback** — UI kan tonen "Alex schrijft..." met daadwerkelijke tokens die binnenkomen, niet alleen een spinner.
2. **Timeout-robustheid** — bij 8000+ maxOutputTokens kan Anthropic 60s+ nodig hebben voor complete response. SDK timeouts zijn per-chunk, dus streaming voorkomt een single-timeout-kills-entire-call scenario. `generateText` heeft vaak een kortere default HTTP timeout.
3. **Interrupt-friendlier** — gebruiker kan "stop" klikken halverwege, AbortController pakt dat op.
4. **Usage streaming** — sommige AI SDK configs streamen ook token-usage events, handig voor cost tracking.

---

## Wat de V2.1 plan expliciet vraagt

Uit `memory/project_onboarding_v2_1_plan.md`:

> **7. Seed-documents token streaming**:
> - `generateText` → `streamText` in `/api/onboarding/seed-documents/route.ts`
> - Nieuwe events: `chunk` (tokens), `section` (header)

Dus: V3 design eist streamText + nieuwe SSE event types voor per-token updates.

---

## Hoe dit oplost: UI-DB desync

Uit `docs/tests/2026-04-14-cocreators-hands-off/bevindingen.md`:

> **HIGH 5: UI-DB desync tijdens wiki synthesis**
> - DB had 8/8 docs op 02:21:33
> - UI toonde 5/8 op 02:21:33 (nog Max + Mark "Schrijven...")
> - UI toonde 7/8 op 02:21:50 (Mark 958w sync'd)
> - UI bleef 7/8 tot 02:22:45 (30+ seconds desync)

Root cause hypothese (uit bevindingen): "SSE events matching op specialistId/sectionKey werkt niet altijd."

Met `streamText` + per-token events kan de UI de progress per specialist zien groeien (zichtbare text-growth), wat:
- **De desync visueel maskert** — zelfs als de DB-write vertraging heeft, ziet de gebruiker "Alex is aan het schrijven, 600w..., 700w..., 900w..., klaar!".
- **DB-backed fallback polling mogelijk maakt** — UI pollt elke 5s de DB-side wordcount. Stream-progress voor UX feedback, DB-poll voor truth. Dit is de "DB-backed polling fallback" uit het V2.1 plan.

---

## Nadelen van `streamText`

1. **API complexiteit** — route moet twee soorten events stremen: per-specialist updates (bestaand) + per-token deltas (nieuw). Mix via `controller.enqueue` met event types.
2. **Foutafhandeling** — `streamText` errors komen via de `textStream` async iterator. Moet `try/catch` rond de loop, niet alleen rond de start-call. Dit is analoog aan onze `turn-executor.ts:255-292` patroon (zie CLAUDE.md § "CHAT STREAMING BUG").
3. **Retry compliceert** — als we halverwege streamen en de LLM faalt, moet retry opnieuw stremen. Het accumulator-patroon werkt hier: bewaar `fullContent += chunk` tijdens stream, bij error → beslissen of je truncated gebruikt of volledig regenereert.
4. **Abort betekent niet "pause"** — een halverwege geaborteerde stream is weg. Kan niet resumen. (Voor onze use-case OK, retry genereert full volledig.)

---

## Prakische structuur voor v3 seed-documents route

```ts
for (const config of batch) {
  send({ type: 'generating', specialistId: config.specialistId });
  
  const result = streamText({
    model,
    messages: buildMessagesV3(config, sourceDocMap, context, companyName),
    maxOutputTokens: 8000,
    temperature: 0.3,
    providerOptions: {
      anthropic: {
        thinking: { type: 'adaptive' },
      },
    },
    abortSignal: abortController.signal,
  });

  let fullContent = '';
  try {
    for await (const chunk of result.textStream) {
      fullContent += chunk;
      send({ 
        type: 'chunk', 
        specialistId: config.specialistId,
        delta: chunk,
        totalChars: fullContent.length,
      });
    }
  } catch (streamErr) {
    // Preserve what we got
    console.warn(`[onboarding] ${config.specialistId} stream error — preserving ${fullContent.length} chars`);
  }
  
  const usage = await result.usage;
  const wordCount = countWords(fullContent);
  
  // ... same save-or-fallback logic as before ...
}
```

**Waarom `await result.usage`**: dit fires na `onFinish`, geeft token counts inclusief cache hits (`cachedInputTokens`, `inputTokens`, `outputTokens`). Logging van deze metrics is essentieel voor de cache-optimalisatie van doc 04.3.

---

## Alternatief: blijf bij `generateText` voor eenvoud

Als de extra complexiteit van streaming niet gerechtvaardigd is, kan men bij `generateText` blijven en **alleen de UI-DB sync verbeteren via DB-backed polling**:

- UI pollt elke 2-5s `/api/onboarding/seed-documents/status` (de bestaande status endpoint).
- Route zet `generating` + `done` events voor specialists, UI tekent progress tussen die punten af op een schatting (bijv. verwachte 60s per specialist).
- Geen per-token updates, wel reliable state sync.

**Tradeoff**:

| Aspect | generateText + polling | streamText |
|---|---|---|
| Implementation effort | Laag | Hoog |
| UX feedback | "Alex is aan het schrijven..." + spinner | "Alex schrijft: '# Bedrijfsprofiel...'" (live text growth) |
| Timeout robustheid | 90s cap zoals nu | Betere voor lange outputs |
| Retry flow | Simpel | Complex (full regen per retry) |
| Cost | Gelijk | Gelijk |

Voor een product dat in 7-8 minuten klaar moet zijn en gebruikers op "watch it grow" reageren (cf. de Driftawave test positive feedback op "word count grows in realtime"), is `streamText` de juiste keuze ondanks de complexiteit.

---

## Aanbeveling

**Voor v3**: migreer naar `streamText` **tegelijkertijd** met de template upgrade. Dus:

1. Schrijf de nieuwe constrained-prompt builder (met XML tags, cache breakpoints).
2. Vervang `generateText` door `streamText` in dezelfde route-rewrite.
3. Nieuwe SSE events: `chunk`, `cache-hit`, `cache-write`, `thinking-started`, `thinking-ended`.
4. UI `StepGenerate` rewrite om progressive text te tonen per specialist card.
5. DB-backed polling blijft als fallback voor desync.

---

## `maxOutputTokens` target voor v3

Uit `/claude-api` skill guidance:

> **`max_tokens` defaults:** Don't lowball `max_tokens` — hitting the cap truncates output mid-thought and requires a retry. For non-streaming requests, default to `~16000` (keeps responses under SDK HTTP timeouts). For streaming requests, default to `~64000` (timeouts aren't a concern, so give the model room).

Huidige `maxOutputTokens: 4000` is te krap:
- Target is 1200 woorden ≈ 1600 output tokens.
- Plus thinking tokens (adaptive, niet gereguleerd).
- Plus safety margin voor output variabiliteit.

V3 target: **`maxOutputTokens: 8000`** voor specialists (ruimte voor 2500+ words output + adaptive thinking), **`maxOutputTokens: 12000`** voor Victor (cross-specialist synthese).

Bij streamText is dit veilig — geen timeout risk.

---

## Checklist voor v3

- [ ] `generateText` → `streamText` in seed-documents route
- [ ] `onFinish` callback voor final usage + text
- [ ] Stream errors in try/catch rond `for await (... of result.textStream)`
- [ ] Accumulator pattern: `fullContent += chunk`, preserve op error
- [ ] Nieuwe SSE events: `chunk`, `cache-hit`, optioneel `thinking-started/ended`
- [ ] `maxOutputTokens: 8000` (specialists) / 12000 (Victor)
- [ ] UI StepGenerate rewrite voor progressive text

---

## Referenties

- Context7 `/vercel/ai` — `onFinish` callback signature
- Context7 `/vercel/ai` — `maxOutputTokens` replaces `maxTokens` (deprecation)
- Anthropic `/claude-api` skill — max_tokens defaults voor streaming vs non-streaming
- `app/src/lib/soul/turn-executor.ts:255-292` — existing streamText + try/catch pattern in chat
- `memory/project_onboarding_v2_1_plan.md` stap 7 — token streaming requirement
