# Changelog

What's changed in each release of Skipper, newest first.

## 1.2.0 (2026-12-07)

- @export is out of labs. Run a SOQL query and see the results right in the palette, no flag needed.
- @ask finds the field you mean when you describe it in your own words, like "renewal date", instead of reading through every field on the object.
- @ask remembers terms your org uses from earlier questions.
- Field lists are kept for each org for 6 hours, even after you reload the page, so @soql and @ask start faster.
- New look to match the website: updated logo icons and colours.

## 1.1.9 (2026-11-16)

- If an org doesn't have the enhanced Profiles page, the Profiles link opens the classic one.

## 1.1.8 (2026-11-16)

- Fixed 18 Setup links that went to pages that no longer exist.
- Added the Agentforce Setup pages to @setup.

## 1.1.7 (2026-11-16)

- Added Debug Mode to the Setup pages in the palette.

## 1.1.6 (2026-11-02)

- Works on Salesforce's new Setup domain.
- @flow opens flows faster and shows clearer progress while it loads.
- If a picker's list is empty, it now says so instead of loading forever.
- The keyboard keeps working after you click a picker's refresh row.
- The picker hint no longer covers long result lists, and the walkthrough box stays the same height on every step.

## 1.1.5 (2026-10-06)

- Sign in with ChatGPT and use @ask, @soql and @debug without an API key.
- Options is now a single page, and switching providers is simpler. While you set up a new provider, it shows which one is in use.
- New options: attach a screenshot to @ask by default, clear all saved data, and a link to change the keyboard shortcut.
- Feedback now lives in the General section.

## 1.1.4 (2026-10-05)

- Same as 1.1.2, but no longer asks for permission to access openrouter.ai.

## 1.1.2 (2026-10-04)

- OpenRouter is now a fourth choice of AI provider, next to Gemini, Claude and ChatGPT.
- Provider setup in Options is easier to follow if you're not technical.
- Works with reasoning models and text-only models, and shows which provider is active.
- @export (labs): run a SOQL query and see the results in the palette.

## 1.1.1 (2026-08-28)

- New @user command for looking up users in your org.

## 1.1.0 (2026-07-02)

- @ask handles follow-up questions, up to three turns per conversation.
- Past @ask conversations are saved, and you can pick one up where you left off.
- You choose whether to attach a screenshot each time you ask.
- Hand a conversation off to another AI tool with a ready-made prompt.
- Every picker has a row to reload its list from the org.
- Copy answers with one click, and select text in them.

## 1.0.3 (2026-06-25)

- Paste a record ID into the palette to go straight to that record.
- Flows open on their current version.
- The popup warns you if the keyboard shortcut isn't set, and links to where you set it.
- Shortcuts are shown for your platform: Cmd on Mac, Ctrl elsewhere.
- Fixed closing the palette by dragging, and pressing Esc in the feedback form.

## 1.0.2 (2026-06-05)

- @soql gives better results. It understands picklist values, glossary terms and which fields can be filtered, grouped or sorted, and it plans the query before writing it.
- Send feedback from the palette or from Options.
- Fixed links to Permission Set Groups and to permission sets with 18-character IDs.
- Feedback no longer includes the Salesforce page you were on.

## 1.0.1 (2026-06-02)

- @soql checks that objects and fields exist and that picklist values are valid before it gives you a query.
- Fixed Object Manager sub-pages losing their action bar.
- Fixed flow search in @ask.

## 1.0.0 (2026-05-26)

First release.

- A command palette you open with Cmd+Shift+K or Ctrl+Shift+K.
- @object, @flow, @app, @cmd, @label, @permset and @setup to jump around your org.
- @ask answers questions about the page you're on. It can query your org, describe objects and search flows while it works out the answer.
- @soql writes SOQL from a plain-English description.
- @debug explains a Flow debug log and suggests a fix.
- Each org has its own cache, so production and sandbox tabs don't mix.
- Read-only: every request to Salesforce goes through one place that blocks writes.
