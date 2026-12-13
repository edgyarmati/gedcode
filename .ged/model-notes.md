# Model notes

Models the user asked for, by kind of task. The lead tries these first; when one is unavailable it
uses what it can and says so in the thread. Empty means the lead chooses within its own family.

For the legacy upgrade / failed-import recovery task, the user prefers
`openai-codex/gpt-6.1-sol` for implementation and review.

For the remote server update work, GPT-6.2 Astra reviews first, then Claude reviews once Astra approves.

For the Linux release asset rebrand, use GPT-6.3 Astra high and prefer Opus 5.5 for independent review.
