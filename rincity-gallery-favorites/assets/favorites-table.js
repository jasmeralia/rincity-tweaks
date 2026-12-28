/* globals rincgf */
(function () {
    'use strict';

    const container = document.querySelector('.rin-favorites-table-container');
    if (!container) return;

    const cfg = window.rincgf || {};
    if (!cfg.restBase || !cfg.nonce) return;

    const SORTS = [
        ['gallery_published_at', 'Published'],
        ['favorite_added_at', 'Favorited'],
        ['note_updated_at', 'Note updated'],
        ['title', 'Title'],
    ];

    // -------------------------------------------------------------------------
    // State
    // -------------------------------------------------------------------------

    let allRows    = [];
    let sortCol    = 'gallery_published_at';
    let sortDir    = 'desc';
    let searchTerm = '';
    let notedOnly  = false;
    let tags       = [];   // active category filters
    let selectedId = null; // gallery_id shown in the drawer
    let draft      = null; // note text while editing, otherwise null
    let drawerMsg  = '';
    let busy       = false;
    const ui       = {};   // persistent nodes, so typing and focus survive updates

    boot();

    async function boot() {
        container.textContent = '';
        container.appendChild(el('p', { className: 'rincgf-table-loading', textContent: 'Loading…' }));
        try {
            const data = await apiFetch('GET', '/favorites');
            allRows = data.rows || [];
        } catch (err) {
            container.textContent = '';
            container.appendChild(el('p', { className: 'rincgf-error', textContent: 'Could not load favorites. Please refresh the page.' }));
            return;
        }
        buildShell();
        update();
    }

    // -------------------------------------------------------------------------
    // Shell — created once
    // -------------------------------------------------------------------------

    function buildShell() {
        container.textContent = '';

        ui.search = el('input', { type: 'search', className: 'rincgf-search', placeholder: 'Search titles, notes, categories' });
        ui.search.setAttribute('aria-label', 'Search favorites');
        // Never recreate the input, so mobile keyboards stay open.
        ui.search.addEventListener('input', () => { searchTerm = ui.search.value; update(); });

        const toolbar = el('div', { className: 'rincgf-toolbar' });
        toolbar.appendChild(ui.search);
        toolbar.appendChild(el('span', { className: 'rincgf-sort-label', textContent: 'Sort by' }));

        ui.pills = SORTS.map(([col, label]) => {
            const pill = button('rincgf-pill', label, () => setSort(col));
            toolbar.appendChild(pill);
            return [col, pill];
        });
        ui.direction = button('rincgf-pill rincgf-direction', '', () => {
            sortDir = sortDir === 'asc' ? 'desc' : 'asc';
            update();
        });
        ui.noted = button('rincgf-pill', 'With notes', () => { notedOnly = !notedOnly; update(); });
        toolbar.appendChild(ui.direction);
        toolbar.appendChild(ui.noted);

        ui.status = el('div', { className: 'rincgf-status-row' });
        ui.summary = el('span', { className: 'rincgf-summary' });
        ui.summary.setAttribute('aria-live', 'polite');
        ui.chips = el('span', { className: 'rincgf-chips' });
        ui.clear = button('rincgf-link-btn', 'Clear all', () => {
            searchTerm = ui.search.value = '';
            notedOnly = false;
            tags = [];
            update();
        });
        ui.status.append(ui.summary, ui.chips, ui.clear);

        ui.empty = el('p', { className: 'rincgf-empty' });
        ui.grid = el('div', { className: 'rincgf-grid' });
        container.append(toolbar, ui.status, ui.empty, ui.grid);

        // The drawer lives on <body> so theme stacking contexts cannot clip it.
        ui.layer = el('div', { className: 'rincgf-drawer-layer', hidden: true });
        const backdrop = el('div', { className: 'rincgf-backdrop' });
        backdrop.addEventListener('click', closeDrawer);
        ui.drawer = el('div', { className: 'rincgf-drawer' });
        ui.drawer.setAttribute('role', 'dialog');
        ui.drawer.setAttribute('aria-modal', 'true');
        ui.drawer.setAttribute('aria-label', 'Gallery details');
        ui.layer.append(backdrop, ui.drawer);
        document.body.appendChild(ui.layer);
        document.addEventListener('keydown', onKeydown);
    }

    // -------------------------------------------------------------------------
    // Filtering & sorting (all in memory)
    // -------------------------------------------------------------------------

    function categoryNames(row) {
        return (row.categories || []).map(c => c.name);
    }

    function visibleRows() {
        const words = searchTerm.trim().toLowerCase().split(/\s+/).filter(Boolean);

        const rows = allRows.filter(r => {
            if (notedOnly && !r.note) return false;
            const names = categoryNames(r);
            if (!tags.every(t => names.includes(t))) return false;
            const haystack = [r.title, r.note || ''].concat(names).join(' ').toLowerCase();
            return words.every(w => haystack.includes(w));
        });

        return rows.sort((a, b) => {
            const av = (a[sortCol] || '').toLowerCase();
            const bv = (b[sortCol] || '').toLowerCase();
            const order = av < bv ? -1 : av > bv ? 1 : a.title.localeCompare(b.title);
            return sortDir === 'asc' ? order : -order;
        });
    }

    function setSort(col) {
        if (sortCol === col) {
            sortDir = sortDir === 'asc' ? 'desc' : 'asc';
        } else {
            sortCol = col;
            sortDir = col === 'title' ? 'asc' : 'desc';
        }
        update();
    }

    function toggleTag(name) {
        tags = tags.includes(name) ? [] : [name];
        update();
    }

    // -------------------------------------------------------------------------
    // Grid
    // -------------------------------------------------------------------------

    function update() {
        const focusedChip = ui.chips.contains(document.activeElement)
            ? [...ui.chips.children].indexOf(document.activeElement)
            : -1;
        const clearHadFocus = document.activeElement === ui.clear;
        ui.pills.forEach(([col, pill]) => pill.setAttribute('aria-pressed', String(sortCol === col)));
        ui.direction.textContent = sortCol === 'title'
            ? (sortDir === 'asc' ? 'A to Z' : 'Z to A')
            : (sortDir === 'desc' ? 'Newest first' : 'Oldest first');
        ui.noted.setAttribute('aria-pressed', String(notedOnly));

        ui.chips.textContent = '';
        tags.forEach(name => {
            const chip = button('rincgf-chip', name + ' ×', () => toggleTag(name));
            chip.setAttribute('aria-label', 'Remove filter ' + name);
            ui.chips.appendChild(chip);
        });
        ui.clear.hidden = !(searchTerm.trim() || notedOnly || tags.length);

        if (focusedChip !== -1) {
            const chips = [...ui.chips.children];
            (chips[Math.min(focusedChip, chips.length - 1)] || ui.search).focus();
        } else if (clearHadFocus && ui.clear.hidden) {
            ui.search.focus();
        }

        const rows = visibleRows();
        ui.summary.textContent = rows.length + ' of ' + allRows.length + ' galleries';
        ui.empty.hidden = rows.length > 0;
        ui.empty.textContent = allRows.length
            ? 'No favorites match. Try fewer filters.'
            : 'You have no favorite galleries yet. Visit a gallery page to add one.';

        ui.grid.textContent = '';
        rows.forEach(row => ui.grid.appendChild(buildTile(row)));
    }

    function buildTile(row) {
        const tile = button('rincgf-tile', '', () => openDrawer(row.gallery_id));
        tile.dataset.galleryId = row.gallery_id;
        tile.setAttribute('aria-label', row.title);
        if (!row.available) tile.classList.add('rincgf-tile-unavailable');

        tile.appendChild(cover(row));
        tile.appendChild(el('span', { className: 'rincgf-tile-title', textContent: row.title }));
        tile.appendChild(el('span', { className: 'rincgf-tile-date', textContent: tileDate(row) }));
        if (row.note) {
            const preview = el('span', { className: 'rincgf-tile-note', textContent: 'Note: ' + row.note });
            preview.setAttribute('aria-hidden', 'true');
            tile.appendChild(preview);
        }
        return tile;
    }

    function cover(row) {
        if (row.cover_image_url) {
            const img = el('img', { className: 'rincgf-cover', alt: '', loading: 'lazy' });
            img.src = row.cover_image_url;
            return img;
        }
        const fallback = el('span', { className: 'rincgf-cover rincgf-cover-empty', textContent: row.title.charAt(0) });
        fallback.setAttribute('aria-hidden', 'true');
        return fallback;
    }

    function tileDate(row) {
        if (sortCol === 'favorite_added_at') return 'Favorited ' + formatTimestamp(row.favorite_added_at);
        if (sortCol === 'note_updated_at') {
            return row.note_updated_at ? 'Note ' + formatTimestamp(row.note_updated_at) : 'No note yet';
        }
        return 'Published ' + formatLocalDate(row.gallery_published_at);
    }

    // -------------------------------------------------------------------------
    // Drawer
    // -------------------------------------------------------------------------

    function selectedRow() {
        return allRows.find(r => r.gallery_id === selectedId);
    }

    function openDrawer(galleryId) {
        selectedId = galleryId;
        draft = null;
        drawerMsg = '';
        ui.layer.hidden = false;
        renderDrawer('.rincgf-close');
    }

    function closeDrawer() {
        if (selectedId === null) return;
        const row = selectedRow();
        if (draft !== null && draft !== (row ? row.note || '' : '') && !confirm('Discard your unsaved note changes?')) return;
        const id = selectedId;
        selectedId = null;
        ui.layer.hidden = true;
        ui.drawer.textContent = '';
        const tile = ui.grid.querySelector('[data-gallery-id="' + id + '"]');
        (tile || ui.search).focus();
    }

    function onKeydown(e) {
        if (selectedId === null) return;
        if (e.key === 'Escape') {
            closeDrawer();
            return;
        }
        if (e.key !== 'Tab') return;
        const items = ui.drawer.querySelectorAll('a[href], button:not([disabled]), textarea');
        const first = items[0];
        const last  = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
        }
    }

    function renderDrawer(focusSelector) {
        const row = selectedRow();
        if (!row) return;
        ui.drawer.textContent = '';

        ui.drawer.appendChild(button('rincgf-pill rincgf-close', 'Close', closeDrawer));
        ui.drawer.appendChild(cover(row));

        const heading = el('h2', { className: 'rincgf-drawer-title' });
        if (row.available && row.url) {
            heading.appendChild(el('a', { href: row.url, textContent: row.title }));
        } else {
            heading.textContent = row.title;
        }
        ui.drawer.appendChild(heading);
        if (row.url) {
            ui.drawer.appendChild(el('a', { className: 'rincgf-open-gallery', href: row.url, textContent: 'Open gallery' }));
        }

        const dates = el('div', { className: 'rincgf-dates' });
        [
            ['Published', formatLocalDate(row.gallery_published_at)],
            ['Favorited', formatTimestamp(row.favorite_added_at)],
            ['Note updated', formatTimestamp(row.note_updated_at)],
        ].forEach(([label, value]) => {
            const span = el('span', { textContent: label + ' ' });
            span.appendChild(el('b', { textContent: value }));
            dates.appendChild(span);
        });
        ui.drawer.appendChild(dates);

        ui.drawer.appendChild(noteSection(row));

        const cats = el('div', { className: 'rincgf-cats' });
        categoryNames(row).forEach(name => {
            const chip = button('rincgf-pill rincgf-cat', name, () => {
                toggleTag(name);
                renderDrawer();
                const same = [...ui.drawer.querySelectorAll('.rincgf-cat')].find(c => c.textContent === name);
                if (same) same.focus();
            });
            chip.setAttribute('aria-pressed', String(tags.includes(name)));
            cats.appendChild(chip);
        });
        ui.drawer.appendChild(cats);

        const target = focusSelector && ui.drawer.querySelector(focusSelector);
        if (target) target.focus();
    }

    function noteSection(row) {
        const section = el('div', { className: 'rincgf-note' });
        section.appendChild(el('div', { className: 'rincgf-note-heading', textContent: 'Your note (only you see this)' }));
        const actions = el('div', { className: 'rincgf-note-actions' });

        if (draft !== null) {
            const textarea = el('textarea', { className: 'rincgf-inline-note', maxLength: 2000, rows: 4, value: draft, readOnly: busy });
            textarea.setAttribute('aria-label', 'Note');
            textarea.addEventListener('input', () => { draft = textarea.value; });
            section.appendChild(textarea);
            actions.appendChild(button('rincgf-pill rincgf-primary', 'Save', () => handleSaveNote(row.gallery_id)));
            actions.appendChild(button('rincgf-pill', 'Cancel', () => {
                draft = null;
                drawerMsg = '';
                renderDrawer('.rincgf-edit');
            }));
        } else {
            section.appendChild(el('p', { className: 'rincgf-note-text', textContent: row.note || 'No note yet.' }));
            actions.appendChild(button('rincgf-pill rincgf-edit', 'Edit note', () => {
                draft = row.note || '';
                renderDrawer('textarea');
            }));
            actions.appendChild(button('rincgf-link-btn rincgf-remove', 'Remove favorite', () => handleRemove(row)));
        }
        actions.querySelectorAll('button').forEach(b => { b.disabled = busy; });
        section.appendChild(actions);

        if (drawerMsg) {
            const p = el('p', { className: 'rincgf-error', textContent: drawerMsg });
            p.setAttribute('role', 'alert');
            section.appendChild(p);
        }
        return section;
    }

    // -------------------------------------------------------------------------
    // Action handlers
    // -------------------------------------------------------------------------

    async function handleSaveNote(galleryId) {
        const note = draft;
        busy = true;
        drawerMsg = '';
        renderDrawer();
        try {
            const data = await apiFetch('PATCH', '/note', { gallery_id: galleryId, note });
            const saved = data.note !== undefined ? data.note : note;
            allRows = allRows.map(r =>
                r.gallery_id === galleryId
                    ? Object.assign({}, r, { note: saved, note_updated_at: data.note_updated_at || r.note_updated_at })
                    : r
            );
            if (selectedId === galleryId && draft === note) draft = null;
        } catch (err) {
            reportError(galleryId, 'Could not save note. Please try again.');
        }
        busy = false;
        update();
        if (selectedId !== null) renderDrawer(draft === null ? '.rincgf-edit' : 'textarea');
    }

    async function handleRemove(row) {
        if (!confirm('Remove "' + row.title + '" from your favorites?')) return;
        busy = true;
        drawerMsg = '';
        renderDrawer();
        try {
            await apiFetch('DELETE', '/favorite', null, { gallery_id: row.gallery_id });
            busy = false;
            allRows = allRows.filter(r => r.gallery_id !== row.gallery_id);
            update();
            if (selectedId === row.gallery_id) closeDrawer();
            else if (selectedId !== null) renderDrawer('.rincgf-close');
        } catch (err) {
            busy = false;
            reportError(row.gallery_id, 'Could not remove favorite. Please try again.');
            if (selectedId !== null) renderDrawer('.rincgf-remove');
        }
    }

    // Shown in the drawer if it is still on that gallery, otherwise as an alert.
    function reportError(galleryId, message) {
        if (selectedId === galleryId) {
            drawerMsg = message;
        } else {
            alert(message);
        }
    }

    // -------------------------------------------------------------------------
    // Helpers
    // -------------------------------------------------------------------------

    // Favorite and note times are stored as UTC.
    function formatTimestamp(value) {
        if (!value) return '—';
        return format(new Date(value.replace(' ', 'T') + 'Z'), value);
    }

    // Publication time is post_date, already site-local: show its calendar date as is.
    function formatLocalDate(value) {
        if (!value) return '—';
        const [y, m, d] = value.slice(0, 10).split('-').map(Number);
        return format(new Date(y, m - 1, d), value);
    }

    function format(date, fallback) {
        if (isNaN(date.getTime())) return fallback;
        return date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
    }

    async function apiFetch(method, endpoint, body, queryParams) {
        let url = cfg.restBase.replace(/\/$/, '') + endpoint;

        if (queryParams) {
            const qs = Object.keys(queryParams)
                .map(k => encodeURIComponent(k) + '=' + encodeURIComponent(queryParams[k]))
                .join('&');
            url += '?' + qs;
        }

        const opts = {
            method,
            headers: { 'X-WP-Nonce': cfg.nonce },
        };

        if (body && method !== 'GET' && method !== 'DELETE') {
            opts.headers['Content-Type'] = 'application/json';
            opts.body = JSON.stringify(body);
        }

        const res = await fetch(url, opts);
        if (!res.ok) {
            let msg = 'HTTP ' + res.status;
            try {
                const data = await res.json();
                if (data.message) msg = data.message;
            } catch (_) {}
            throw new Error(msg);
        }
        return res.json();
    }

    function button(className, text, onClick) {
        const node = el('button', { type: 'button', className, textContent: text });
        node.addEventListener('click', onClick);
        return node;
    }

    function el(tag, props) {
        const node = document.createElement(tag);
        Object.keys(props || {}).forEach(k => { node[k] = props[k]; });
        return node;
    }
})();
