<p align="center"><img src="icons/icon128.png" alt="Skipper logo" width="96" height="96"></p>

# Skipper for Salesforce

**A command palette for Salesforce, with AI that reads your org before it answers. Read-only, and you bring your own key.**

Press `⌘⇧K` (Mac) or `Ctrl+Shift+K` (Windows/Linux) on any Salesforce page, type a few letters, and go where you need to be. Objects, flows, apps, custom metadata, labels, users, permission sets and Setup pages are all one search away. You don't have to click through Setup.

Skipper also has a few AI features. If you ask a general-purpose chatbot about your org, it will happily make up field names, picklist values and flows that don't exist, because it has never seen your org. Skipper looks up the real metadata first: field API names, picklist values, flow definitions, Apex source. Then it hands that to the model with your question.

It can only read. Every request to Salesforce goes through a single function that rejects anything other than a GET, so neither you nor the AI can change data or metadata through Skipper.

## Who it's for

Admins, developers, architects and consultants. It's especially useful if you switch between client orgs and sandboxes all day, or support an org someone else built. Real orgs drift away from the standard data model: fields get renamed, picklists get customised, and nobody remembers which flow sets which field. Skipper works from what's actually in the org you have open.

## Install

1. Install it from the [Chrome Web Store](https://chromewebstore.google.com/detail/skipper-for-salesforce/gjgleklcolffnmdaededpmcolieodmpc).
2. To use the AI features, right-click the extension icon, open **Options** and choose a provider: ChatGPT/OpenAI, Claude, Gemini or OpenRouter. Then paste your API key. Gemini has a free tier. The others charge you directly, per use. If you have ChatGPT Plus or Pro, you can sign in with ChatGPT instead of using a key.

The command palette and `@export` don't need a key.

## Screenshots

| | |
|---|---|
| ![Command palette](screenshots/command-palette.png) | ![Object search](screenshots/object-search.png) |
| Open Skipper from anywhere and search your whole org | `@object` takes you to an object's fields, record types, layouts and more |
| ![Flow browser](screenshots/flow-browser.png) | ![SOQL Generator](screenshots/soql-generator.png) |
| `@flow` lists every flow in the org | `@soql` writes a query using the org's real fields |
| ![AI assistant](screenshots/ask-ai.png) | |
| `@ask` answers questions about the page you're on | |

## Command palette

Start typing to search everything at once, or type `@` to see the commands. Type a command on its own to open its list, or add a search term (`@flow renewal`) to open it already filtered. Paste a record ID to go straight to that record.

| Command | What it does |
| --- | --- |
| `@object` | Go to an object's Fields & Relationships, Validation Rules, Page Layouts, Triggers, Record Types, Sharing Rules and more |
| `@flow` | Any flow in the org, active or inactive. Flows open on their current version. |
| `@app` | Any Lightning app |
| `@cmd` | Custom Metadata types. Go straight to **Manage Records** or the type's definition. |
| `@label` | Custom Labels, searched by label, API name or value |
| `@user` | Anyone in the org |
| `@permset` | Permission sets by name (only the ones admins create, not the hidden ones behind profiles) |
| `@setup` | The full list of Setup pages |
| `@export` | Run SOQL and view, copy or download the results |
| `refresh` | Reload the cached lists of flows, apps, objects, labels and permission sets |

Backspace in an empty search box goes back a step, and Escape closes the palette.

It works in production and sandboxes, on `*.lightning.force.com`, `*.my.salesforce.com`, `*.salesforce-setup.com` and `*.force.com`.

## `@export`: run queries

Run any SOQL `SELECT` against the org you're in and see the rows in the palette. It works much like Data Export in Salesforce Inspector. You don't need an AI key.

- Write or paste a query and press `⌘↵` / `Ctrl+↵`. Skipper loads every page of results, up to 50,000 rows. Press Stop to cancel a long run.
- **Autocomplete:** it suggests objects after `FROM`, fields and relationships (`Owner.`) in `SELECT`, `WHERE` and `ORDER BY`, and picklist values inside quotes. Press `Tab` to accept a suggestion.
- **Results:**
  - Parent lookups get their own columns, like `Owner.Name`.
  - Child subqueries show a row count, and you can hover to see the rows.
  - Ids link to the record, and you can sort by any column.
- **Getting the data out:** Copy Excel (tab-separated, so it pastes straight into Excel or Google Sheets), Copy CSV, Copy JSON or Download CSV.
- **Recent:** your last 10 queries for each org are listed there.

You can also type `@export SELECT Id, Name FROM Account` in the palette to open the runner with that query filled in. Only `SELECT` is accepted, and the results stay in your browser.

## AI features

Each of these looks things up in your org before the model writes anything. They only read, and they only give you a query, an explanation or a suggested fix. What you do with it is up to you.

### `@ask`

Ask about the page you're on. Why a validation rule fires, what a permission setting does, where a custom field gets filled in. Skipper attaches a screenshot of the page if you want it to.

The model doesn't guess from the screenshot. It can look things up as it goes:
- run read-only SOQL,
- describe objects,
- find a field from a plain description like "renewal date",
- search Apex and Flow source,
- read field history.

It stops once it has enough to answer, and you can ask two follow-up questions. Your last 5 conversations are saved for each org.

### `@soql`

Describe the query you want, for example *"active products in the Hardware family with a standard price set"*. Skipper then:

1. Works out which object you mean (here, `Product2`).
2. Fetches that object's fields from your org, including API names, types, lookups and picklist values. It checks whether `Hardware` really is a `Family` value in this org, and what a renamed field is called now. Field lists are cached for each org for 6 hours.
3. Sends those fields and your request to the model.
4. Checks the query with Salesforce's query planner before you see it. A query that uses a field that doesn't exist doesn't get through.

Because it reads each org's own fields, the same request can produce different queries in two different orgs. That's how it should be.

Copy the query, or press **Run** to open it in `@export`. Skipper never runs a query unless you press Run.

### `@debug`

When a flow doesn't do what you expected:

1. Open the flow in Flow Builder and run Debug as usual.
2. Copy the **Debug Details** output.
3. Press `⌘⇧K` and pick **`@debug`**. It's only available on Flow Builder pages.
4. Paste the output, add a sentence about what you expected if you like, and click **Analyze**.

Skipper fetches the flow's definition through the Tooling API and sends it along with your debug output. You get back a summary, the likely cause and a suggested fix.

### Providers

Choose ChatGPT/OpenAI, Claude, Gemini or OpenRouter in Options, or sign in with ChatGPT and use your Plus or Pro plan. Prompts go straight from your browser to the provider you chose.

## Privacy

The full policy is in [PRIVACY.md](PRIVACY.md). In short:

- **No analytics or tracking.** Skipper sends no telemetry and has no server in the path of the palette or the AI features.
- **Your Salesforce org.** Skipper calls the same REST and Tooling APIs that the Salesforce pages you're using already call.
- **AI providers.** Skipper only contacts a provider when you use an AI feature, and only if you've added a key or signed in for that provider. It sends:
  - your question,
  - the screenshot, if you attached one (`@ask`),
  - the flow definition (`@debug`),
  - the results of any lookups the model ran.

  If you never set up a provider, nothing goes to one.
- **Feedback form.** This is the one thing that reaches a server we run (on Supabase). It sends only when you type a message and press submit.

Your API key or ChatGPT sign-in is stored in `chrome.storage.local`, which isn't synced. Only the extension's service worker reads it, never a script on the Salesforce page, so other scripts on the page can't get to it.

## Permissions

| Permission | Why |
| --- | --- |
| `cookies` (Salesforce hosts) | To read the `sid` session cookie so Skipper can call your org's API. The cookie is only sent back to that same org. |
| `storage` | Keeps cached metadata, query history, your settings and your API key in the browser. |
| `scripting` + `activeTab` | Adds the palette to the Salesforce tab when you press the shortcut. |
| `host_permissions` (Salesforce hosts) | Lets Skipper call the REST and Tooling APIs of the org you're logged into. |
| `host_permissions` (AI providers) | Lets Skipper call the provider you chose when you use `@soql`, `@debug` or `@ask`. |
| Optional `http://127.0.0.1/*` | Only requested when you sign in with ChatGPT. OpenAI sends the sign-in back to a local address, and Skipper picks it up from the sign-in tab. |

## FAQ

### How does it handle multiple orgs?

Everything is keyed to the org in the current tab: caches, the session and the AI lookups. Switch from a production tab to a sandbox tab and Skipper uses the sandbox's session and the sandbox's own cache. You don't need to log out or change any settings.

### What if I don't have many permissions in the org?

Skipper works as your logged-in user, so it sees what you can see and nothing more. The palette, `@soql` and `@export` work with normal read access. `@debug` and `@ask` read Flow and Apex source through the Tooling API, which usually needs **View All Setup**. Most admin profiles have it, and most standard users don't. If a permission blocks a call, you'll see the Salesforce error. The model won't paper over it with a made-up answer.

### Why bring your own key?

There are two reasons:
- **Your data doesn't pass through us.** Your prompts, screenshots and lookup results go straight to the provider under your own account, covered by whatever agreement your company already has with them.
- **You choose the provider.** You can use whichever one your team's policy or budget already allows.

### Why read-only?

AI tools have a habit of confidently updating or deleting things they shouldn't touch. In Skipper that can't happen, because it's blocked in code, not just discouraged in the prompt:
- **`sfFetch` (`shared.js`):** every Salesforce request goes through it, and it rejects anything that isn't a GET or that has a body.
- **`askFetch` (`ask.js`):** `@ask` goes through this as well, and it also limits which API paths the model can reach.

## Development

Clone the repo, open `chrome://extensions`, turn on **Developer mode** and click **Load unpacked**. Then select the project folder.

When it's loaded unpacked, Skipper sets `DEV_MODE=true` and adds a `.sfnav-dev` class so you can tell it apart from the store version.

- `npm test` runs the unit tests.
- `npm run e2e` runs the end-to-end tests against the org the Salesforce CLI is logged into.
- `npm run test:links` opens every Setup link in that org and reports the ones that no longer load. Run it now and then, since Salesforce renames Setup pages from time to time.
- `./package.sh` builds `skipper.zip` for the Chrome Web Store.

```
manifest.json          Manifest v3 (content_scripts.js lists the load order)
background.js          Service worker: session cookie, screenshots, calls to AI providers
providers.js           Translates between the Claude, Gemini, OpenAI, OpenRouter and ChatGPT-plan APIs
chatgpt-auth.js        Sign in with ChatGPT: sign-in, token refresh, sign-out
content scripts        The palette, commands, per-org caches, the AI features, @export,
                       and the read-only sfFetch / askFetch gates
options.{html,js,css}  Options page
```

## Changelog

See [CHANGELOG.md](CHANGELOG.md).

## License

MIT
