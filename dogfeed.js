// Live dog lists for the public site, read straight from DogTrack (Supabase).
// Only dogs marked "On the website" in DogTrack are visible, and only their
// public fields (name, photo, website description). If the request fails,
// the cards already written into the page stay as they are.
(function () {
  const URL = 'https://ttuascspqspmjaeeoxwz.supabase.co/rest/v1/dogs';
  const KEY = 'sb_publishable_e7lZXGa-9bKlL03tXUXR2A_AhJ3dPOw';
  const COLS = 'id,name,breed,sex,status,photo_url,adopted_date,web_vitals,web_blurb,web_facts,web_alt,web_photo_pos,web_detail,web_sort';
  const APPLY = 'https://form.jotform.com/262514500159047';

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lines = s => esc(s).replace(/\n/g, '<br>');
  const bySort = (a, b) => (a.web_sort ?? -1) - (b.web_sort ?? -1)
    || String(b.adopted_date || '').localeCompare(String(a.adopted_date || ''));

  async function load(statuses) {
    const q = `${URL}?select=${COLS}&status=in.(${statuses.join(',')})`;
    const r = await fetch(q, { headers: { apikey: KEY, Authorization: 'Bearer ' + KEY } });
    if (!r.ok) throw new Error('dog list ' + r.status);
    return (await r.json()).sort(bySort);
  }

  // A fact line is "Label: value". The value is colored green/red/grey by its
  // first word (Yes / No / Unknown, Not tested); start it with (yes), (no) or
  // (maybe) to choose the color yourself.
  function fact(line) {
    const i = line.indexOf(':');
    if (i < 0) return `<li>${esc(line)}</li>`;
    const label = line.slice(0, i).trim();
    let v = line.slice(i + 1).trim(), cls = null;
    const m = v.match(/^\((yes|no|maybe)\)\s*/i);
    if (m) { cls = m[1].toLowerCase(); v = v.slice(m[0].length); }
    else if (/^yes\b/i.test(v)) cls = 'yes';
    else if (/^no\b/i.test(v)) cls = 'no';
    else if (/^(unknown|not tested)\b/i.test(v)) cls = 'maybe';
    return `<li><b>${esc(label)}:</b> ${cls ? `<span class="${cls}">${esc(v)}</span>` : esc(v)}</li>`;
  }

  function adoptCard(d) {
    const pending = d.status === 'pending_adoption' || d.status === 'foster_to_adopt';
    const label = d.status === 'foster_to_adopt' ? 'Foster to Adopt' : pending ? 'Adoption Pending' : 'Available';
    const pos = d.web_photo_pos ? ` style="object-position: ${esc(d.web_photo_pos)};"` : '';
    const facts = (d.web_facts || '').split('\n').map(s => s.trim()).filter(Boolean).map(fact).join('');
    const name = esc(d.name);
    return `
    <div class="dog">
      <div class="dog-photo"><img src="${esc(d.photo_url)}" alt="${esc(d.web_alt || d.name)}"${pos}></div>
      <div class="dog-body">
        <span class="dog-status"${pending ? ' style="background: var(--gold);"' : ''}>${label}</span>
        <div class="dog-name">${name}</div>
        ${d.web_vitals ? `<div class="dog-vitals">${esc(d.web_vitals)}</div>` : ''}
        ${d.web_blurb ? `<p class="dog-blurb">${lines(d.web_blurb)}</p>` : ''}
        ${facts ? `<ul class="facts">${facts}</ul>` : ''}
        <div class="dog-actions">
          <a href="${APPLY}" target="_blank" rel="noopener" class="btn btn-primary btn-sm">${pending ? 'Apply as a backup for ' : 'Apply for '}${name}</a>
          <a href="mailto:info@rockysrescueranch.org?subject=${encodeURIComponent('Question about ' + d.name)}" class="btn btn-dark btn-sm">Ask about ${name}</a>
        </div>
      </div>
    </div>`;
  }

  function alumCard(d) {
    const pos = d.web_photo_pos ? ` style="object-position: ${esc(d.web_photo_pos)};"` : '';
    const detail = d.web_detail || d.breed || '';
    return `
      <div class="alumni-card" data-dog="${d.id}">
        <img src="${esc(d.photo_url)}" alt="${esc(d.name)}"${pos}>
        <span class="alumni-heart">Adopted ♥</span>
        <div class="alumni-overlay">
          <div class="alumni-name">${esc(d.name)}</div>
          ${detail ? `<div class="alumni-detail">${esc(detail)}</div>` : ''}
        </div>
      </div>`;
  }

  async function adoptable() {
    const box = document.getElementById('dog-list');
    if (!box) return;
    const dogs = await load(['available', 'pending_adoption', 'foster_to_adopt']);
    box.innerHTML = dogs.length ? dogs.map(adoptCard).join('')
      : '<p style="padding:2rem 0">Every dog in our care is spoken for right now. Check back soon, or apply anyway and we will reach out when the right dog comes in.</p>';
  }

  async function alumni() {
    const grid = document.querySelector('.alumni-grid');
    if (!grid) return;
    const dogs = await load(['adopted']);
    const live = new Set(dogs.map(d => d.photo_url));
    // Drop the hand-written cards for dogs DogTrack now covers; keep the older alumni.
    grid.querySelectorAll('.alumni-card').forEach(c => {
      const img = c.querySelector('img');
      if (img && live.has(img.getAttribute('src'))) c.remove();
    });
    grid.insertAdjacentHTML('afterbegin', dogs.map(alumCard).join(''));
  }

  const run = () => Promise.all([adoptable(), alumni()]).catch(e => console.warn('Live dog list unavailable; showing saved copy.', e));
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();
