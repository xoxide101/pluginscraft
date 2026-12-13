# Craft editor, clip-art picker, craft-docs.js — hand-off for Freebuff (2026-12-12)

This answers **"Plugins — work for Claude"** (the notes from Syncraft `v1 · 33`), item by item, and says what Syncraft
has to copy now. Every file named here is a master in PluginsCraft (root and `include/`); `craft-deploy/sync-includes.py`
copies it into every app that already has it.

## What Syncraft should copy (from PluginsCraft into `js/vendor/`)

| File | Why |
|---|---|
| `clipart-picker.js` | Syncraft's `into` change is now the master, plus a shared `clipCss()` and fallback button CSS |
| `craft-editor.js` | v2: `opts.into`, your store prefix, Picture / Clip art / Document, File group, right-click menu, help |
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
