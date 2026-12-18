/* ABDCraft (Art Border Design Craft): the keeper of your border designs, for the designer page in this folder.
   The designer is the original Border designer made for ShiftCraft, copied here on its own (2026-12-18). It asks a keeper
   (window.BORDER_HOST) for the list of designs; this one keeps them in this browser under its own name, 'abdcraft-borders',
   shared with no other app. Every change is kept as you go. */
(function () {
  const KEY = 'abdcraft-borders';
  let mem = { designs: [], current: '' };
  const get = () => { try { const b = JSON.parse(localStorage.getItem(KEY) || 'null'); if (b && Array.isArray(b.designs)) return b; } catch (e) { /* blocked */ } return JSON.parse(JSON.stringify(mem)); };
  const put = (b) => { mem = JSON.parse(JSON.stringify(b)); try { localStorage.setItem(KEY, JSON.stringify(b)); } catch (e) { /* blocked or full: kept for this visit */ } };
  window.BORDER_HOST = {
    get, put,
    opener: () => null,          // not opened from a printout
    back: () => false, goBack() {},
    usingOnPrint: () => false, useOnPrint() {},
  };
})();
