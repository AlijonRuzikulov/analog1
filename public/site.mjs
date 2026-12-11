import { sites, columns, readCsv, validateRecord, filterRecords } from './schema.mjs';
import { workspace, esc, icon } from './workspace.mjs';

const catalog = document.body.dataset.catalog;
const site = sites[catalog];
const estate = catalog === 'estate';
const fmt = new Intl.NumberFormat('fr-FR', {maximumFractionDigits: 2});
const byId = (id) => document.getElementById(id);
const money = (value, currency) => value == null ? '—' : fmt.format(value) + (currency === 'USD' ? ' USD' : ' so‘m');
const date = (value) => value ? value.slice(0, 10).split('-').reverse().join('.') : '—';
const selectionKey = 'qiyos-selection-' + catalog;
document.querySelector('#app').innerHTML = workspace(catalog);
const search = byId('query'), rowsEl = byId('records'), editor = byId('editor'), uploader = byId('upload');
let selected = new Set();
try {
    const saved = JSON.parse(localStorage.getItem(selectionKey) || '[]');
    if (Array.isArray(saved)) selected = new Set(saved);
} catch { /* Storage is optional. */ }
let rows = [], groups = [], shown = [], page = 1, activeKind = '', editing = null, detailId = null;
let view = 'catalog', differences = false, importRows = null, importToken = 0;
let recordsById = new Map(), comparisonPage = 1;
const pageSize = 25;
const comparisonPageSize = 5;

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
    el.classList.toggle('error', error);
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


function queryParams() {
    const q = new URLSearchParams();
    if (activeKind) q.set('kind', activeKind);
    for (const key of ['currency','min','max','sort']) if (byId(key).value) q.set(key, byId(key).value);
    if (search.value.trim()) q.set('q', search.value.trim());
    if (byId('photo').checked) q.set('photo', '1');
    return q;
}
function persistSelection() {
    try { localStorage.setItem(selectionKey, JSON.stringify([...selected])); } catch { /* Current tab still works. */ }
}
function itemById(id) { return recordsById.get(id); }
function picked() { return Array.from(selected, itemById).filter(Boolean); }
function openModal(id) {
    const modal = byId(id);
    const warning = modal.querySelector('[role=alert]');
    if (warning) warning.hidden = true;
    modal.showModal();
}
function emptyBox(title, message, link = true) {
    return '<div class="empty"><span class="empty-icon">'+icon('layers')+'</span><strong>'+esc(title)+'</strong><p>'+esc(message)+'</p>'+
        (link?'<a class="button" href="#catalog">Katalogga o‘tish '+icon('arrow')+'</a>':'')+'</div>';
}
function renderRow(row) {
    const id = esc(row.id), title = esc(row.title);
    return '<tr><td><input type="checkbox" data-id="'+id+'" aria-label="'+title+' analogini tanlash"'+(selected.has(row.id)?' checked':'')+'></td>'+
        '<td><button class="object" type="button" data-detail="'+id+'"><span class="thumb">'+(row.photo_url?'<img src="'+esc(row.photo_url)+'" alt="" loading="lazy">':icon(row.kind))+
        '</span><span><strong>'+title+'</strong><small>'+esc(description(row))+'</small></span></button></td><td><span class="chip">'+esc(site.kinds[row.kind])+'</span></td>'+
        '<td class="right price">'+esc(money(row.price,row.currency))+(estate?'<small>'+esc(money(row.price/row.area,row.currency))+' / m²</small>':'')+'</td>'+
        '<td>'+date(row.listed_at)+'</td><td><button class="icon-btn" type="button" data-edit="'+id+'" aria-label="'+title+' analogini tahrirlash">'+icon('pencil')+'</button></td></tr>';
}
function renderCatalog() {
    const filtered = filterRecords(catalog, rows, queryParams());
    const pages = Math.max(1,Math.ceil(filtered.length/pageSize));
    page = Math.min(page,pages);
    shown = filtered.slice((page-1)*pageSize,page*pageSize);
    rowsEl.innerHTML = shown.map(renderRow).join('');
    byId('records-total').textContent = filtered.length === rows.length ? rows.length : filtered.length+' / '+rows.length;
    byId('paging').hidden = pages <= 1;
    byId('prev').disabled = page === 1;
    byId('next').disabled = page === pages;
    byId('position').textContent = page+' / '+pages;
    const empty = byId('empty');
    empty.hidden = !!shown.length;
    empty.querySelector('strong').textContent = rows.length ? 'Mos analog topilmadi' : 'Birinchi analogni kiriting';
    empty.querySelector('p').textContent = rows.length ? 'Qidiruv yoki filtrlarni o‘zgartirib ko‘ring.' : 'Yangi taklif qo‘shing yoki Excel ro‘yxatingizni CSV shaklida yuklang.';
    byId('empty-action').innerHTML = rows.length ? '<button class="text-btn" data-action="reset">Filtrlarni tozalash</button>' :
        '<button class="text-btn" data-action="add">'+icon('plus')+'Analog qo‘shish</button>';
    for (const button of document.querySelectorAll('[data-kind]')) {
        const key = button.dataset.kind;
        button.setAttribute('aria-pressed',String(key===activeKind));
        button.querySelector('b').textContent = rows.filter((r)=>r.kind===key).length;
    }
    const advanced = ['currency','min','max','photo'].filter((key)=>queryParams().has(key)).length;
    byId('filter-count').textContent = advanced || '';
    updateSelection();
}
function updateSelection() {
    const n = selected.size;
    const count = shown.filter((r)=>selected.has(r.id)).length;
    const all = byId('select-page');
    all.disabled = !shown.length;
    all.checked = !!shown.length && count === shown.length;
    all.indeterminate = count > 0 && count < shown.length;
    document.querySelector('[data-count=compare]').textContent = n;
    document.querySelector('[data-count=collections]').textContent = groups.length;
    for (const button of document.querySelectorAll('[data-action="save"]')) button.disabled = !n;
    byId('export-scope').textContent = n ? n+' ta analog tanlangan' : 'Taqqoslash uchun analoglarni belgilang';
}
function exportSelection(group) {
    const useSelection = !!selected.size || view !== 'catalog';
    let params = queryParams(), info;
    if (group || useSelection) {
        const ids = group ? group.ids : [...selected];
        const saved = group || groups.find((g)=>g.ids.length===selected.size && g.ids.every((id)=>selected.has(id)));
        if (!saved && ids.length > 200) {
            action('save');
            byId('save-count').textContent = ids.length+' ta analog uchun qisqa API manzili olishga to‘plam nomini kiriting.';
            return;
        }
        params = saved ? new URLSearchParams({collection:saved.id}) : new URLSearchParams({ids:ids.join(',')});
        info = (saved?saved.name+' · ':'')+ids.length+' ta analog';
    } else info = filterRecords(catalog,rows,params).length+' ta analog · joriy katalog ko‘rinishi';
    const query = params.size ? '?'+params.toString() : '';
    byId('export-info').textContent = info;
    byId('json-export').href = '/api/analogs'+query;
    byId('csv-export').href = '/api/analogs.csv'+query;
    byId('api-url').value = byId('json-export').href;
    byId('copy-api').textContent = 'Manzilni nusxalash';
    openModal('export');
}
function priceSummary(items) {
    const series = new Map();
    for (const row of items) {
        const key = row.kind + ':' + row.currency;
        if (!series.has(key)) series.set(key, {kind:row.kind, currency:row.currency, values:[]});
        series.get(key).values.push(estate ? row.price / row.area : row.price);
    }
    return '<div class="summary-grid">'+Array.from(series.values(), ({kind,currency,values})=>{
        values.sort((a,b)=>a-b);
        const middle = Math.floor(values.length/2);
        const median = values.length%2 ? values[middle] : (values[middle-1]+values[middle])/2;
        const label = estate ? '1 m² narxi' : 'Taklif narxi';
        return '<article class="summary-card"><header><b>'+esc(site.kinds[kind])+'</b><span>'+values.length+' ta · '+currency+'</span></header>'+
            '<p>'+label+' medianasi</p><strong>'+esc(money(median,currency))+'</strong>'+
            (values.length>1?'<small>Oraliq · '+esc(fmt.format(values[0]))+' – '+esc(money(values.at(-1),currency))+'</small>':'')+'</article>';
    }).join('')+'</div>';
}
function renderComparison() {
    const panel = byId('comparison'), items = picked();
    if (!items.length) { panel.innerHTML = emptyBox('Taqqoslash uchun analog tanlang','Katalogda kerakli obyektlar yonidagi katakchalarni belgilang.'); return; }
    const pages = Math.ceil(items.length / comparisonPageSize);
    comparisonPage = Math.min(comparisonPage, pages);
    const start = (comparisonPage - 1) * comparisonPageSize;
    const displayed = items.slice(start, start + comparisonPageSize);
    const fields = [
        ['Toifa', (r)=>site.kinds[r.kind]], ['Taklif narxi',(r)=>money(r.price,r.currency)],
        ...(estate ? [['1 m² narxi',(r)=>money(r.price/r.area,r.currency)]] : []),
        ...Object.entries(site.fields).map(([k,f])=>[f.label,(r)=>r[k]]),
        ['Joylashuv',(r)=>r.location], ['E’lon sanasi',(r)=>date(r.listed_at)], ['Holati',(r)=>r.condition],
        ['Izoh',(r)=>r.note], ['Manba',(r)=>r.url]
    ];
    const records = fields.map(([label, fn])=>({label, values:items.map((r)=>fn(r) ?? '—')}));
    const visible = records.filter(({values})=>!differences || new Set(values).size>1);
    panel.innerHTML = '<header class="section-head"><div class="title-line"><h2>Qiyosiy jadval</h2><span>'+items.length+'</span></div>'+
        '<label class="tick"><input id="diff" type="checkbox"'+(differences?' checked':'')+'>Faqat farqlar</label></header>'+
        priceSummary(items)+'<div class="scroll"><table class="matrix"><thead><tr><th>Xususiyat</th>'+displayed.map((r)=>'<th><button class="table-title" data-detail="'+esc(r.id)+'">'+esc(r.title)+'</button>'+
        '<button class="remove" data-unpick="'+esc(r.id)+'" aria-label="'+esc(r.title)+'ni tanlovdan chiqarish">'+icon('x')+'</button></th>').join('')+'</tr></thead><tbody>'+
        visible.map(({label,values})=>'<tr><th scope="row">'+esc(label)+'</th>'+values.slice(start,start+comparisonPageSize).map((v)=>'<td>'+
        (label==='Manba' && v!=='—'?'<a href="'+esc(v)+'" rel="noopener noreferrer" target="_blank">E’lonni ochish ↗</a>':esc(v))+'</td>').join('')+'</tr>').join('')+
        '</tbody></table></div>'+(visible.length?'':'<p class="hint">Farq ko‘rinishi uchun qiymatlari turlicha bo‘lgan analoglarni tanlang.</p>')+
        '<footer class="panel-foot"><a class="text-btn" href="#catalog">'+icon('plus')+'Analog tanlash</a>'+
        (pages>1?'<div class="matrix-pager"><button class="button" data-step="-1" '+(comparisonPage===1?'disabled':'')+'>Oldingi</button><span>'+
            (start+1)+'–'+(start+displayed.length)+' / '+items.length+'</span><button class="button" data-step="1" '+(comparisonPage===pages?'disabled':'')+'>Keyingi</button></div>':'')+'</footer>';
}
function renderGroups() {
    byId('groups').innerHTML = groups.length ? '<div class="group-grid">'+groups.map((g)=>'<article class="group-card"><span class="tile-icon">'+icon('collection')+
        '</span><h2>'+esc(g.name)+'</h2><p>'+g.ids.length+' ta analog · '+date(g.created_at)+'</p><footer><button class="button" data-group="'+esc(g.id)+'">Taqqoslash</button>'+
        '<button class="icon-btn" data-export-group="'+esc(g.id)+'" aria-label="'+esc(g.name)+'ni eksport qilish">'+icon('download')+'</button></footer></article>').join('')+'</div>':
        '<div class="panel">'+emptyBox('Saqlangan to‘plamlar shu yerda ko‘rinadi','Analoglarni tanlab, «Taqqoslash» bo‘limida to‘plamga nom bering.')+'</div>';
}
function navigate() {
    const key = location.hash.slice(1);
    view = ['compare','collections'].includes(key) ? key : 'catalog';
    for (const node of document.querySelectorAll('[data-nav]')) {
        const active = node.dataset.nav===view;
        if (active) node.setAttribute('aria-current','page'); else node.removeAttribute('aria-current');
        byId(node.dataset.nav+'-view').hidden=!active;
        if (active) byId('view-title').textContent=node.querySelector('span').textContent;
    }
    document.body.classList.remove('menu-open');
    byId('menu').setAttribute('aria-expanded','false');
    if (view==='compare') renderComparison();
    if (view==='collections') renderGroups();
    updateSelection();
}
async function load() {
    const [data, saved] = await Promise.all([request('/api/analogs'),request('/api/collections')]);
    rows=data.analogs; groups=saved;
    recordsById=new Map(rows.map((row)=>[row.id,row]));
    selected=new Set([...selected].filter((id)=>recordsById.has(id)));
    persistSelection();
    renderCatalog(); navigate();
}
function openEditor(row = null) {
    editing=row;
    const form=editor.querySelector('form');
    form.reset();
    editor.querySelector('details').open=!!row;
    byId('editor-title').textContent=row?'Analogni tahrirlash':'Analog qo‘shish';
    if (row) for (const k of columns(catalog)) form.elements.namedItem(k).value=row[k]??'';
    else if(activeKind) form.elements.namedItem('kind').value=activeKind;
    openModal('editor');
}
function details(row) {
    if (!row) return;
    detailId=row.id;
    byId('detail-title').textContent=row.title;
    const props = {Toifa:site.kinds[row.kind],'Taklif narxi':money(row.price,row.currency),Joylashuv:row.location,'E’lon sanasi':date(row.listed_at),Holati:row.condition,
        ...Object.fromEntries(Object.entries(site.fields).map(([k,f])=>[f.label,row[k]])),Izoh:row.note};
    byId('detail-body').innerHTML = (row.photo_url?'<img class="detail-photo" src="'+esc(row.photo_url)+'" alt="'+esc(row.title)+'">':'')+
        '<dl>'+Object.entries(props).filter(([,v])=>v!=null && v!=='').map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl><div class="format-links">'+
        '<button class="button" type="button" data-action="edit-detail">'+icon('pencil')+'Tahrirlash</button>'+
        (row.url?'<a class="button" href="'+esc(row.url)+'" target="_blank" rel="noopener noreferrer">Manbani ochish '+icon('external')+'</a>':'')+'</div>';
    openModal('detail');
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


bindSubmit(editor, async (data)=>{
    const target=editing;
    const record=Object.fromEntries(columns(catalog).map((k)=>[k,data.get(k)]));
    const photo=await photoPayload(data.get('photo'));
    const res=await request(target?'/api/analogs/'+target.id:'/api/analogs',target?'PATCH':'POST',{record,photo});
    if(!target && !res.saved) throw new Error('Bu analog katalogda bor.');
    return target?'O‘zgarishlar saqlandi.':'Analog saqlandi.';
});
bindSubmit(byId('save-group'),async(data)=>{
    await request('/api/collections','POST',{name:data.get('name'),ids:[...selected]});
    location.hash='collections';
    return 'To‘plam saqlandi.';
});
async function previewCsv(file) {
    const token=++importToken;
    const submit=uploader.querySelector('[type=submit]'), preview=byId('import-preview');
    importRows=null; submit.disabled=true; preview.textContent='';
    if(!file) return;
    try {
        if(file.size>2*1024*1024) throw new Error('2 MB gacha CSV fayl tanlang.');
        const parsed=readCsv(await file.text());
        if(token!==importToken) return;
        const names=(parsed.shift()||[]).map((v)=>v.toLowerCase());
        const required=['title','kind','price','currency',...(estate?['area']:[])];
        if(!required.every((k)=>names.includes(k)) || new Set(names).size!==names.length) throw new Error('Sarlavhalar shablonga mos bo‘lishi kerak.');
        if(!parsed.length || parsed.length>500) throw new Error('Faylda 1 dan 500 tagacha yozuv bo‘lishi kerak.');
        const valid=[], errors=[];
        parsed.forEach((v,i)=>{
            try {
                if(v.length!==names.length) throw new Error('Ustunlar sonini tekshiring.');
                valid.push(validateRecord(catalog,Object.fromEntries(columns(catalog).map((k)=>[k,v[names.indexOf(k)]]))));
            } catch(err){errors.push((i+1)+'-yozuv. '+err.message);}
        });
        preview.innerHTML='<strong>'+parsed.length+' ta yozuv · '+valid.length+' ta tayyor</strong>'+
            (errors.length?'<p class="err">'+errors.slice(0,5).map(esc).join('<br>')+'</p>':'')+
            '<ul>'+valid.slice(0,4).map((r)=>'<li><span>'+esc(r.title)+'</span><b>'+esc(money(r.price,r.currency))+'</b></li>').join('')+'</ul>';
        if(!errors.length){importRows=valid;submit.disabled=false;}
    } catch(err){ if(token===importToken) preview.textContent=err.message; }
}
bindSubmit(uploader,async()=>{
    if(!importRows) throw new Error('To‘g‘ri CSV fayl tanlang.');
    const res=await request('/api/analogs','POST',{analogs:importRows});
    return res.saved+' ta analog yuklandi.'+(res.skipped?' '+res.skipped+' ta takroriy yozuv o‘tkazildi.':'');
});
function action(name) {
    switch(name){
        case 'add': openEditor(); break;
        case 'import':
            uploader.querySelector('form').reset(); previewCsv(null); openModal('upload'); break;
        case 'export': exportSelection(); break;
        case 'save':
            if(!selected.size){status('Avval katalogdan analog tanlang.',true);return;}
            byId('save-group').querySelector('form').reset();
            byId('save-count').textContent=selected.size+' ta analog saqlanadi.';openModal('save-group');break;
        case 'edit-detail': byId('detail').close();openEditor(itemById(detailId));break;
        case 'reset':
            activeKind='';search.value='';for(const k of ['currency','min','max','sort']) byId(k).value='';
            byId('photo').checked=false;page=1;renderCatalog();break;
    }
}
document.addEventListener('click',(event)=>{
    const b=event.target.closest('button,a');
    if(!b) return;
    if(b.closest('.rail')) {
        document.body.classList.remove('menu-open');
        byId('menu').setAttribute('aria-expanded','false');
    }
    if(b.dataset.step){comparisonPage+=Number(b.dataset.step);renderComparison();}
    if(b.hasAttribute('data-close')) b.closest('dialog').close();
    if(b.dataset.action) action(b.dataset.action);
    if(b.dataset.edit) openEditor(itemById(b.dataset.edit));
    if(b.dataset.detail) details(itemById(b.dataset.detail));
    if(b.dataset.kind){activeKind=activeKind===b.dataset.kind?'':b.dataset.kind;page=1;renderCatalog();}
    if(b.dataset.unpick){selected.delete(b.dataset.unpick);persistSelection();renderCatalog();renderComparison();}
    if(b.dataset.group){comparisonPage=1;selected=new Set(groups.find((g)=>g.id===b.dataset.group).ids);persistSelection();renderCatalog();location.hash='compare';}
    if(b.dataset.exportGroup) exportSelection(groups.find((g)=>g.id===b.dataset.exportGroup));
});
byId('comparison').addEventListener('change',(e)=>{if(e.target.id==='diff'){differences=e.target.checked;renderComparison();byId('diff').focus();}});
rowsEl.addEventListener('change',(event)=>{
    const id=event.target.dataset.id;
    if(!id) return;
    if(event.target.checked) selected.add(id); else selected.delete(id);
    persistSelection(); updateSelection();
});
byId('select-page').addEventListener('change',(event)=>{
    for(const r of shown){if(event.target.checked) selected.add(r.id);else selected.delete(r.id);}
    persistSelection();renderCatalog();
});
for(const k of ['query','sort','min','max','currency','photo']) byId(k).addEventListener('input',()=>{page=1;renderCatalog();});
byId('filters-toggle').addEventListener('click',()=>{
    const box=byId('filters');box.hidden=!box.hidden;byId('filters-toggle').setAttribute('aria-expanded',String(!box.hidden));
});
byId('menu').addEventListener('click',()=>byId('menu').setAttribute('aria-expanded',String(document.body.classList.toggle('menu-open'))));
byId('prev').addEventListener('click',()=>{page--;renderCatalog();});
byId('next').addEventListener('click',()=>{page++;renderCatalog();});
byId('add-open').addEventListener('click',()=>openEditor());
byId('upload-open').addEventListener('click',()=>action('import'));
for (const id of ['detail','export']) byId(id).querySelector('form').addEventListener('submit',(event)=>event.preventDefault());
uploader.querySelector('input[type=file]').addEventListener('change',(e)=>previewCsv(e.target.files[0]));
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


window.addEventListener('hashchange',()=>{navigate();window.scrollTo(0,0);});
navigate();
load().catch((err)=>{byId('records-total').textContent='Yuklanmadi'; status(err.message,true);});
