// Offline tests for the @ask agentic loop wiring:
//   - the org glossary is read into the first-turn message (and degrades safely)
//   - findField is declared, dispatched, validated and summarised
//   - every declared tool is dispatchable (no "Unknown tool")
//   - a full runAsk loop (stubbed model) runs findField end to end
//
// Run:
//   npm run test:ask
//   node test/ask-test.js

const { chromium } = require('playwright');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const BOLD = '\x1b[1m';
const RESET = '\x1b[0m';

const CASES = [
  {
    name: 'every declared tool is dispatched by executeTool (none "Unknown tool")',
    run: async () => {
      const bad = [];
      for (const t of ASK_TOOLS) {
        try { await executeTool(t.name, {}); }
        catch (e) { if (/Unknown tool/.test(e.message)) bad.push(t.name); }
      }
      return { ok: bad.length === 0, detail: bad.join(',') || ASK_TOOLS.length + ' tools' };
    }
  },
  {
    name: 'findField is declared with a required query and optional sObject/limit',
    run: async () => {
      const t = ASK_TOOLS.find(x => x.name === 'findField');
      const s = t && t.input_schema;
      return {
        ok: !!t && s.required.length === 1 && s.required[0] === 'query' && !!s.properties.sObject && !!s.properties.limit,
        detail: JSON.stringify(s)
      };
    }
  },
  {
    name: 'tool names are unique and every schema is a valid object schema',
    run: async () => {
      const names = ASK_TOOLS.map(t => t.name);
      const dup = names.filter((n, i) => names.indexOf(n) !== i);
      const badSchema = ASK_TOOLS.filter(t => !t.description || t.input_schema.type !== 'object' || !t.input_schema.properties).map(t => t.name);
      return { ok: !dup.length && !badSchema.length, detail: 'dup=' + dup + ' bad=' + badSchema };
    }
  },
  {
    name: 'findField with sObject returns ranked matches',
    run: async () => {
      const r = await executeTool('findField', { query: 'renewal date', sObject: 'Opportunity' });
      return { ok: r.matches[0].name === 'Renewal_Date__c', detail: JSON.stringify(r.matches.map(m => m.name)) };
    }
  },
  {
    name: 'findField rejects short queries and malformed sObject names',
    run: async () => {
      const errs = [];
      for (const input of [{ query: 'ab' }, { query: '' }, {}, { query: 'renewal', sObject: 'Account/../x' }, { query: 'renewal', sObject: "A'B" }]) {
        try { await executeTool('findField', input); errs.push('no error for ' + JSON.stringify(input)); } catch (e) { /* expected */ }
      }
      return { ok: errs.length === 0, detail: errs.join('; ') };
    }
  },
  {
    name: 'findField on an unknown sObject surfaces the describe error',
    run: async () => {
      try { await executeTool('findField', { query: 'renewal', sObject: 'Nope__c' }); return { ok: false, detail: 'no error' }; }
      catch (e) { return { ok: /describe failed/.test(e.message), detail: e.message }; }
    }
  },
  {
    name: 'summarizeToolResult handles findField (and singular/zero)',
    run: async () => {
      const a = summarizeToolResult('findField', { matches: [{}, {}] });
      const b = summarizeToolResult('findField', { matches: [{}] });
      const c = summarizeToolResult('findField', { matches: [] });
      return { ok: a === '2 fields' && b === '1 field' && c === '0 fields', detail: [a, b, c].join(' | ') };
    }
  },
  {
    name: 'buildInitialUserContent places the glossary block between context and question',
    run: async () => {
      const content = buildInitialUserContent(null, { pageType: 'other' }, 'Why is churn up?', 'GLOSSARY-BLOCK');
      const text = content[content.length - 1].text;
      const g = text.indexOf('GLOSSARY-BLOCK'), q = text.indexOf('Question: Why is churn up?'), p = text.indexOf('Page context:');
      return { ok: p >= 0 && p < g && g < q, detail: [p, g, q].join(',') };
    }
  },
  {
    name: 'buildInitialUserContent is unchanged when there is no glossary block',
    run: async () => {
      const a = buildInitialUserContent(null, { pageType: 'other' }, 'Q?');
      const b = buildInitialUserContent(null, { pageType: 'other' }, 'Q?', '');
      const text = a[0].text;
      return { ok: JSON.stringify(a) === JSON.stringify(b) && !/\n\n\n/.test(text) && /Question: Q\?$/.test(text), detail: JSON.stringify(text) };
    }
  },
  {
    name: 'buildInitialUserContent keeps the screenshot first when an image is passed',
    run: async () => {
      const c = buildInitialUserContent({ data: 'AAA', mediaType: 'image/png' }, { pageType: 'other' }, 'Q?', 'G');
      return { ok: c.length === 2 && c[0].type === 'image' && c[1].type === 'text' && c[1].cache_control, detail: JSON.stringify(c.map(x => x.type)) };
    }
  },
  {
    name: 'runAsk injects a learned glossary term into the first-turn message',
    run: async () => {
      for (let i = 0; i < 3; i++) {
        await glossaryObserve({ type: 'objectAlias', feature: 'soql', term: 'flight', target: 'Product2', strength: 'strong' });
      }
      await runAsk('Why are flights failing?', () => {});
      const first = window.__bodies[0].messages[0].content;
      const text = first[first.length - 1].text;
      return { ok: /Org-specific vocabulary/.test(text) && /"flight" → Product2/.test(text), detail: text.slice(0, 400) };
    }
  },
  {
    name: 'runAsk sends no glossary block when nothing has been learned',
    run: async () => {
      await runAsk('Why are flights failing?', () => {});
      const first = window.__bodies[0].messages[0].content;
      const text = first[first.length - 1].text;
      return { ok: !/Org-specific vocabulary/.test(text) && /Question: Why are flights failing\?/.test(text), detail: text.slice(0, 200) };
    }
  },
  {
    name: 'runAsk still answers when the glossary lookup throws',
    run: async () => {
      const orig = window.glossaryLookupForPrompt;
      window.glossaryLookupForPrompt = async () => { throw new Error('boom'); };
      try {
        const r = await runAsk('Anything?', () => {});
        return { ok: r.text === 'final answer' && r.toolCallCount === 0, detail: JSON.stringify(r.text) };
      } finally { window.glossaryLookupForPrompt = orig; }
    }
  },
  {
    name: 'runAsk does not re-run the glossary lookup on a follow-up turn',
    run: async () => {
      const r1 = await runAsk('First?', () => {});
      let calls = 0;
      const orig = window.glossaryLookupForPrompt;
      window.glossaryLookupForPrompt = async (...a) => { calls++; return orig(...a); };
      try {
        const r2 = await runAsk('Second?', () => {}, { messages: r1.messages, systemBlocks: r1.systemBlocks, context: r1.context });
        return { ok: calls === 0 && r2.text === 'final answer', detail: 'lookups=' + calls };
      } finally { window.glossaryLookupForPrompt = orig; }
    }
  },
  {
    name: 'runAsk executes findField end to end and feeds the result back to the model',
    run: async () => {
      window.__script = [
        { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'tu1', name: 'findField', input: { query: 'renewal', sObject: 'Opportunity' } }] },
        { stop_reason: 'end_turn', content: [{ type: 'text', text: 'It is Renewal_Date__c.' }] }
      ];
      const events = [];
      const r = await runAsk('Where is the renewal date?', e => events.push(e));
      const call = events.find(e => e.kind === 'tool_call');
      const res = events.find(e => e.kind === 'tool_result');
      const second = window.__bodies[1].messages;
      const toolResult = second[second.length - 1].content[0];
      return {
        ok: r.text === 'It is Renewal_Date__c.' && r.toolCallCount === 1 && call.name === 'findField'
          && res.ok && /field/.test(res.summary) && toolResult.is_error === false && /Renewal_Date__c/.test(toolResult.content),
        detail: JSON.stringify({ text: r.text, summary: res && res.summary, content: String(toolResult.content).slice(0, 120) })
      };
    }
  },
  {
    name: 'a failing findField call is reported as an error result, not a thrown loop',
    run: async () => {
      window.__script = [
        { stop_reason: 'tool_use', content: [{ type: 'tool_use', id: 'tu1', name: 'findField', input: { query: 'x' } }] },
        { stop_reason: 'end_turn', content: [{ type: 'text', text: 'ok' }] }
      ];
      const r = await runAsk('Q?', () => {});
      const second = window.__bodies[1].messages;
      const tr = second[second.length - 1].content[0];
      return { ok: r.text === 'ok' && tr.is_error === true && /at least 3/.test(tr.content), detail: JSON.stringify(tr) };
    }
  },
  {
    name: 'the system prompt steers toward findField',
    run: async () => {
      const p = buildAskSystemPrompt({ pageType: 'other' }, false);
      return { ok: /findField/.test(p), detail: 'mentions findField=' + /findField/.test(p) };
    }
  }
];

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.goto('data:text/html,<html><body></body></html>');

  await page.evaluate(() => {
    window.__storage = {};
    window.getOrgBase = () => 'https://myorg.lightning.force.com';
    window.getApiBase = () => '';
    window.chrome = {
      runtime: { sendMessage: (_, cb) => cb && cb({ ok: false }) },
      storage: {
        local: {
          get: (key, cb) => {
            const out = {};
            const keys = typeof key === 'string' ? [key] : Array.isArray(key) ? key : Object.keys(window.__storage);
            keys.forEach(k => { if (window.__storage[k] !== undefined) out[k] = window.__storage[k]; });
            setTimeout(() => cb(out), 0);
          },
          set: (obj, cb) => {
            Object.assign(window.__storage, JSON.parse(JSON.stringify(obj)));
            if (cb) setTimeout(cb, 0);
          }
        }
      }
    };
  });
  for (const f of ['salesforce-urls.js', 'shared.js', 'cache-factory.js', 'objects.js', 'org-glossary.js', 'org-glossary-extractors.js', 'soql.js', 'ask.js']) {
    await page.addScriptTag({ path: path.join(ROOT, f) });
  }
  await page.evaluate(() => {
    const DESCRIBES = {
      Opportunity: [
        { name: 'Id', label: 'Opportunity ID', type: 'id' },
        { name: 'Renewal_Date__c', label: 'Renewal Date', type: 'date' },
        { name: 'StageName', label: 'Stage', type: 'picklist', picklistValues: [{ value: 'Prospecting' }] }
      ]
    };
    window.sfRestPreamble = async () => ({ apiBase: '', basePath: '/services/data/v60.0', headers: {} });
    window.sfFetch = async (url) => {
      const m = /sobjects\/([^/]+)\/describe/.exec(url);
      const fields = m && DESCRIBES[decodeURIComponent(m[1])];
      if (!fields) return { ok: false, status: 404, json: async () => ({}) };
      return { ok: true, status: 200, json: async () => ({ fields }) };
    };
    // Stub the model transport and page-context helpers; everything else in
    // runAsk (glossary, prompt assembly, tool dispatch, loop) is the real code.
    window.__script = null;
    window.__bodies = [];
    window.postMessageStep = async (body) => {
      window.__bodies.push(JSON.parse(JSON.stringify(body)));
      const next = window.__script && window.__script.shift();
      return next || { stop_reason: 'end_turn', content: [{ type: 'text', text: 'final answer' }] };
    };
    window.enrichAskContext = async (ctx) => ctx;
    window.captureVisibleTab = async () => ({ data: 'AAA', mediaType: 'image/jpeg' });
    window.resetState = () => {
      window.__storage = {};
      window.__script = null;
      window.__bodies = [];
      _glossaryCache = null;
      _glossaryLoadPromise = null;
      for (const k of Object.keys(_describeCache)) delete _describeCache[k];
      _describeStoreLoad = null;
    };
  });

  console.log(`\n${BOLD}ask unit tests${RESET}\n`);

  let passed = 0;
  let failed = 0;

  for (const c of CASES) {
    await page.evaluate(() => window.resetState());
    const r = await page.evaluate(async (src) => {
      // eslint-disable-next-line no-new-func
      const fn = new Function('return (' + src + ')')();
      try { return await fn(); } catch (e) { return { ok: false, detail: 'threw: ' + e.message }; }
    }, c.run.toString());

    if (r.ok) {
      passed++;
      console.log(`  ${GREEN}PASS${RESET} ${c.name}`);
    } else {
      failed++;
      console.log(`  ${RED}FAIL${RESET} ${c.name}\n       ${r.detail}`);
    }
  }

  console.log(`\n${BOLD}${passed} passed, ${failed} failed${RESET} (out of ${CASES.length})\n`);
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
