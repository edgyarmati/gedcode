# Model notes

Models the user asked for, by kind of task. The lead tries these first; when one is unavailable it
uses what it can and says so in the thread. Empty means the lead chooses within its own family.

For the legacy upgrade / failed-import recovery task, the user prefers
`openai-codex/gpt-6.1-sol` for implementation and review.

For the remote server update work, GPT-6.2 Astra reviews first, then Claude reviews once Astra approves.

For new work, use Codex GPT-6.3 Astra with effort suited to the task. For Claude, use Opus 5.6 at medium effort for implementation and high or xhigh for review.
