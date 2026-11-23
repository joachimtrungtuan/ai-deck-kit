# AI Deck Kit

Build presentations with an AI agent instead of a slide editor.

You describe what you want; your AI coding agent (Claude Code, Codex, …) writes the
content and the toolkit turns it into real, reviewable slides in your browser. Every
deck is a plain folder inside **your own project**, so it travels with the work it
belongs to.

The kit installs **into a project folder**, not into your whole computer. Install it
in as many projects as you like — each keeps its own copy and its own version.

- **New here? Follow this page top to bottom.** Every command is written out in full.
- **In a hurry?** Jump to [Install](#2-install-the-kit) then [Your first deck](#5-make-your-first-presentation).

---

## 1. Before you install

**Supported systems: macOS and Linux.** Windows is not supported yet — the toolkit
shells out to Unix tools for packing and exporting. On Windows, use WSL (Windows
Subsystem for Linux) and follow the Linux instructions inside it.

The kit needs a few pieces of free software. Check what you already have by pasting
this into your terminal and pressing Enter:

```sh
node --version
npm --version
git --version
```

You need:

| Software | Needed version | What it is for |
| --- | --- | --- |
| **Node.js** | 22.6.0 or newer | Runs the toolkit. **Required.** |
| **npm** | any (ships with Node) | Fetches the toolkit's parts. **Required.** |
| **git** | any | Downloads the toolkit from GitHub. **Required.** |
| Google Chrome | any | Only for exporting to PDF. Optional. |
| ImageMagick | any | Only for image processing in some templates. Optional. |

If a command answers `command not found`, or Node reports a version below 22.6.0,
install it first:

- **Node.js and npm** — download the "LTS" installer from <https://nodejs.org> and run
  it. This installs both. Close and reopen your terminal afterwards.
- **git** — macOS: run `xcode-select --install`. Linux: `sudo apt install git` (or your
  distribution's package manager).
- **Google Chrome** — <https://www.google.com/chrome/>. Skip it if you never need PDFs.

You do not have to get this perfect. The installer checks all of it again and tells
you, in plain words, exactly what is missing before it changes anything.

---

## 2. Install the kit

Move into the folder where you want your presentations to live. If you do not have
one yet, create it:

```sh
mkdir my-presentations
cd my-presentations
```

Then run the installer:

```sh
npx github:joachimtrungtuan/ai-deck-kit init --here
```

`npx` downloads the toolkit from GitHub and runs it once — nothing is installed
system-wide by this step. Say yes if it asks permission to download the package.

The installer will:

1. Check the software listed above and stop with clear instructions if anything is missing.
2. Copy the toolkit into your folder.
3. Download the toolkit's components (this can take a minute).
4. Ask where to connect the AI skills — see [step 3](#3-connect-the-ai-skills).
5. Offer to register the `aideck` command — see [step 4](#4-make-aideck-typeable).

**Options**:

```sh
# Install into a different subfolder than the default engine/:
npx github:joachimtrungtuan/ai-deck-kit init --dir tools/ai-deck-kit

# Install a specific released version:
npx github:joachimtrungtuan/ai-deck-kit#v1.5.2 init --here

# Continue even if the software check fails (not recommended):
npx github:joachimtrungtuan/ai-deck-kit init --here --skip-checks
```

**Seeing `npm error code EALLOWGIT` / `Fetching packages of type "git" have been disabled`?**
Your npm version (12+) blocks git-based installs by default. Prefix the command with
`npm_config_allow_git=all`:

```sh
npm_config_allow_git=all npx github:joachimtrungtuan/ai-deck-kit init --here
```

`aideck upgrade` (used later to update an installed kit) already sets this internally, so it is
unaffected — this workaround is only needed for the initial `npx` install above.

**`aideck upgrade` fails with `Could not fetch engine source from github:...`?**
Custom settings in your `~/.npmrc` can break the nested install npm runs to prepare a
git-sourced package. npm 12 rejects some settings there — `allow-scripts` is one — and the
nested failure surfaces only as the message above. Retry with your personal npm settings
bypassed for that one command:

```sh
npm_config_userconfig=/dev/null aideck upgrade
```

Your `~/.npmrc` is not modified. If you rely on a private registry or auth token stored there,
comment out the offending setting instead of bypassing the whole file.

### What you end up with

```text
my-presentations/
├── ai-deck-kit.json   ← marks this folder as a deck workspace
├── aideck             ← launcher, so ./aideck always works here
├── .gitignore         ← keeps the installed engine out of version control
├── AGENTS.md          ← tells any AI agent where presentation work belongs
├── CLAUDE.md          ← the same, for Claude Code
├── engine/            ← the toolkit itself. Upgradable — leave it alone.
├── decks/             ← YOUR presentations live here
└── templates/         ← YOUR own designs live here
```

`decks/` and `templates/` are yours. Upgrading the kit never touches them.

If you keep this folder in git, the installer sets up `.gitignore` for you: the engine
and build output are left out (anyone can reinstall them), while your decks and
`ai-deck-kit.json` are **not** ignored, so your work is committed as usual. An existing
`.gitignore` is added to, never replaced.

### Why `engine/` is off limits

`engine/` is the toolkit. `aideck upgrade` replaces that folder whole, and it is
gitignored — so an edit made there is invisible to git while it exists and gone
without warning afterwards. Read it freely; never write into it.

Everything a design needs lives inside its own bundle in `templates/`: layouts, CSS,
icon policy, preview fixtures (`preview-props.json`) and typefaces (the manifest's
`fonts` array). Everything a presentation needs lives inside its `.deck` folder. If
something genuinely seems to need an engine change, that is a gap to report here, not
to patch locally.

Inside a deck the same idea applies in miniature: `content.md` and `assets/` are yours
and your agent's. `deck.json`, the `template/` copy and `.build/` are written by the
toolkit — edit the real template and re-sync instead.

Four things keep this honest:

- `aideck verify` reads your workspace and reports what is out of place: an edited
  engine, a template edited inside a deck, a layout that no longer parses, a file left
  loose beside the bundles. `aideck doctor` runs it too, after checking your machine.
- `aideck upgrade` lists any engine edits before it replaces them.
- The installer offers to add a boundary section to your `AGENTS.md` and `CLAUDE.md`.
  Your own content in those files is never touched.
- For Claude Code, `aideck skills wire` offers two safeguards: one refuses a write to a
  file the toolkit owns as it happens, the other runs `aideck verify` when the agent
  finishes editing and sends it back to fix anything it broke. Remove them any time,
  along with the skill links and boundary notes, with `aideck skills unwire`.
  Without a terminal (an agent running the install) they are skipped unless you pass
  `--safeguards` to `aideck init` or `aideck skills wire`.

---

## 3. Connect the AI skills

The kit teaches your AI agent how to build decks by placing *skills* in the agent's
folder — `.claude` for Claude Code, `.agents` for other agents.

- If your project **already has** a `.claude` or `.agents` folder next to where you
  installed, the skills are connected automatically.
- If you installed **deep inside** a larger project, the installer looks upward for
  the agent folder and asks whether to use the one it found, lets you type a
  different path, or lets you skip.

You can do this at any later time:

```sh
aideck skills wire                       # find the agent folder and ask
aideck skills wire --to ../../.claude    # use exactly this folder
aideck skills wire --safeguards         # add the Claude safeguard hooks without being asked
aideck skills unwire                     # undo it: remove the links, hooks, and boundary notes
```

Existing folders of your own are never overwritten.

---

## 4. Make `aideck` typeable

Without registration you run the toolkit as `./aideck` from your project folder.
That always works and requires nothing extra.

Registering lets you simply type `aideck` from anywhere:

```sh
aideck link      # register (one time, for this computer)
aideck unlink    # undo it
```

**This is safe to do once and forget.** What gets registered is a tiny launcher that
looks for the nearest `ai-deck-kit.json` and hands over to *that* project's engine.
So:

- Register **once**, and it works in every deck project you create afterwards.
- You never re-register when you move a folder, install into a new project, or
  upgrade a project's engine.
- Each project keeps running its own engine version. One project's upgrade cannot
  change another project's output.

If registration reports that the folder is not on your `PATH`, it prints the exact
line to run to fix it. Until you do, use `./aideck` instead.

> Everything else stays project-scoped: your decks, designs, and the toolkit itself
> never leave the project folder.

---

## 5. Make your first presentation

```sh
aideck new my-talk --template swiss-modern
```

This creates `decks/my-talk.deck/`, containing:

- `content.md` — **the one file that holds your words.** Text, images, speaker notes.
- `deck.json` — which template and slide types the deck uses.
- `assets/` — images and other files you add.
- `template/` — a snapshot of the design, so the deck always renders the same way.

Three designs ship with the kit:

```sh
aideck template list
```

| Template | Best for |
| --- | --- |
| `swiss-modern` | Clean, typographic business decks |
| `linear-dark` | Dark, product-launch style decks |

**Now hand it to your agent.** Open your AI agent in this folder and ask for what you
want, for example: *"Fill in my-talk with a 10-slide pitch for our Q3 launch."* The
agent edits `content.md` and the slide structure for you. You review the result in
the browser (next step) and ask for changes in plain language.

---

## 6. See it in your browser

```sh
aideck serve my-talk
```

Your browser opens with the deck. Leave it running while you and the agent work —
it refreshes as the content changes. Press `Ctrl + C` in the terminal to stop.

```sh
aideck serve                              # gallery of every design available here
aideck serve my-talk                      # preview a deck
aideck serve deck my-talk                 # explicit deck form
aideck serve template swiss-modern        # preview a design on its own
aideck serve --deck my-talk --port 4000   # flag form remains supported
aideck serve my-talk --no-open            # do not open a browser window
```

The positional, explicit `deck`/`template`, and `--deck`/`--template` forms are
equivalent. Ambiguous or unknown targets fail instead of falling back to the gallery.

Before the browser opens, `serve` prints exactly what it resolved — the deck's folder,
or the design's name, where it came from, and its version. If you ask for a deck and
name a design (or the other way round), it says so and tells you the right command
rather than showing you something else.

The preview is read-only: you cannot break a deck by clicking around in it. A feedback
toolbar (bottom-right) lets you click an element, leave a note, and copy your notes to
paste into your agent — it never shows up in `aideck export html/pdf` output.

### Present with speaker notes

```sh
aideck present my-talk            # presenter window + audience window, live deck
aideck present my-talk --export   # present the frozen HTML export instead
```

The presenter window shows the current and next slide, your notes, a talk clock
and per-slide timers; the audience window mirrors the slide on a second display.
Notes live in `content.md` under `### Speaker Notes` and may open with optional
`Pacing:`, `Target:` and `Cue:` lines. Exports never contain speaker notes.

---

## 7. Come back to earlier work

Nothing is stored in a session, so picking up where you left off is just:

```sh
cd my-presentations   # the folder you installed into
aideck list           # every deck, its status, template and slide count
aideck serve --deck my-talk
```

`aideck list` is the fastest way to remember what you have. To continue with your
agent, open it in this folder and name the deck — the skills and the deck's own
`content.md` carry all the context it needs.

Working on a design rather than a deck:

```sh
aideck template new my-brand         # start your own design in templates/
aideck serve --template my-brand     # review it
aideck template validate my-brand    # check it
aideck template list                 # every design this project can use
```

Designs live in one place: your project's `templates/` folder. The designs that came
with the toolkit sit in `engine/templates/` and are never edited in place — if you
give your own design the same name as one of them, yours is the one that gets used.

---

## 8. When a design changes

A deck keeps its own copy of the design it was built with. Editing a design never
disturbs decks you already made — that is deliberate, so a tweak cannot quietly
reflow a finished presentation.

```sh
aideck deck status                       # how each deck compares to its design
aideck deck retemplate my-talk           # bring one deck up to the current design
aideck deck retemplate my-talk --to other-design   # move it to a different design
aideck guidance status                   # inspect engine/template/deck guidance
aideck guidance sync                     # backfill or refresh generated local guidance
aideck guidance sync --deck my-talk      # only this deck's root guidance
aideck guidance sync --template my-brand # only this project template
aideck guidance status --deck my-talk    # inspect just this deck + engine authority
```

Do this one deck at a time, with your agent, and look at the result afterwards.
The command swaps the design copy and never touches your words; if the new design
cannot render a slide type the deck uses, it refuses and leaves the deck alone.

Guidance selectors are mutually exclusive; without a selector all project bundles
are reconciled. Replaced guidance is retained in numbered `.backup` files.
Guidance sync does not retemplate decks or modify frozen snapshots. Shipped
template guidance arrives with the engine, not through project guidance sync.

---

## 9. Export and share

```sh
aideck export html my-talk                 # one self-contained file (default)
aideck export html my-talk --mode web      # index.html + referenced assets/ folder
aideck export pdf my-talk                  # flattened PDF (needs Chrome)
```

Both land in `decks/my-talk.deck/.build/export/`.

`single` is the default and produces one `index.html` that can be opened with
`file://`. `web` produces a folder containing `index.html` and only the assets
used by the rendered slides; serve or share that folder as a static site. Both
exports are built without external runtime dependencies and the page does not
make external network requests. Web mode may read its adjacent same-origin
`assets/` files, which is the expected browser load for that delivery format.
The export scans deck/template sources, embeds Google Fonts at build time, and
runs a strict CSP check when Chrome/Chromium is available.

To hand the whole deck — content, images and design — to someone else:

```sh
aideck pack my-talk                            # creates decks/my-talk.deck.zip
aideck unpack decks/my-talk.deck.zip --to decks
```

Packing uses the `zip` command, which macOS and most Linux systems already have.

---

## 10. Keeping the toolkit current

```sh
aideck upgrade                  # newest engine on main (may be ahead of the latest release)
aideck upgrade --to <version>   # a tagged release, e.g. --to 1.5.2
```

Only `engine/` is replaced. Your `decks/` and `templates/` are never copied, moved,
or rewritten. Upgrading is a single command — you never delete and reinstall, and you
never lose work. After upgrading, the kit runs its own health check and reports any
deck that expects an older format; it will not silently rewrite your content.

---

## 11. Removing things

Everything the kit created can be removed from your project with one command. All of
them list exactly what will be deleted first, and all of them require `--yes` so
nothing goes away by accident.

```sh
aideck remove deck old-talk --yes                 # delete one deck
aideck remove template old-brand --reassign swiss-modern --yes
aideck reinstall                                  # repair the toolkit's parts
aideck uninstall --yes                            # remove the toolkit, keep your work
aideck uninstall --purge --yes                    # remove the toolkit AND your decks/designs
```

Removing a design that decks are using needs `--reassign`: the kit moves those decks
onto the design you name **before** deleting anything, so no deck is ever left
pointing at something that is gone. It refuses rather than guessing.

`aideck uninstall` on its own removes `engine/`, the workspace pointer and the `./aideck` wrapper, and leaves
`decks/` and `templates/` untouched — your presentations survive. `--purge` is the
one that deletes your work too. Either way, it also runs `skills unwire` for you —
the skill links, Claude safeguard hooks, and boundary notes in `AGENTS.md`,
`CLAUDE.md` and `.gitignore` go with it, so nothing dangling is left behind.

---

## 12. If something goes wrong

Run this first. It checks your software, the workspace, and every deck:

```sh
aideck doctor
```

`aideck verify` is the same workspace check without the software part — quick enough to
run any time, and what the Claude safeguard runs after your agent finishes editing.

| Symptom | What to do |
| --- | --- |
| `aideck: command not found` | Use `./aideck` from your project folder, or run `./aideck link` and follow its `PATH` instructions. |
| `No AI Deck Kit workspace found here` | You are outside a deck project. `cd` into the folder you installed into. |
| Install stops on missing software | Install what section 1 lists, then run the installer again. |
| Install fails while downloading | Usually internet, a company proxy, or a VPN. Reconnect and run it again. |
| PDF export fails | Install Google Chrome, or use `aideck export html` instead. |
| The agent does not know about decks | Run `aideck skills wire` and point it at your `.claude` or `.agents` folder. |
| Preview fails to start after an upgrade | Run `aideck reinstall`. |
| A deck looks out of date | Run `aideck deck status`, then re-sync it with your agent (section 8). |

Full command list:

```sh
aideck --help
```

---

## For maintainers

This repository is the development home of the engine itself. Decks and templates
are authored in *other* projects that install the kit.

- [docs/project-overview-pdr.md](docs/project-overview-pdr.md) — product definition
- [docs/system-architecture.md](docs/system-architecture.md) — module map
- [docs/deck-format-spec.md](docs/deck-format-spec.md) — the `.deck` bundle format
- [docs/deployment-guide.md](docs/deployment-guide.md) — install, upgrade, CI/CD
- [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) — third-party licenses (e.g. `agentation`)

```sh
npm run lint && npm run typecheck && npm run validate
npm run test:serve && npm run test:lifecycle && npm run test:boundary && npm run test:smoke
npm run build && npm run build:check   # dist/ is committed; keep it current
```
