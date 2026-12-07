// Unit tests for the persisted per-org describe cache and findFields:
//   - fetchDescribe writes to chrome.storage.local and a fresh page hydrates from it
//   - expired / malformed stored entries are ignored; storage is capped to the MRU objects
//   - rankFieldsByQuery / findFields surface the right fields for a business term
//
// Run:
//   npm run test:describe-cache
//   node test/describe-cache-test.js

const { chromium } = require('playwright');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

const GREEN = '\x1b[32m';
const RED = '\x1b[31m';
const BOLD = '\x1b[1m';
const RESET = '\x1b[0m';

const CASES = [
  {
    name: 'fetchDescribe persists the describe to per-org storage',
    run: async () => {
      await fetchDescribe('Opportunity');
      const key = getOrgCacheKey('sfnavDescribe');
      const stored = window.__storage[key];
      return {
        ok: !!stored && !!stored.Opportunity && stored.Opportunity.fields.length === 4 && window.__fetches === 1,
        detail: JSON.stringify(Object.keys(stored || {})) + ' fetches=' + window.__fetches
      };
    }
  },
  {
    name: 'a fresh page hydrates from storage without fetching again',
    run: async () => {
      await fetchDescribe('Opportunity');
      resetPageState(); // zeroes the fetch counter; storage survives
      const fields = await fetchDescribe('Opportunity');
      return { ok: fields.length === 4 && window.__fetches === 0, detail: 'fetches after reload=' + window.__fetches };
    }
  },
  {
    name: 'expired stored entries are ignored and refetched',
    run: async () => {
      const key = getOrgCacheKey('sfnavDescribe');
      window.__storage[key] = {
        Opportunity: { fields: [{ name: 'Old__c', label: 'Old', type: 'string' }], ts: Date.now() - SOQL_DESCRIBE_TTL_MS - 1000, used: 1 }
      };
      const fields = await fetchDescribe('Opportunity');
      return { ok: fields.length === 4 && window.__fetches === 1, detail: 'fields=' + fields.length + ' fetches=' + window.__fetches };
    }
  },
  {
    name: 'malformed stored data degrades to a normal fetch',
    run: async () => {
      window.__storage[getOrgCacheKey('sfnavDescribe')] = { Opportunity: 'nope', Account: { fields: 'x', ts: 'y' } };
      const fields = await fetchDescribe('Opportunity');
      return { ok: fields.length === 4 && window.__fetches === 1, detail: 'fetches=' + window.__fetches };
    }
  },
  {
    name: 'storage keeps only the most recently used objects',
    run: async () => {
      const key = getOrgCacheKey('sfnavDescribe');
      const seeded = {};
      const now = Date.now();
      for (let i = 0; i < SOQL_DESCRIBE_STORAGE_MAX + 5; i++) {
        seeded['Obj' + i + '__c'] = { fields: [{ name: 'Id', type: 'id' }], ts: now, used: now - 100000 + i };
      }
      window.__storage[key] = seeded;
      await fetchDescribe('Opportunity'); // newest use, triggers a persist
      await _describeStoreWrite;
      const stored = window.__storage[key];
      const names = Object.keys(stored);
      return {
        ok: names.length === SOQL_DESCRIBE_STORAGE_MAX && names.includes('Opportunity') && !names.includes('Obj0__c'),
        detail: names.length + ' stored; has Opportunity=' + names.includes('Opportunity') + '; has Obj0__c=' + names.includes('Obj0__c')
      };
    }
  },
  {
    name: 'rankFieldsByQuery puts the label/name match first',
    run: async () => {
      const fields = await fetchDescribe('Opportunity');
      const hits = rankFieldsByQuery('renewal date', [{ apiName: 'Opportunity', fields }], 5);
      return { ok: hits.length > 0 && hits[0].name === 'Renewal_Date__c', detail: hits.map(h => h.name).join(', ') };
    }
  },
  {
    name: 'rankFieldsByQuery splits camelCase field names',
    run: async () => {
      const hits = rankFieldsByQuery('close date', [{ apiName: 'X', fields: [
        { name: 'Id', label: 'Id', type: 'id' },
        { name: 'CloseDate', label: 'Expected Completion', type: 'date' }
      ] }], 5);
      return { ok: hits.length === 1 && hits[0].name === 'CloseDate', detail: JSON.stringify(hits) };
    }
  },
  {
    name: 'rankFieldsByQuery matches picklist values and caps the values returned',
    run: async () => {
      const values = ['Churned', 'Active'];
      for (let i = 0; i < 20; i++) values.push('Filler' + i);
      const hits = rankFieldsByQuery('churned', [{ apiName: 'Account', fields: [
        { name: 'Id', label: 'Id', type: 'id' },
        { name: 'Lifecycle__c', label: 'Lifecycle', type: 'picklist', values }
      ] }], 5);
      return {
        ok: hits.length === 1 && hits[0].name === 'Lifecycle__c' && hits[0].values.length === 10 && hits[0].valuesTotal === 22,
        detail: JSON.stringify(hits[0] && { n: hits[0].values.length, total: hits[0].valuesTotal })
      };
    }
  },
  {
    name: 'rankFieldsByQuery returns nothing when no field is relevant',
    run: async () => {
      const fields = await fetchDescribe('Opportunity');
      const hits = rankFieldsByQuery('zzzqqq', [{ apiName: 'Opportunity', fields }], 5);
      return { ok: hits.length === 0, detail: hits.length + ' hits' };
    }
  },
  {
    name: 'findFields with sObject searches only that object',
    run: async () => {
      const r = await findFields('renewal', { sObject: 'Opportunity' });
      return {
        ok: r.searched.length === 1 && r.searched[0] === 'Opportunity' && r.matches[0].name === 'Renewal_Date__c' && r.matches[0].sObject === 'Opportunity',
        detail: JSON.stringify(r.matches.map(m => m.sObject + '.' + m.name))
      };
    }
  },
  {
    name: 'findFields without sObject searches already-described objects',
    run: async () => {
      await fetchDescribe('Opportunity');
      await fetchDescribe('Account');
      const r = await findFields('industry segment');
      return {
        ok: r.searched.includes('Opportunity') && r.searched.includes('Account') && r.matches[0].sObject === 'Account' && r.matches[0].name === 'Industry',
        detail: r.searched.join(',') + ' → ' + JSON.stringify(r.matches.map(m => m.sObject + '.' + m.name))
      };
    }
  },
  {
    name: 'findFields clamps the limit',
    run: async () => {
      const many = [];
      for (let i = 0; i < 40; i++) many.push({ name: 'Score' + i + '__c', label: 'Score ' + i, type: 'double' });
      const key = getOrgCacheKey('sfnavDescribe');
      window.__storage[key] = { Big__c: { fields: many, ts: Date.now(), used: Date.now() } };
      const r = await findFields('score', { sObject: 'Big__c', limit: 500 });
      return { ok: r.matches.length === FIND_FIELD_MAX_LIMIT, detail: r.matches.length + ' matches' };
    }
  }
];

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  await page.goto('data:text/html,<html><body></body></html>');

  await page.evaluate(() => {
    window.__storage = {};
    window.__fetches = 0;
    window.getOrgBase = () => 'https://myorg.lightning.force.com';
    window.getApiBase = () => '';
    window.chrome = {
      runtime: { sendMessage: (_, cb) => cb && cb({ ok: false }) },
      storage: {
        local: {
          get: (key, cb) => {
            const out = {};
            if (Object.prototype.hasOwnProperty.call(window.__storage, key)) out[key] = window.__storage[key];
            setTimeout(() => cb(out), 0);
          },
          set: (obj, cb) => {
            // Structured clone, like the real thing, so tests can't share references.
            Object.assign(window.__storage, JSON.parse(JSON.stringify(obj)));
            if (cb) setTimeout(cb, 0);
          }
        }
      }
    };
  });
  for (const f of ['salesforce-urls.js', 'shared.js', 'cache-factory.js', 'objects.js', 'org-glossary.js', 'org-glossary-extractors.js', 'soql.js']) {
    await page.addScriptTag({ path: path.join(ROOT, f) });
  }
  await page.evaluate(() => {
    const DESCRIBES = {
      Opportunity: [
        { name: 'Id', label: 'Opportunity ID', type: 'id' },
        { name: 'Name', label: 'Name', type: 'string' },
        { name: 'Renewal_Date__c', label: 'Renewal Date', type: 'date', inlineHelpText: 'When the contract renews' },
        { name: 'StageName', label: 'Stage', type: 'picklist', picklistValues: [{ value: 'Prospecting' }, { value: 'Closed Won' }] }
      ],
      Account: [
        { name: 'Id', label: 'Account ID', type: 'id' },
        { name: 'Name', label: 'Account Name', type: 'string' },
        { name: 'Industry', label: 'Industry Segment', type: 'picklist', picklistValues: [{ value: 'Banking' }] },
        { name: 'Rating', label: 'Rating', type: 'picklist', picklistValues: [{ value: 'Hot' }] }
      ]
    };
    window.sfRestPreamble = async () => ({ apiBase: '', basePath: '/services/data/v60.0', headers: {} });
    window.sfFetch = async (url) => {
      window.__fetches++;
      const m = /sobjects\/([^/]+)\/describe/.exec(url);
      const fields = m && DESCRIBES[decodeURIComponent(m[1])];
      if (!fields) return { ok: false, status: 404, json: async () => ({}) };
      return { ok: true, status: 200, json: async () => ({ fields }) };
    };
    // Simulate a page reload: in-memory state gone, storage kept.
    window.resetPageState = () => {
      for (const k of Object.keys(_describeCache)) delete _describeCache[k];
      _describeStoreLoad = null;
      window.__fetches = 0;
    };
  });

  console.log(`\n${BOLD}describe-cache unit tests${RESET}\n`);

  let passed = 0;
  let failed = 0;

  for (const c of CASES) {
    await page.evaluate(() => { window.__storage = {}; window.resetPageState(); });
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
