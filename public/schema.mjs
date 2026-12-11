export const sites = {
    estate: {
        name: 'Ko‘chmas mulk',
        summary: 'Turar joy, noturar joy va yer uchastkalari bo‘yicha qiyosiy baholash analoglari.',
        kinds: { residential: 'Turar joy', nonresidential: 'Noturar joy', land: 'Yer uchastkasi' },
        fields: {
            area: { label: 'Maydon (m²)', type: 'number', min: 0.01, max: 1e9, required: true },
            rooms: { label: 'Xonalar', type: 'number', min: 0, max: 1000, integer: true },
            floor: { label: 'Qavat', type: 'number', min: -20, max: 250, integer: true },
            wall_material: { label: 'Qurilish materiali', max: 100 }
        }
    },
    vehicle: {
        name: 'Avto va texnika',
        summary: 'Yengil avtomobil, yuk transporti va maxsus texnika bo‘yicha qiyosiy baholash analoglari.',
        kinds: { auto: 'Yengil avtomobil', commercial: 'Yuk transporti', equipment: 'Maxsus texnika' },
        fields: {
            model: { label: 'Marka va model', max: 120 },
            year_made: { label: 'Ishlab chiqarilgan yil', type: 'number', min: 1800, max: new Date().getFullYear() + 1, integer: true },
            mileage: { label: 'Yurgan masofa (km)', type: 'number', min: 0, max: 1e8, integer: true },
            operating_hours: { label: 'Ishlagan soat', type: 'number', min: 0, max: 1e7, integer: true }
        }
    }
};

export const commonFields = {
    title: { label: 'E’lon nomi', max: 160, required: true },
    price: { label: 'Taklif narxi', type: 'number', min: 0.01, max: 1e15, required: true },
    location: { label: 'Joylashuv', max: 200 },
    listed_at: { label: 'E’lon sanasi', type: 'date' },
    condition: { label: 'Holati', max: 120 },
    url: { label: 'Manba havolasi', type: 'url', max: 2000 },
    note: { label: 'Izoh', type: 'textarea', max: 1500 }
};

export function columns(site) {
    return ['title', 'kind', 'price', 'currency', ...Object.keys(sites[site].fields), 'location', 'condition', 'listed_at', 'url', 'note'];
}

export function filterRecords(site, records, query) {
    const ids = query.has('ids') ? new Set(query.get('ids').split(',')) : null;
    const kind = query.get('kind'), currency = query.get('currency');
    const search = (query.get('q') || '').trim().toLocaleLowerCase();
    const measure = site === 'estate' ? 'area' : 'year_made';
    const min = query.get('min'), max = query.get('max');
    const filtered = records.filter((row) =>
        (!ids || ids.has(row.id)) && (!kind || row.kind === kind) && (!currency || row.currency === currency) &&
        (!min || (row[measure] != null && row[measure] >= Number(min))) &&
        (!max || (row[measure] != null && row[measure] <= Number(max))) &&
        (query.get('photo') !== '1' || !!row.photo_url) &&
        (!search || [row.title, row.location, row.model, row.condition].join(' ').toLocaleLowerCase().includes(search))
    );
    switch (query.get('sort')) {
        case 'price': return filtered.sort((a, b) => a.currency.localeCompare(b.currency) || a.price - b.price);
        case 'date': return filtered.sort((a, b) => String(b.listed_at || '').localeCompare(a.listed_at || ''));
        case 'name': return filtered.sort((a, b) => a.title.localeCompare(b.title, 'uz'));
        default: return filtered;
    }
}

function fieldValue(raw, field) {
    const value = typeof raw === 'string' ? raw.trim() : raw;
    if (value === undefined || value === null || value === '') {
        if (field.required) throw new Error(field.label + ' maydonini to‘ldiring.');
        return null;
    }
    const fail = () => { throw new Error(field.label + ' maydonini tekshiring.'); };
    if (field.type === 'number') {
        const input = typeof value === 'string' ? value.replace(/[\s\u00a0\u202f]/g, '') : value;
        const decimal = typeof input === 'string' && input.includes(',') ? input.replaceAll('.', '').replace(',', '.') : input;
        if (!(typeof decimal === 'number' || (typeof decimal === 'string' && /^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(decimal)))) fail();
        const n = Number(decimal);
        if (!Number.isFinite(n) || n < field.min || n > field.max || (field.integer && !Number.isInteger(n))) fail();
        return n;
    }
    if (typeof value !== 'string' || (field.max && value.length > field.max)) fail();
    if (field.type === 'url') {
        let url;
        try { url = new URL(value); } catch { fail(); }
        if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) fail();
        return url.href;
    }
    if (field.type === 'date') {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0, 10) !== value) fail();
    }
    return value;
}

export function validateRecord(site, value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Analog ma’lumotlarini kiriting.');
    if (!Object.hasOwn(sites[site].kinds, value.kind)) throw new Error('Toifani tanlang.');
    if (!['UZS', 'USD'].includes(value.currency)) throw new Error('Valyuta UZS yoki USD bo‘lishi kerak.');
    const row = { kind: value.kind, currency: value.currency };
    for (const [name, field] of Object.entries({ ...commonFields, ...sites[site].fields })) {
        row[name] = fieldValue(value[name], field);
    }
    return row;
}

export function readCsv(text) {
    const content = text.replace(/^\uFEFF/, '');
    const header = content.split(/\r?\n/).find((line) => line.trim()) || '';
    const delimiter = header.includes(';') ? ';' : ',';
    const rows = [];
    let row = [], value = '', quoted = false;
    function nextField() { row.push(value.trim()); value = ''; }
    function nextRow() {
        nextField();
        if (row.some(Boolean)) rows.push(row);
        row = [];
    }
    for (let i = 0; i < content.length; i++) {
        const char = content[i];
        if (quoted) {
            if (char === '"' && content[i + 1] === '"') { value += '"'; i++; }
            else if (char === '"') quoted = false;
            else value += char;
        } else if (char === '"' && !value) quoted = true;
        else if (char === delimiter) nextField();
        else if (char === '\r' || char === '\n') {
            nextRow();
            if (char === '\r' && content[i + 1] === '\n') i++;
        } else value += char;
    }
    if (quoted) throw new Error('CSV faylda yopilmagan qo‘shtirnoq bor.');
    if (value || row.length) nextRow();
    return rows;
}
