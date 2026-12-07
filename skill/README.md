# Skill entries

A skill entry is the small folder an agent host loads to learn that scenedesk exists: a `SKILL.md` (when to use it,
and the four steps below) and a `bootstrap.sh`. Everything else, the rulebook, the styles, the engine and the CLI,
stays in the library and is read at run time, so the entry almost never changes.

```
skill/
├── bootstrap.sh                       the original; every entry carries an identical copy
├── agents/scenedesk/                  Agent Skills entry: SKILL.md + bootstrap.sh
└── claude-code/                       Claude Code plugin
    ├── .claude-plugin/plugin.json
    └── skills/scenedesk/              Claude Code entry: SKILL.md + bootstrap.sh
.claude-plugin/marketplace.json        lists the plugin, so the repository is a Claude Code marketplace
lib/skills.mjs                         where entries go, and how they are compared, installed and removed
cli/commands/skill.mjs                 `scenedesk skill status | install | uninstall`
```

## Two standards, two entries

| Entry | Installed in | Read by |
|---|---|---|
| `agents` | `~/.agents/skills/scenedesk/` (a project: `.agents/skills/scenedesk/`) | Antigravity, Codex, Cursor, Gemini CLI and other Agent Skills hosts |
| `claude` | `~/.claude/skills/scenedesk/` (a project: `.claude/skills/scenedesk/`), or the plugin | Claude Code |

The two `SKILL.md` files share their name and description (the tests check it), so every host wakes for the same
requests. They differ in two places: Claude Code finds `bootstrap.sh` through `${CLAUDE_SKILL_DIR}`, and it has no
image tool of its own, so its step 4 points at `scenedesk art providers` rather than the host's image tool.

## What an entry does

1. `bootstrap.sh` finds the library in `$SCENEDESK_HOME/lib` (by default `~/.scenedesk/lib`), cloning it the first
   time from https://github.com/thinkes/scenedesk (or `$SCENEDESK_REPO`; set it empty to never fetch), runs
   `scenedesk doctor`, and prints `SCENEDESK=<path>` on its last line.
2. If the doctor reports scenedesk's own pieces missing, the agent runs `scenedesk setup --yes`.
3. The agent reads `$SCENEDESK/AGENTS.md` and follows it.
4. Pictures: the host's own image tool, a remote API, ComfyUI or a local CLI.

## Installing

From a clone of the library (`git clone https://github.com/thinkes/scenedesk.git`):

```sh
node cli/scenedesk.mjs skill install                 # agents, and claude when ~/.claude exists
node cli/scenedesk.mjs skill install --for all       # both, whatever is installed
node cli/scenedesk.mjs skill install --project .     # into this project's .agents/ (and .claude/) instead
node cli/scenedesk.mjs skill status                  # where each entry is, and whether it is current
node cli/scenedesk.mjs skill uninstall --for all
```

In Claude Code, the plugin works too: `/plugin marketplace add thinkes/scenedesk` and then
`/plugin install scenedesk@scenedesk`, or `claude --plugin-dir <scenedesk>/skill/claude-code`. A plugin, or an entry
copied by hand, clones the library into `~/.scenedesk/lib` on first use.

An entry is installed as a **copy, never a link**, so moving or deleting the clone cannot break a host. A copy is
replaced in one step (the new one is made beside it and renamed over it), and a folder that is not a scenedesk
entry is left alone unless `--force` says otherwise. A host reads a new skill when its next conversation starts.
When `$SCENEDESK_HOME/lib` is empty, `install` points it at the clone it ran from (as `npm run dev-link` does), so
the entries find that clone; a library already there is left as it is.

## Keeping entries up to date

| What changed | What happens |
|---|---|
| The library (`AGENTS.md`, docs, styles, engine, CLI): nearly every change | Nothing to do: the entry reads the library at run time. `bootstrap.sh update` pulls a cloned library. |
| An entry (`SKILL.md` or `bootstrap.sh`) | `bootstrap.sh update` and `scenedesk skill install --refresh` replace the installed copies with the library's; `--refresh` only touches entries that are already installed. Until then `scenedesk doctor` warns that the entry is out of date. |

## Working on scenedesk itself

`npm run dev-link` points `$SCENEDESK_HOME/lib` at your working copy, so every installed entry runs the code you are
changing. After editing an entry, run `scenedesk skill install --refresh` to copy it to your hosts.

`skill/bootstrap.sh` is the original. After changing it, copy it over `skill/agents/scenedesk/bootstrap.sh` and
`skill/claude-code/skills/scenedesk/bootstrap.sh`: an installed entry holds only its own folder, `skill install`
refuses to install entries whose copies disagree, and the tests check that they match. Keep each `SKILL.md` within
2 KB, and keep the plugin's version equal to `package.json`'s.
