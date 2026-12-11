import { sites, commonFields, columns, readCsv } from './schema.mjs';

const catalog = document.body.dataset.catalog;
const site = sites[catalog];
const currencyLabels = { UZS: 'UZS — so‘m', USD: 'USD — dollar' };
const fmt = new Intl.NumberFormat('uz-Latn-UZ', { maximumFractionDigits: 2 });
const escape = (text) => String(text ?? '').replace(/[&<>"']/g, (char) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const byId = (id) => document.getElementById(id);
const symbol = (small = false) => '<span aria-hidden="true" class="ac-symbol' + (small ? ' ac-symbol-small' : '') + '"></span>';
const options = (values) => Object.entries(values).map(([key, label]) => '<option value="' + escape(key) + '">' + escape(label) + '</option>').join('');

function inputFields(fields) {
    return Object.entries(fields).map(([name, field]) => {
        const input = '<input name="' + name + '" type="' + (field.type || 'text') + '"' +
            (field.type === 'number' ? ' min="' + field.min + '" max="' + field.max + '" step="' + (field.integer ? '1' : 'any') + '"' : '') +
            (field.max && field.type !== 'number' ? ' maxlength="' + field.max + '"' : '') + (field.required ? ' required' : '') + '>';
        return '<label' + (['title', 'url', 'note'].includes(name) ? ' class="ac-wide"' : '') + '>' + escape(field.label) +
            (field.required ? ' <span aria-hidden="true">*</span>' : '') +
            (field.type === 'textarea' ? '<textarea name="' + name + '" maxlength="' + field.max + '" rows="2"></textarea>' : input) + '</label>';
    }).join('');
}
function dialog(id, title, content, submit) {
    return '<dialog id="' + id + '" class="ac-dialog' + (id === 'upload' ? ' ac-upload' : '') + '" aria-labelledby="' + id + '-title">' +
        '<form><header><h2 id="' + id + '-title">' + title + '</h2><button class="ac-icon" type="button" data-close aria-label="Yopish">×</button></header>' +
        content + '<p class="ac-dialog-error" role="alert" hidden></p><footer><button class="ac-btn" type="button" data-close>Bekor qilish</button>' +
        '<button class="ac-btn ac-primary" type="submit">' + submit + '</button></footer></form></dialog>';
}

document.querySelector('#app').innerHTML =
    '<header class="ac-header"><div class="ac-frame ac-top"><a class="ac-brand" href="/"><span class="ac-brand-icon">' + symbol(true) +
    '</span><span>Analoglar<small>' + escape(site.name) + '</small></span></a>' +
    '<span class="ac-workspace">' + escape(site.name) + ' katalogi</span></div></header>' +
    '<main class="ac-frame ac-main"><section class="ac-hero"><div><p>Analoglar katalogi</p><h1>' + escape(site.name) +
    '</h1><p>' + escape(site.summary) + '</p></div><div class="ac-hero-mark" aria-hidden="true">' + symbol() + '</div></section>' +
    '<p class="ac-alert" role="status" id="status" hidden></p>' +
    '<section class="ac-library" aria-labelledby="catalog-heading"><div class="ac-library-header"><div><h2 id="catalog-heading">Analoglar</h2>' +
    '<p id="records-total">Yuklanmoqda…</p></div><div class="ac-actions"><button class="ac-btn" type="button" id="upload-open">' +
    '<span aria-hidden="true">↑</span> CSV yuklash</button><button class="ac-btn ac-primary" type="button" id="add-open">' +
    '<span aria-hidden="true">＋</span> Analog qo‘shish</button></div></div>' +
    '<div class="ac-filters"><label class="ac-search"><span aria-hidden="true" class="ac-search-icon"></span><input id="query" type="search" ' +
    'placeholder="Nomi, modeli yoki joylashuvi bo‘yicha izlash" aria-label="Analoglarni izlash"></label>' +
    '<select id="kind" aria-label="Toifa"><option value="">Barcha toifalar</option>' + options(site.kinds) + '</select>' +
    '<select id="currency" aria-label="Valyuta"><option value="">Barcha valyutalar</option><option>UZS</option><option>USD</option></select></div>' +
    '<div class="ac-table-scroll"><table><thead><tr><th scope="col" class="ac-select-cell"><input id="select-page" type="checkbox" aria-label="Sahifadagi analoglarni tanlash" disabled></th>' +
    '<th scope="col">Analog</th><th scope="col">Toifa</th><th scope="col" class="ac-price-head">Taklif narxi</th><th scope="col">E’lon sanasi</th>' +
    '<th scope="col" aria-label="Amallar"></th></tr></thead><tbody id="records"></tbody></table></div>' +
    '<div class="ac-empty" id="empty" hidden><span>' + symbol(true) + '</span><strong></strong><p></p></div>' +
    '<div class="ac-paging" id="paging" hidden><button type="button" class="ac-btn" id="prev">Oldingi</button><span id="position"></span>' +
    '<button type="button" class="ac-btn" id="next">Keyingi</button></div>' +
    '<div class="ac-picker-foot"><span id="export-scope">Katalogdagi barcha analoglar</span>' +
    '<div class="ac-actions"><a class="ac-btn" id="csv-export" href="/api/analogs.csv">CSV eksport</a>' +
    '<a class="ac-btn" id="json-export" href="/api/analogs" download="' + catalog + '-analoglar.json">JSON eksport</a></div></div></section>' +
    '<details class="ac-api"><summary>Dasturga ulash uchun API</summary><div><p>Joriy tanlovni olish uchun ushbu manzilga <code>GET</code> so‘rov yuboring.</p>' +
    '<label><span>API manzili</span><input id="api-url" type="url" readonly></label><button class="ac-btn" type="button" id="copy-api">Manzilni nusxalash</button></div></details>' +
    '</main>' +
    dialog('editor', 'Analog qo‘shish',
        '<div class="ac-fields"><label>Toifa <span aria-hidden="true">*</span><select name="kind" required><option value="">Tanlang</option>' +
        options(site.kinds) + '</select></label><label>Valyuta<select name="currency">' + options(currencyLabels) + '</select></label>' +
        inputFields({ ...commonFields, ...site.fields }) +
        '<label class="ac-wide">Rasm <small>JPG, PNG, WebP · 5 MB gacha</small><input type="file" name="photo" accept="image/jpeg,image/png,image/webp"></label></div>',
        'Saqlash') +
    dialog('upload', 'CSV fayl yuklash',
        '<p>Excelda shablonni to‘ldiring va CSV formatida saqlang. Sana uchun YYYY-MM-DD, valyuta uchun UZS yoki USD kiriting.</p>' +
        '<p>Toifa qiymatlari: ' + escape(Object.entries(site.kinds).map(([key, label]) => key + ' (' + label + ')').join(', ')) + '.</p>' +
        '<button class="ac-btn" type="button" id="download-template">CSV shablonni yuklab olish</button>' +
        '<label class="ac-upload-area">CSV faylni tanlang <small>500 tagacha yozuv · 2 MB gacha</small>' +
        '<input required name="csv" type="file" accept=".csv,text/csv"></label>', 'Yuklash');

const rowsEl = byId('records');
const search = byId('query');
const kind = byId('kind');
const currency = byId('currency');
const editor = byId('editor');
const uploader = byId('upload');
const selected = new Set();
const pageSize = 25;
let rows = [];
let page = 1;
let shown = [];
let editing = null;

async function request(path, method = 'GET', body) {
    const response = await fetch(path, {
        method,
        ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {})
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'So‘rov bajarilmadi.');
    return data;
}

function status(message, error = false) {
    const el = byId('status');
    el.classList.toggle('ac-error', error);
    el.textContent = message;
    el.hidden = !message;
}
function description(row) {
    const info = catalog === 'estate'
        ? [fmt.format(row.area) + ' m²', row.rooms ? row.rooms + ' xona' : '']
        : [row.model, row.year_made, row.mileage == null ? '' : fmt.format(row.mileage) + ' km',
            row.operating_hours == null ? '' : fmt.format(row.operating_hours) + ' soat'];
    return [row.location, ...info].filter(Boolean).join(' · ');
}

function renderRow(row) {
    const title = escape(row.title);
    const date = row.listed_at ? row.listed_at.split('-').reverse().join('.') : '—';
    return '<tr><td class="ac-select-cell"><input type="checkbox" data-id="' + escape(row.id) + '" aria-label="' + title +
        ' analogini tanlash"' + (selected.has(row.id) ? ' checked' : '') + '></td>' +
        '<td><div class="ac-object"><span class="ac-thumb">' + (row.photo_url ? '<img src="' + escape(row.photo_url) + '" loading="lazy" alt="">' : symbol(true)) +
        '</span><div><strong>' + title + '</strong><small>' + escape(description(row) || '—') + '</small></div></div></td>' +
        '<td><span class="ac-chip">' + escape(site.kinds[row.kind]) + '</span></td><td class="ac-money">' +
        fmt.format(row.price) + (row.currency === 'USD' ? ' USD' : ' so‘m') + '</td><td class="ac-date">' + date + '</td>' +
        '<td><div class="ac-row-actions">' + (row.url ? '<a class="ac-icon" href="' + escape(row.url) + '" target="_blank" rel="noopener noreferrer" aria-label="Manbani ochish">↗</a>' : '') +
        '<button class="ac-icon" type="button" data-edit="' + escape(row.id) + '" aria-label="' + title + ' analogini tahrirlash">✎</button></div></td></tr>';
}

function exportQuery() {
    const params = new URLSearchParams();
    if (selected.size) params.set('ids', [...selected].join(','));
    else {
        if (kind.value) params.set('kind', kind.value);
        if (currency.value) params.set('currency', currency.value);
        if (search.value.trim()) params.set('q', search.value.trim());
    }
    const query = params.toString();
    return query ? '?' + query : '';
}

function updateExport() {
    const checkedPage = shown.filter((row) => selected.has(row.id)).length;
    const allOnPage = byId('select-page');
    allOnPage.disabled = !shown.length;
    allOnPage.checked = !!shown.length && checkedPage === shown.length;
    allOnPage.indeterminate = checkedPage > 0 && checkedPage < shown.length;
    const query = exportQuery();
    byId('csv-export').href = '/api/analogs.csv' + query;
    byId('json-export').href = '/api/analogs' + query;
    byId('api-url').value = byId('json-export').href;
    byId('export-scope').textContent = selected.size ? selected.size + ' ta tanlangan analog' : query ? 'Filtrlangan analoglar' : 'Katalogdagi barcha analoglar';
}

function render() {
    const q = search.value.trim().toLocaleLowerCase();
    const filtered = rows.filter((row) => (!kind.value || row.kind === kind.value) && (!currency.value || row.currency === currency.value) &&
        (!q || [row.title, row.location, row.model, row.condition].join(' ').toLocaleLowerCase().includes(q)));
    const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
    page = Math.min(page, pages);
    shown = filtered.slice((page - 1) * pageSize, page * pageSize);
    rowsEl.innerHTML = shown.map(renderRow).join('');
    byId('records-total').textContent = (rows.length === filtered.length ? rows.length : filtered.length + ' / ' + rows.length) + ' ta yozuv';
    byId('paging').hidden = pages <= 1;
    byId('prev').disabled = page === 1;
    byId('next').disabled = page === pages;
    byId('position').textContent = page + ' / ' + pages;
    const empty = byId('empty');
    empty.hidden = !!shown.length;
    empty.querySelector('strong').textContent = rows.length ? 'Analog topilmadi' : 'Hali analoglar yo‘q';
    empty.querySelector('p').textContent = rows.length ? 'Qidiruv so‘zini yoki filtrlarni o‘zgartiring.' :
        'Birinchi analogni qo‘shing yoki tayyor ro‘yxatni CSV fayl orqali yuklang.';
    updateExport();
}

async function load() {
    rows = (await request('/api/analogs')).analogs;
    render();
}
function openEditor(row = null) {
    editing = row;
    const form = editor.querySelector('form');
    form.reset();
    byId('editor-title').textContent = row ? 'Analogni tahrirlash' : 'Analog qo‘shish';
    if (row) {
        for (const name of columns(catalog)) form.elements.namedItem(name).value = row[name] ?? '';
    }
    editor.querySelector('[role=alert]').hidden = true;
    editor.showModal();
}
function photoPayload(file) {
    if (!file?.size) return Promise.resolve(null);
    if (file.size > 5 * 1024 * 1024) throw new Error('Rasm 5 MB dan oshmasligi kerak.');
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.addEventListener('load', () => resolve({ data: String(reader.result).split(',')[1] }), { once: true });
        reader.addEventListener('error', () => reject(new Error('Rasmni o‘qib bo‘lmadi.')), { once: true });
        reader.readAsDataURL(file);
    });
}

function bindSubmit(modal, save) {
    modal.querySelector('form').addEventListener('submit', async (event) => {
        event.preventDefault();
        const button = event.submitter || modal.querySelector('[type=submit]');
        const warning = modal.querySelector('[role=alert]');
        if (button.disabled) return;
        button.disabled = true;
        warning.hidden = true;
        try {
            const message = await save(new FormData(event.currentTarget));
            modal.close();
            try { await load(); }
            catch { status(message + ' Jadvalni yangilash uchun sahifani qayta oching.', true); return; }
            status(message);
        } catch (error) {
            warning.textContent = error.message || 'Yuklashda xatolik yuz berdi.';
            warning.hidden = false;
            warning.scrollIntoView({ block: 'nearest' });
        } finally { button.disabled = false; }
    });
}

bindSubmit(editor, async (data) => {
    const record = Object.fromEntries(columns(catalog).map((name) => [name, data.get(name)]));
    const photo = await photoPayload(data.get('photo'));
    const result = await request(editing ? '/api/analogs/' + editing.id : '/api/analogs', editing ? 'PATCH' : 'POST', { record, photo });
    if (!editing && !result.saved) throw new Error('Bu analog katalogda bor.');
    return editing ? 'O‘zgarishlar saqlandi.' : 'Analog saqlandi.';
});
bindSubmit(uploader, async (data) => {
    const file = data.get('csv');
    if (!file?.size || file.size > 2 * 1024 * 1024) throw new Error('2 MB gacha CSV fayl tanlang.');
    const table = readCsv(await file.text());
    const names = (table.shift() || []).map((name) => name.toLowerCase());
    const required = ['title', 'kind', 'price', 'currency', ...(catalog === 'estate' ? ['area'] : [])];
    if (!required.every((name) => names.includes(name)) || new Set(names).size !== names.length) {
        throw new Error('CSV sarlavhalarini tekshiring. Katalogdagi shablondan foydalaning.');
    }
    if (!table.length || table.length > 500) throw new Error('CSV faylda 1 dan 500 tagacha yozuv bo‘lishi kerak.');
    const analogs = table.map((line) => Object.fromEntries(columns(catalog).map((name) => [name, line[names.indexOf(name)]])));
    const result = await request('/api/analogs', 'POST', { analogs });
    return result.saved + ' ta analog yuklandi.' + (result.skipped ? ' ' + result.skipped + ' ta takroriy yozuv o‘tkazib yuborildi.' : '');
});

for (const input of [search, kind, currency]) input.addEventListener(input === search ? 'input' : 'change', () => { page = 1; render(); });
byId('prev').addEventListener('click', () => { page--; render(); });
byId('next').addEventListener('click', () => { page++; render(); });
byId('add-open').addEventListener('click', () => openEditor());
byId('upload-open').addEventListener('click', () => {
    uploader.querySelector('form').reset();
    uploader.querySelector('[role=alert]').hidden = true;
    uploader.showModal();
});
document.querySelectorAll('[data-close]').forEach((button) => button.addEventListener('click', () => button.closest('dialog').close()));
rowsEl.addEventListener('click', (event) => {
    const button = event.target.closest('[data-edit]');
    if (button) openEditor(rows.find((row) => row.id === button.dataset.edit));
});
rowsEl.addEventListener('change', (event) => {
    const check = event.target;
    if (!check.matches('[data-id]')) return;
    if (check.checked) selected.add(check.dataset.id); else selected.delete(check.dataset.id);
    updateExport();
});
byId('select-page').addEventListener('change', (event) => {
    for (const row of shown) {
        if (event.target.checked) selected.add(row.id); else selected.delete(row.id);
    }
    render();
});
byId('copy-api').addEventListener('click', async () => {
    const target = byId('api-url');
    try {
        await navigator.clipboard.writeText(target.value);
        byId('copy-api').textContent = 'Nusxalandi';
    } catch { target.select(); }
});
byId('download-template').addEventListener('click', () => {
    const url = URL.createObjectURL(new Blob(['\uFEFF', columns(catalog).join(';'), '\r\n'], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = catalog + '-shablon.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
});

load().catch((error) => {
    byId('records-total').textContent = 'Yuklanmadi';
    status(error.message, true);
});
