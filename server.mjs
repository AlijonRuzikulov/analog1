import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID, createHash, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { sites, columns, validateRecord, filterRecords } from './public/schema.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const host = process.env.ANALOG_HOST || '127.0.0.1';
const local = ['127.0.0.1', '::1', 'localhost'].includes(host);
const password = process.env.ANALOG_PASSWORD;
const username = process.env.ANALOG_USERNAME || 'analog';
if (!local && !password) throw new Error('ANALOG_PASSWORD ni sozlang.');
const expectedAuth = password ? 'Basic ' + Buffer.from(username + ':' + password).toString('base64') : '';
const dataPath = resolve(process.env.ANALOG_DATA || resolve(root, 'data'));
await mkdir(dataPath, { recursive: true });

const staticFiles = new Map([
    ['/site.css', ['site.css', 'text/css; charset=utf-8']],
    ['/site.mjs', ['site.mjs', 'text/javascript; charset=utf-8']],
    ['/workspace.mjs', ['workspace.mjs', 'text/javascript; charset=utf-8']],
    ['/estate.webp', ['estate.webp', 'image/webp']],
    ['/vehicle.webp', ['vehicle.webp', 'image/webp']],
    ['/schema.mjs', ['schema.mjs', 'text/javascript; charset=utf-8']]
]);

class RequestError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

function sameText(a, b) {
    const hash = (value) => createHash('sha256').update(value).digest();
    return timingSafeEqual(hash(a), hash(b));
}

function headers(type) {
    return {
        'Content-Type': type,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'self'; img-src 'self' blob:; style-src 'self'; script-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
        'Referrer-Policy': 'same-origin'
    };
}

function reply(res, status, body, type = 'application/json; charset=utf-8', extra = {}) {
    res.writeHead(status, { ...headers(type), ...extra });
    res.end(type.startsWith('application/json') ? JSON.stringify(body) : body);
}

async function bodyOf(req) {
    const chunks = [];
    let length = 0;
    for await (const chunk of req) {
        length += chunk.length;
        if (length > 8 * 1024 * 1024) throw new RequestError(413, 'So‘rov hajmi juda katta.');
        chunks.push(chunk);
    }
    try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
    catch { throw new RequestError(400, 'Ma’lumotni o‘qib bo‘lmadi.'); }
}

function imageOf(photo) {
    if (photo === undefined || photo === null) return null;
    if (typeof photo.data !== 'string' || photo.data.length > Math.ceil(5 * 1024 * 1024 / 3) * 4 ||
        !/^[a-zA-Z0-9+/]*={0,2}$/.test(photo.data)) throw new RequestError(400, '5 MB gacha rasm tanlang.');
    const data = Buffer.from(photo.data, 'base64');
    let type = '';
    if (data.length >= 8 && data.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) type = 'image/png';
    else if (data.length >= 12 && data.toString('ascii', 0, 4) === 'RIFF' && data.toString('ascii', 8, 12) === 'WEBP') type = 'image/webp';
    else if (data.length >= 3 && data.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))) type = 'image/jpeg';
    if (!type || data.length > 5 * 1024 * 1024) throw new RequestError(400, 'JPG, PNG yoki WebP formatida 5 MB gacha rasm tanlang.');
    return { type, data };
}

function csvCell(value) {
    let text = String(value ?? '');
    if (typeof value === 'string' && /^[\s\uFEFF]*[=+@-]/.test(text)) text = "'" + text;
    return /[",;\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
}

function exportCsv(catalog, rows) {
    const names = ['id', ...columns(catalog), 'photo_url', 'created_at', 'updated_at'];
    return '\uFEFF' + [names.join(';'), ...rows.map((row) => names.map((k) => csvCell(row[k])).join(';'))].join('\r\n') + '\r\n';
}

function summary(dbRow) {
    return {
        id: dbRow.id, ...JSON.parse(dbRow.data), photo_url: dbRow.photo_type ? '/api/analogs/' + dbRow.id + '/photo' : null,
        created_at: dbRow.created_at, updated_at: dbRow.updated_at
    };
}

function fingerprint(row) {
    if (row.url) return 'url:' + row.url;
    return JSON.stringify([row.kind, row.title.toLowerCase(), row.price, row.currency, row.listed_at, row.location, row.area, row.model, row.year_made]);
}

function validate(catalog, value) {
    try { return validateRecord(catalog, value); }
    catch (err) { throw new RequestError(422, err.message); }
}

function openSite(catalog, port) {
    const db = new DatabaseSync(resolve(dataPath, catalog + '.sqlite'));
    db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
    db.exec(
        'CREATE TABLE IF NOT EXISTS analogs (id TEXT PRIMARY KEY, fingerprint TEXT NOT NULL UNIQUE, data TEXT NOT NULL,' +
        ' photo_type TEXT, photo BLOB, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);'
    );
    const one = db.prepare('SELECT id, data, photo_type, created_at, updated_at FROM analogs WHERE id = ?');
    db.exec('CREATE TABLE IF NOT EXISTS collections (id TEXT PRIMARY KEY, name TEXT NOT NULL, ids TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE(name, ids))');
    const addCollection = db.prepare('INSERT INTO collections (id,name,ids,created_at) VALUES (?,?,?,?) ON CONFLICT(name,ids) DO NOTHING');
    const collectionById = db.prepare('SELECT * FROM collections WHERE id = ?');
    const collectionList = db.prepare('SELECT * FROM collections ORDER BY created_at DESC, rowid DESC');
    const all = db.prepare('SELECT id, data, photo_type, created_at, updated_at FROM analogs ORDER BY created_at DESC, rowid DESC');
    const picture = db.prepare('SELECT photo_type, photo FROM analogs WHERE id = ?');
    const duplicate = db.prepare('SELECT id FROM analogs WHERE fingerprint = ?');
    const insert = db.prepare('INSERT INTO analogs VALUES (?, ?, ?, ?, ?, ?, ?)');
    const update = db.prepare(
        'UPDATE analogs SET fingerprint = ?, data = ?, photo_type = COALESCE(?, photo_type), photo = COALESCE(?, photo), updated_at = ? WHERE id = ?'
    );

    function records(query) {
        let rows = all.all().map(summary);
        if (query.has('collection')) {
            const group = collectionById.get(query.get('collection'));
            if (!group) throw new RequestError(404, 'To‘plam topilmadi.');
            const ids = new Set(JSON.parse(group.ids));
            rows = rows.filter((row) => ids.has(row.id));
        }
        return filterRecords(catalog, rows, query);
    }

    async function handle(req, res) {
        const baseUrl = 'http://localhost';
        const url = new URL(req.url, baseUrl);
        const method = req.method;
        if (!expectedAuth && !['127.0.0.1:' + port, 'localhost:' + port, '[::1]:' + port].includes(req.headers.host)) {
            return reply(res, 403, { error: 'Mahalliy manzil orqali kiring.' });
        }
        if (expectedAuth && !sameText(req.headers.authorization || '', expectedAuth)) {
            return reply(res, 401, { error: 'Katalogga kirish talab qilinadi.' }, 'application/json; charset=utf-8',
                { 'WWW-Authenticate': 'Basic realm="Analoglar", charset="UTF-8"' });
        }
        if (method === 'GET' || method === 'HEAD') {
            const htmlPath = catalog === 'estate' ? '/kochmas-mulk.html' : '/avto-texnika.html';
            const asset = url.pathname === '/' || url.pathname === htmlPath ? [htmlPath.slice(1), 'text/html; charset=utf-8'] : staticFiles.get(url.pathname);
            if (asset) {
                const content = await readFile(resolve(root, 'public', asset[0]));
                return reply(res, 200, method === 'HEAD' ? undefined : content, asset[1]);
            }
        }
        const item = /^\/api\/analogs\/([a-f0-9-]{36})(\/photo)?$/.exec(url.pathname);
        if (method === 'GET' && url.pathname === '/api/collections') {
            return reply(res, 200, collectionList.all().map((g) => ({ ...g, ids: JSON.parse(g.ids) })));
        }
        if (method === 'GET' && url.pathname === '/api/analogs') {
            return reply(res, 200, { catalog, analogs: records(url.searchParams) });
        }
        if (method === 'GET' && url.pathname === '/api/analogs.csv') {
            return reply(res, 200, exportCsv(catalog, records(url.searchParams)), 'text/csv; charset=utf-8', {
                'Content-Disposition': 'attachment; filename="' + catalog + '-analoglar.csv"'
            });
        }
        if (method === 'GET' && item) {
            const row = item[2] ? picture.get(item[1]) : one.get(item[1]);
            if (row && item[2] && row.photo_type) return reply(res, 200, row.photo, row.photo_type);
            if (row && !item[2]) return reply(res, 200, summary(row));
        }
        if (method === 'POST' || method === 'PATCH') {
            const origin = req.headers.origin;
            if (req.headers['sec-fetch-site'] === 'cross-site' || (origin && new URL(origin, baseUrl).host !== req.headers.host)) {
                throw new RequestError(403, 'Bu manbadan o‘zgartirishga ruxsat yo‘q.');
            }
            if (!/^application\/json(?:$|;)/i.test(req.headers['content-type'] || '')) throw new RequestError(415, 'JSON ma’lumot yuboring.');
        }
        if (method === 'POST' && url.pathname === '/api/collections') {
            const input = await bodyOf(req);
            const name = typeof input?.name === 'string' ? input.name.trim() : '';
            if (!name || name.length > 120 || !Array.isArray(input.ids) || !input.ids.length || input.ids.length > 5000) {
                throw new RequestError(422, 'To‘plam nomini kiriting va 1–5000 ta analog tanlang.');
            }
            const ids = [...new Set(input.ids)].sort();
            if (ids.some((id) => typeof id !== 'string' || !one.get(id))) throw new RequestError(422, 'Analog katalogda topilmadi.');
            const encoded = JSON.stringify(ids);
            addCollection.run(randomUUID(), name, encoded, new Date().toISOString());
            const group = db.prepare('SELECT * FROM collections WHERE name = ? AND ids = ?').get(name, encoded);
            return reply(res, 201, { ...group, ids });
        }
        if (method === 'POST' && url.pathname === '/api/analogs') {
            const body = await bodyOf(req);
            const batch = Array.isArray(body?.analogs) ? body.analogs : [body?.record];
            if (batch.length < 1 || batch.length > 500) throw new RequestError(422, '1 dan 500 tagacha analog yuboring.');
            const rows = batch.map((value, i) => {
                try { return validate(catalog, value); }
                catch (err) {
                    if (Array.isArray(body.analogs)) throw new RequestError(422, (i + 2) + '-satr. ' + err.message);
                    throw err;
                }
            });
            const photo = imageOf(body.photo);
            if (photo && rows.length !== 1) throw new RequestError(422, 'Rasmni bitta analogga yuklang.');
            const now = new Date().toISOString();
            let saved = 0;
            db.exec('BEGIN IMMEDIATE');
            try {
                for (const row of rows) {
                    const key = fingerprint(row);
                    if (duplicate.get(key)) continue;
                    insert.run(randomUUID(), key, JSON.stringify(row), photo?.type ?? null, photo?.data ?? null, now, now);
                    saved++;
                }
                db.exec('COMMIT');
            } catch (err) {
                db.exec('ROLLBACK');
                throw err;
            }
            return reply(res, 201, { saved, skipped: rows.length - saved });
        }
        if (method === 'PATCH' && item && !item[2]) {
            if (!one.get(item[1])) throw new RequestError(404, 'Analog topilmadi.');
            const body = await bodyOf(req);
            const row = validate(catalog, body?.record);
            const photo = imageOf(body.photo);
            const key = fingerprint(row);
            const other = duplicate.get(key);
            if (other && other.id !== item[1]) throw new RequestError(409, 'Bu analog katalogda bor.');
            update.run(key, JSON.stringify(row), photo?.type ?? null, photo?.data ?? null, new Date().toISOString(), item[1]);
            return reply(res, 200, summary(one.get(item[1])));
        }
        return reply(res, 404, { error: 'Sahifa topilmadi.' });
    }

    return new Promise((ready, fail) => {
        const server = createServer((req, res) => {
            handle(req, res).catch((err) => {
                if (res.destroyed || res.headersSent) return;
                if (!err.status) console.error(err);
                reply(res, err.status || 500, { error: err.status ? err.message : 'Serverda xatolik yuz berdi.' });
            });
        });
        server.once('error', fail);
        server.listen(port, host, () => {
            console.log(sites[catalog].name + ' — http://' + (host === '::1' ? '[::1]' : host) + ':' + port);
            ready(server);
        });
    });
}

try {
    const targets = {
        estate: Number(process.env.ANALOG_ESTATE_PORT || 8801),
        vehicle: Number(process.env.ANALOG_VEHICLE_PORT || 8802)
    };
    const mode = process.argv[2];
    if (mode && !Object.hasOwn(targets, mode)) throw new Error('estate yoki vehicle saytini tanlang.');
    await Promise.all(Object.entries(targets).filter(([catalog]) => !mode || mode === catalog).map(([catalog, port]) => openSite(catalog, port)));
} catch (err) {
    console.error(err.message);
    process.exit(1);
}
