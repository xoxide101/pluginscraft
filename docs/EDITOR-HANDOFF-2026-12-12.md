# Craft editor, clip-art picker, craft-docs.js — hand-off for Freebuff (2026-12-12)

This answers **"Plugins — work for Claude"** (the notes from Syncraft `v1 · 33`), item by item, and says what Syncraft
has to copy now. Every file named here is a master in PluginsCraft (root and `include/`); `craft-deploy/sync-includes.py`
copies it into every app that already has it.


> **⚠ Before you push anything to PluginsCraft:** the masters already have everything your `.pc-master/` scratch copy was
> going to add (the `into` option and Esc fix in `craft-editor.js`, `clipart-picker.js` **and** `craft-color-tool.js`, the
> fallback button CSS), and much more. **Do not push the scratch copies over them**, or this work is lost. Pull PluginsCraft
> first and copy *from* it into Syncraft; delete `.pc-master/`.

## What Syncraft should copy (from PluginsCraft into `js/vendor/`)

| File | Why |
|---|---|
| `clipart-picker.js` | Syncraft's `into` change is now the master, plus a shared `clipCss()` and fallback button CSS |
| `craft-editor.js` | v2: `opts.into`, your store prefix, Picture / Clip art / Document, File group, right-click menu, help |
| `craft-color-tool.js` | `open({ into })`: the full colour tool (rings, wheels, Office menu, honeycomb, harmonies, schemes, My swatches, recent, slots, from a picture) inside the note dialog; Esc closes only it |
| `craft-docs.js` | **new**, must sit **beside** `craft-editor.js`: it reads and writes the document formats (loaded only when first used) |

Keep `data-store-prefix="syncraft."` on the editor's script tag: it still works the same (`LS_PREFIX`).
Pass `into: editorDialog` to `CraftEditor.mount()` (or `attach()`), as you already do for the picker.
Without `craft-docs.js` beside the editor, Document / Open / Save as say “the document reader (craft-docs.js) is not beside
the editor on this page” and nothing else breaks. To load it from somewhere else: `scripts: { docs: ['path/craft-docs.js'] }`.

## Item by item

1. **`into` in `clipart-picker.js` — done.** Syncraft's copy is the master now: `open({ …, into })` and `keepAsk({ …, into })`
   append to `(into || document.body || document.documentElement)`. Esc in **both** windows now stops there
   (`preventDefault` + `stopPropagation`), so a dialog behind never sees it.
   *Checked:* a modal `<dialog>` with the editor inside and `into: dialog`; the picker opened inside it, took typing in its
   search box, Esc closed the picker only (the dialog had no `cancel` event).
2. **`into` in `craft-editor.js` — done.** `opts.into` (an element). Every window the editor makes goes there: the small ask
   (Link, “Insert table… any size”, picture description, Save as name), the toast, symbols / quick emoji, the table-size grid,
   the table's chosen-cell marks, the Background panel, the right-click menu and the help card. Esc closes the top one only
   (`escKey()` in the editor: a capture listener, removed when the window closes). Without `into`: `document.body`, as before.
   *Checked:* Link inside the modal dialog: typing + Enter made the link, the dialog stayed open; help card: Esc closed it only.
3. **Fallback CSS in the picker — done.** `clipCss()` (once per page, used by `open` and `keepAsk`) adds plain looks for
   `.craft-clip .btn`, `.btn.primary`, `.btn.outline`, `:disabled`, `:focus-visible`, from `--line`, `--panel-2`, `--accent`
   with fallbacks. *Not yet checked* on a page with no app CSS at 360 px — please look in Syncraft.
4. **Syncraft's local changes in the masters — done.**
   - 4a. The insert group reads **Picture**, **Clip art**, **Document** (icon + word; the words go when the bar is narrow,
     the hover tip stays). **Barcode** shows only where the engine is: `opts.scripts.barcode` given or `window.CraftBarcode`
     on the page (`opts.barcode: false` hides it always). So Syncraft has no Barcode button without changing anything.
   - Syncraft's `tk.destroy()` (the page-wide `selectionchange` listener goes) is in, and it also removes the scroll / resize
     listeners and the marks. `api.destroy()` also takes off the right-click menu, drop and F1 listeners and the
     ResizeObserver.
   - Syncraft removed the Background panel's “Clip art…” button; the master keeps it (it works inside `into` now).
     Remove it again in your copy only if you still want it gone.
5. **A real clip-art server — not done** (still to do: ClipArtCraft's PHP server, a picture larger than a tile).
6. **Phone and tablet — not done.**
7. **Code review points:** no new globals besides `window.CraftDocs` (new file); no new dependency (zip reading uses the
   browser's `DecompressionStream`); storage names and the picker's data shape unchanged; Esc and the backdrop close only
   the top window; the right-click menu moves with ↑ ↓, Enter, Esc.
8. **Follow-ups:** 9 (paste a picture) works: Ctrl+V of a picture goes in, and a big one is made smaller (1600 px on its
   longest side) instead of refused; drop works too. The others are still open.

## New in the editor (v2, `CraftEditor.v === 2`)

- **Insert › Document** — a file's contents at the cursor (several files at once): Word `.docx` (headings, bold / italic /
  underline / strike, colours, sizes, highlight, sub / superscript, alignment, bullet and numbered lists, tables with
  merged columns, pictures, links), OpenDocument `.odt` (paragraphs, headings, lists, tables), rich text `.rtf` (formatting,
  colours, sizes, alignment, tables, PNG / JPEG pictures), web pages (cleaned), Markdown, text, CSV / TSV (a table), JSON
  (as code). Any other file → a 📎 link (a `data:` link with its name, up to `opts.fileMax`, 2 MB). Pictures → pictures.
- **Drop** pictures and files on the text: they go in where they are dropped.
- **File group** (only when asked: `groups: [..., 'file']`): 📂 Open (replace; Undo brings the old text back),
  💾 Save as (web page, Word `.doc`, RTF, text only, Markdown), ⧉ Copy (with formatting as `text/html` + `text/plain`,
  text only, HTML code, RTF code), ⇄ Change (make it all text only, or clean it).
- **Paste:** RTF on the clipboard (WordPad and the like) becomes formatted text (when there is no HTML).
- **Right-click menu** (`.cre-menu`): cut, copy, paste, paste as text only (paste needs the browser's clipboard permission;
  when refused it says to use Ctrl+V), select all; for chosen words a strip of B I U S x² x₂ ⌫ and AB ab Ab A. 🔗; on a link:
  open, change, remove; on a picture: S / M / L / page wide / own size, wrap left / centred / right / in line, description,
  delete; in a table: rows, columns, merge or split, delete; an Insert strip; Help. **Shift (or Ctrl) + right-click** gives the
  browser's own menu (spelling suggestions).
- **Help:** a `?` button on the bar and **F1** in the text open a card with every tool and how to use it (`api.help()`).
  Every bar button's hover tip says what it does and how.
- **Compact bar:** a ResizeObserver puts `cre-narrow` on the bar under 760 px (words beside icons go, smaller buttons for
  `own` bars) and `cre-tiny` under 480 px; `opts.compact: true` keeps it narrow always.
- **api** adds `open(files, replace)`, `save(fmt, name)`, `copy(how)`, `help()`.
- **opts** adds `into`, `compact`, `barcode`, `fileName`, `fileMax`, `pictureSide`.

## craft-docs.js (new shared part)

`CraftDocs.read(file)` → `{ html, kind, name }` or `null`; `write(html, fmt, name)` → `{ blob, name }`; `save(…)`;
`rtfToHtml`, `htmlToRtf`, `htmlToMarkdown`, `markdownToHtml`, `textToHtml`, `csvToHtml`, `docxToHtml`, `odtToHtml`, `unzip`.
Old binary Word (`.doc` before 2007) is refused with a plain message (save it as `.docx` or `.rtf` first).
*Checked 2026-12-12* by dropping a deflate-packed `.docx` (heading, centred bold + red italic, a numbered list, a table with
a merged row), an `.rtf` (centred bold, a colour, `\'e9`), a `.md` and a `.csv` with a quoted comma on the text: all came in
right. HTML → RTF → HTML keeps headings (as bold large text), alignment, bold, colour, underline, accents, tables and links;
lists come back as “•” lines (RTF has no list a simple reader can keep).

## Later the same day: cleaner bar, sections, tables, colours

- **Cleaner bar** (`own` bars, i.e. `mount()`): every group is a rounded cluster that wraps as a whole; buttons and selects keep
  one height (26 px; 24 narrow; 22 tiny) and their own widths even when the app's CSS says `select { width: 100% }` or pads
  buttons (that is why Syncraft's "Lines", "Date", "Paste", "Delete" and "Borders" were stretched). The editor never grows
  wider than its box (`.cre-wrap`: `minmax(0, 1fr)`); the empty table-tools frame no longer shows.
- **☰ Sections** (end of the bar, beside `?`): the person ticks which sections show — Style, Font, Paragraph, Insert,
  Table tools, Undo and paste, File — or picks a set: **Everything**, **Writing**, **Mail**, **Simple**. Kept per app
  (`<prefix>craft-editor-sections`). `mount()` now offers all seven by default (`opts.groups` still limits them;
  `opts.show` sets the first choice; `opts.sections: false` hides ☰). For Syncraft's note: the top section of the dialog is
  the **object** (title, stage, tags, colour, its own Insert); the editor below is only the text, so leave them apart.
- **Colours:** the editor's text colour, highlight, shading and background buttons open the full Craft colour tool inside
  the note dialog (`into` is passed on). Copy `craft-color-tool.js` too.
- **Tables** (the table tools and the right-click menu):
  - **⇲ Size:** fit the note (100%), **fit − 10%** (90%, centred), three quarters, half, fit the contents, even columns;
    place left / centred / right. Every table has `max-width: 100%` and cells wrap long words, so small notes keep it inside.
    New tables take the width picked under the size grid (remembered; `opts.tableWidth` sets the app's default).
  - **▢ Borders:** all, thick, dashed, outside, box, rows, none.
  - **⚙ More:** padding compact / normal / roomy, banded rows, header column, cell text left / centred / right, **sort by
    this column** (numbers as numbers; a header row — ▤ Header, `th` or bold — stays on top), copy for Excel / as CSV,
    turn the table into text.
  - Right-click in a table: 100%, −10%, ↔, even columns, A→Z, banded, plus rows / columns / merge / split / delete.
  *Checked:* in a modal dialog with hostile app CSS at 1200 px: sort kept the heading and gave 3, 12, 100; −10% gave a
  centred 90% table; no sideways scroll; the Simple set left font, paragraph and undo; the colour tool opened inside the
  dialog and its pick applied.

## For Freebuff: what changed in PluginsCraft (evening, 2026-12-12)

Pull these into `apps/syncraft/js/vendor/` and keep your two local edits (the colour tool's store prefix and
`barcode: false`):

| File | Changed |
|---|---|
| `craft-editor.js` | **Menu row**, **rows**, **object strip**, `api.insert()`, sections, table tools, sturdier bar CSS (below) |
| `craft-color-tool.js` | `open({ into })` + Esc closes only the colour window (unchanged since the afternoon) |
| `craft-docs.js` | unchanged since the afternoon (must sit beside the editor) |
| `clipart-picker.js` | unchanged since the afternoon |

**craft-editor.js, new tonight:**
- **Menu row** above the tools: File, Edit, View, Insert, Format, Table, Help. Made from the bar's own controls, so every
  line does what its button does, even for sections switched off. `api.menubar`; `mount()` shows it (`opts.menubar: false` hides
  it; the person can hide it under View or ☰).
- **Rows:** ☰ or View › Rows: Auto, or 2–6 even rows that line up at both edges (a square block, like Word or CKEditor).
  If the chosen count cannot fit the width, the word labels go first (icons + tips), then it uses the fewest even rows that
  fit; no row ever wraps raggedly. Kept per app (`<prefix>craft-editor-rows`); `opts.rows` sets the app's default; `api.rows(n)`.
- **Objects, one strip for all:** click a picture, clip art, a table or a 📎 file: ⇤ ↔ ⇥ (own line left / centred / right),
  ◧ ◨ (text wraps round it), ≡ (in the line), size (Fit 100%, Fit − 10%, ¾, ½, ⅓, ¼, own size, your own %), − / + in 10%
  steps, drag the corner to scale, ✎ description (pictures) or name (files), ✕ delete. Sizes are % of the note (or the cell),
  so they scale with the note. Nothing extra is saved in the HTML (the frame and strip are overlays). `api.select(el)`.
- **`api.insert(kind)`**: `'picture' | 'clipart' | 'document' | 'file' | 'table' | 'link' | 'line' | 'symbol' | 'emoji'`.
  Your note's own Insert pill (Picture… Clip art… Document… Table Link…) can call these, so inserting is the same from the
  pill, the bar, the menu row and the right-click menu. Put the cursor where it should go first (it goes at the end of the
  text if the cursor is not in the editor).

**Checks:** `node --check` on the vendored files; open a note: the menu row shows, ☰ › Rows 3 gives three straight rows; click
a picture: the strip shows; ◧ wraps text; ½ halves it; drag the corner; click a table: the same strip; Fit − 10% centres it.

### Later still: the File menu and the basics (craft-editor.js only)

- **The File menu works in every app now**, even when the bar has no File section (Syncraft's showed blank: it passes
  its own `groups`). Menus whose section is missing (Insert, Format) hide themselves.
- **File:** 🗋 New · 📂 Open (this computer) · ☁ Open from My files (when `craft-files.js` is on the page) · 💾 Save (Ctrl+S)
  · Save as (download) · Save to My files as… · Export (PDF via print, Word, RTF, Markdown, text, web page) · 🖨 Print / PDF
  (Ctrl+P, only the text) · ✉ Mail it · ⇪ Share · ⓘ Properties (words, characters, paragraphs, pictures, tables, links,
  reading time, size) · ⟲ Recover the last draft · Copy all · Change all.
- **Edit:** ⌕ Find (Ctrl+F), Find and replace (Ctrl+H) with Match case, Replace, All (one Undo).
- **Save, for an app:** pass `opts.onSave(html, { text })` (may return a Promise) or call `api.onSave(fn)`; Ctrl+S and 💾 then
  save the note itself. `opts.saveText` names the button's menu line ("Save the note"), `opts.savedText` the toast. Without
  it, Save goes to My files (logged in or this browser), else downloads a web page.
- **My files:** `opts.folder` (default `opts.app`, else "Documents") is the My files folder.
- **Drafts:** kept in this browser as you type, per app (`opts.app`) and `opts.draftKey` (give each note its own key, e.g.
  its id); `opts.drafts: false` turns them off.
- New API: `api.newDoc()`, `api.print()`, `api.saveIt()`, `api.mail()`, `api.share()`, `api.properties()`, `api.find(replace)`,
  `api.recoverDraft()`, `api.onSave(fn)`.
- **For Syncraft:** no need to limit `groups` any more: pass none (all sections) and the person chooses with ☰; use
  `opts.show` for the first choice. Pass `onSave` (the note's save), `draftKey` (the note id) and `app: 'syncraft'`.
- **Safe HTML on load (later):** `mount({ html })`, `api.setHtml()`, opening a web-page file and the kept draft now go
  through `CraftEditor.safe(html)`: all formatting stays, but scripts, frames, forms, `on…` handlers, `javascript:`
  links and `srcdoc` go. A note synced from another device cannot run code in the page. Apps may call
  `CraftEditor.safe()` themselves before showing stored HTML anywhere else.
