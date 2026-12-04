# Craft data: one login, one set of formats

How every Craft app knows who you are and keeps what you make. Followed first by LibraryCraft and FoodCraft
(2026-12-04); ICalCraft, ClipArtCraft and ContactsCraft already work this way.

## Who you are: the Craft account (AccountCraft)

- One user ID and password for every Craft app, kept by AccountCraft (`/craft/accountcraft/account.php`).
  Apps work as a guest without it.
- The page sends the login as the header **`x-craft-token`** (never in a link). The page reads it from
  localStorage `craft-account` (`.token`), and only while `CraftAccount.user()` says you are logged in.
- An app's own server asks AccountCraft `GET api/me` with that header and caches the answer for 60 seconds. Copy
  `account_user()` from `icalcraft/server/icalcraft-server.php`, or `craft_user()` from `librarycraft/api/auth.php`.
- **Roles.** `owner` is the main site admin and has every power in every app. Everyone else gets their right per app
  from **AccountCraft › People › Apps › Rights in the apps** (`APP_RIGHTS` in account.php, `approles` in `api/me`):
  - clipartcraft: look / add / editor / admin
  - librarycraft: viewer / editor / admin
  - foodcraft: member / admin

  The first right in each list is the default. `apps` (a list, or null for every app) says which apps someone may use.
- A header login needs no CSRF token: other sites cannot send custom headers here.
- An app may keep its older own accounts until everyone has moved over, folded away under "older".
- Logging in or out of the Craft account fires the `craft-account` event in every open Craft tab. Apps redraw on it.

## Where things are kept

| What | Where | Format |
|---|---|---|
| Your own settings and state in one app | AccountCraft `data/<app>/<key>` (`CraftAccount.get/put`) | one JSON document, the same shape as that app's backup file |
| Things shared by every app (yours) | AccountCraft `data/craft/<key>` | JSON |
| An app's shared content (dictionary records, recipes, pictures) | the app's own database | rows with who and when (below) |
| A location's or company's data | AccountCraft `locations/ID/data/<app>/<key>` | JSON, `base` and `changed` for clashes |
| Pictures people add | the server, as data (database or data files), never loose image files | |

- **People in app tables** are linked by their Craft user id (`craft_id`, for example `u…`), never by name. FoodCraft:
  `users.craft_id`. A row made for a Craft person has no password of its own.
- **Times**: ISO 8601 UTC, `2026-12-04T21:15:00Z`. Older tables may still use epoch numbers; convert at the edge.
- **Who changed it**: `changed` (time) and `by` / `changed_by` / `updated_by` (the Craft user name) on every shared row.
- **Backups and exports**: `{ app: '<app>-backup', version: 1, made: <ISO time>, … }`, UTF-8 JSON. The same document
  goes to the file, the browser and the account. LibraryCraft's is `librarycraft-backup` (settings, lists, user,
  mydict, recent, spellopts), kept as `data/librarycraft/state`.
- **Your spelling words** are one list for every app: localStorage `craft-words-mine` (lowercase words), shared by
  LibraryCraft's own dictionary and the Craft spell check (craft-words.js).
- Credentials never go into data, links, repos or web folders.

## Big tables (FoodCraft, 2026-12-04; for LibraryCraft and every large store next)

Measured on .8 (2 threads): page start-up went from 3–5 s per call to under 10 ms.
- **Cache whole-table counts** (totals, A–Z, categories, sizes) in a small file cache. Clear it on every write, and
  put the newest row id in the key, so writes that bypass the API (CLI imports) still start fresh counts.
- **Never `LIKE '%word%'` over millions of rows.** Use a FULLTEXT index (`MATCH … AGAINST ('+word*' IN BOOLEAN
  MODE)`), but only when the visible set is large: for a guest who sees a few rows, the visibility index is faster.
- **Sort keys as VIRTUAL columns with an index** (`title_key`, `first_letter`). They are added instantly
  (MariaDB 10.3+), worked out from the row, and never stale. A page then reads 24 rows in order and stops,
  instead of sorting everything.
- **CRC32 word indexes** for "which rows contain these words": `(word_crc, row_id, part_no)` as the primary key, plus
  `(row_id, word_crc)`. Use the rarest words to find candidates, then score them all.
- **Heavy jobs run in small resumable steps** that the owner starts. The page drives the loop, aiming for about
  3 s per step, and the cursor is kept in `fc_jobs`. Never run one huge ALTER or a burst of test queries on the
  live server: a runaway query plus PHP's session lock can freeze the site for minutes.
