<p align="center"><img src="icons/icon128.png" alt="Skipper logo" width="96" height="96"></p>

# Skipper for Salesforce

A command palette for Salesforce, with AI that reads your org before it answers.

Press `⌘⇧K` (Mac) or `Ctrl+Shift+K` (Windows/Linux) on any Salesforce page, type a few letters, and go where you need to be.

[Install from the Chrome Web Store](https://chromewebstore.google.com/detail/skipper-for-salesforce/gjgleklcolffnmdaededpmcolieodmpc)

![Command palette](screenshots/command-palette.png)

## Commands

| Command | What it does |
| --- | --- |
| `@object` | An object's fields, validation rules, layouts, triggers, record types |
| `@flow` | Any flow, active or inactive |
| `@app` | Any Lightning app |
| `@cmd` | Custom Metadata types and records |
| `@label` | Custom Labels, by name, API name or value |
| `@user` | Anyone in the org |
| `@permset` | Permission sets by name |
| `@setup` | Any Setup page |
| `@export` | Run SOQL, then copy the results into Excel or download a CSV |

You can also paste a record ID to go straight to that record.

## AI features

Each one looks up your org's real metadata before the model writes anything, so it doesn't make up fields or flows.

- **`@ask`**: ask about the page you're on. The model can run read-only SOQL, describe objects and search Apex and Flow source to find the answer.
- **`@soql`**: describe a query in plain English. You get back a SELECT that uses only fields that exist in your org. Salesforce's query planner checks it first.
- **`@debug`**: paste a Flow debug log. You get the likely cause and a suggested fix.

Add your own key for Gemini, Claude, ChatGPT or OpenRouter under **Options**, or sign in with ChatGPT.

Skipper is read-only: every Salesforce request goes through `sfFetch`, which rejects anything that isn't a GET. See [PRIVACY.md](PRIVACY.md) for what data goes where, and [CHANGELOG.md](CHANGELOG.md) for version history. MIT license.
