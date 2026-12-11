import {commonFields, sites} from './schema.mjs';

export const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) =>
    ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);
export const options = (values) => Object.entries(values).map(([v,n]) => '<option value="'+esc(v)+'">'+esc(n)+'</option>').join('');
const paths = {
    catalog:'M3 4h7v7H3z M14 4h7v7h-7z M3 15h7v6H3z M14 15h7v6h-7z',
    compare:'M3 4h7v16H3z M14 4h7v16h-7z M5 8h3 M16 8h3',
    collection:'M3 7h7l2 2h9v10H3z M4 4h6l2 2h7',
    upload:'M12 16V3 M7 8l5-5 5 5 M4 15v5h16v-5',
    download:'M12 3v13 M7 11l5 5 5-5 M4 16v4h16v-4',
    plus:'M12 5v14 M5 12h14', search:'M16 16l5 5 M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0',
    filter:'M3 7h6m4 0h8M3 17h10m4 0h4 M9 4v6m4 4v6',
    residential:'M2 10l10-8 10 8 M5 9v12h14V9 M10 21v-7h4v7',
    nonresidential:'M3 21h18 M5 21V5l13-3v19 M8 8h1m4-1h1m-6 5h1m4-1h1m-6 5h1m4-1h1',
    land:'M2 17l7-10 5 5 3-4 5 9-11 5z M3 17l8 3 10-3',
    auto:'M3 13l2-6h13l3 6v5H3z M3 12h18 M6 18v2m12-2v2 M6 15h2m8 0h2',
    commercial:'M2 6h13v11H2z M15 10h4l3 4v3h-7 M8 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0 M20 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
    equipment:'M2 18h13v3H2z M4 18v-7h6l3 7 M10 11l4-7 6 8 2-1-2 5-3-3-3-5-2 6',
    layers:'M2 8l10-5 10 5-10 5z M3 13l9 5 9-5 M3 17l9 5 9-5',
    pencil:'M4 20l5-1L21 7l-4-4L5 15z M14 6l4 4',
    arrow:'M4 12h16 M14 6l6 6-6 6', code:'M7 6l-6 6 6 6 M17 6l6 6-6 6 M14 3l-4 18',
    menu:'M3 6h18 M3 12h18 M3 18h18', x:'M5 5l14 14 M19 5L5 19',
    chevron:'M9 5l7 7-7 7', check:'M3 12l6 6L21 5', external:'M13 3h8v8 M21 3L10 14 M10 5H4v15h15v-6'
};
export const icon = (key) => '<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg>';
const btn = (id, name, glyph, primary = false) => '<button type="button" class="button '+(primary?'primary':'')+'" id="'+id+'">'+icon(glyph)+name+'</button>';
const action = (act, label) => '<button class="button" type="button" data-action="'+act+'">'+label+'</button>';
function fields(defs) {
    return Object.entries(defs).map(([name,f]) => {
        const attr = (f.required ? ' required' : '') + (f.type === 'number' ? ' min="'+f.min+'" max="'+f.max+'" step="'+(f.integer?'1':'any')+'"' : f.max ? ' maxlength="'+f.max+'"' : '');
        const control = f.type === 'textarea' ? '<textarea name="'+name+'" rows="2"'+attr+'></textarea>' : '<input type="'+(f.type||'text')+'" name="'+name+'"'+attr+'>';
        return '<label class="'+(['title','note','url'].includes(name)?'span2':'')+'">'+f.label+(f.required?' *':'')+control+'</label>';
    }).join('');
}
function dialog(id, title, inside, submit) {
    return '<dialog id="'+id+'" aria-labelledby="'+id+'-title"><form><header><h2 id="'+id+'-title">'+title+'</h2><button class="icon-btn" type="button" data-close aria-label="Yopish">'+icon('x')+'</button></header>'+
        '<div class="dialog-body">'+inside+'<p class="err" role="alert" hidden></p></div><footer><button type="button" class="button" data-close>Yopish</button>'+
        (submit?'<button class="button primary" type="submit">'+esc(submit)+'</button>':'')+'</footer></form></dialog>';
}
export function workspace(catalog) {
    const site = sites[catalog], estate = catalog === 'estate';
    const {title,price,...optional} = commonFields;
    const required = estate ? {area: site.fields.area} : {model: site.fields.model};
    const specs = Object.fromEntries(Object.entries(site.fields).filter(([k])=>!(k in required)));
    const nav = (id,text,glyph) => '<a href="#'+id+'" data-nav="'+id+'">'+icon(glyph)+'<span>'+text+'</span><b data-count="'+id+'"></b></a>';
    return '<div class="shell"><aside class="rail" aria-label="Asosiy menyu"><a class="brand" href="#catalog"><i></i>Qiyos</a>'+
        '<div class="site-name">'+icon(estate?'nonresidential':'auto')+'<strong>'+site.name+'</strong></div>'+
        '<nav>'+nav('catalog','Analoglar katalogi','catalog')+nav('compare','Taqqoslash','compare')+nav('collections','To‘plamlar','collection')+'</nav>'+
        '<div class="rail-actions"><button type="button" data-action="import">'+icon('upload')+'CSV import</button><button type="button" data-action="export">'+icon('download')+'Eksport va API</button></div></aside>'+
        '<div class="main-col"><header class="topbar"><button class="icon-btn mobile-toggle" type="button" id="menu" aria-label="Asosiy menyu" aria-expanded="false">'+icon('menu')+'</button>'+
        '<div class="crumb">'+icon('layers')+'<span>Ish maydoni</span>'+icon('chevron')+'<strong id="view-title"></strong></div>'+
        btn('add-open','Analog qo‘shish','plus',true)+'</header><main><p id="status" role="status" hidden></p>'+
        '<section id="catalog-view"><header class="cover"><div><h1>'+site.name+'<br>analoglari</h1><p>'+ (estate?'Hudud, maydon va taklif narxi bo‘yicha solishtiring.':'Model, ishlab chiqarilgan yil va narx bo‘yicha solishtiring.')+'</p></div></header>'+
        '<div class="categories" aria-label="Toifa bo‘yicha filtrlash">'+Object.entries(site.kinds).map(([k,n])=>'<button class="category" type="button" data-kind="'+k+'" aria-pressed="false"><span class="tile-icon">'+icon(k)+'</span><span>'+esc(n)+'<b data-total="'+k+'">—</b></span>'+icon('chevron')+'</button>').join('')+'</div>'+
        '<section class="panel"><div class="section-head"><div class="title-line"><h2>Analoglar reyestri</h2><span id="records-total"></span></div>'+btn('upload-open','CSV yuklash','upload')+'</div>'+
        '<div class="tools"><label class="search">'+icon('search')+'<input id="query" type="search" aria-label="Analoglarni izlash" placeholder="Nomi, manzili yoki modeli bo‘yicha izlash"></label>'+
        '<select id="sort" aria-label="Saralash"><option value="">Yangi qo‘shilgan</option><option value="date">E’lon sanasi</option><option value="price">Valyuta va narx ↑</option><option value="name">Nomi A–Z</option></select>'+
        '<button type="button" class="button" id="filters-toggle" aria-expanded="false" aria-controls="filters">'+icon('filter')+'Filtrlar <b id="filter-count"></b></button></div>'+
        '<div id="filters" class="filter-box" hidden><label>Valyuta<select id="currency"><option value="">Barchasi</option><option>UZS</option><option>USD</option></select></label>'+
        '<label>'+(estate?'Maydon, m² dan':'Yil, dan')+'<input type="number" step="any" id="min"></label><label>'+(estate?'Maydon, m² gacha':'Yil, gacha')+'<input type="number" step="any" id="max"></label>'+
        '<label class="tick"><input type="checkbox" id="photo">Rasmi bor</label>'+action('reset','Filtrlarni tozalash')+'</div>'+
        '<div class="scroll"><table><thead><tr><th><input type="checkbox" id="select-page" aria-label="Sahifadagi analoglarni tanlash" disabled></th>'+
        '<th>Obyekt</th><th>Toifa</th><th class="right">Taklif narxi</th><th>E’lon sanasi</th><th aria-label="Amallar"></th></tr></thead><tbody id="records"></tbody></table></div>'+
        '<div class="empty" id="empty" hidden><span class="empty-icon">'+icon('layers')+'</span><strong></strong><p></p><div id="empty-action"></div></div>'+
        '<div class="pager" id="paging" hidden>'+btn('prev','Oldingi','chevron')+'<span id="position"></span>'+btn('next','Keyingi','chevron')+'</div>'+
        '<footer class="panel-foot"><span id="export-scope"></span><div>'+action('export','Eksport')+'<a class="button" href="#compare">Taqqoslash '+icon('arrow')+'</a></div></footer></section></section>'+
        '<section id="compare-view" hidden><div class="view-head"><h1>Taqqoslash</h1><div>'+action('save','To‘plamni saqlash')+action('export','Eksport')+'</div></div><div class="panel" id="comparison"></div></section>'+
        '<section id="collections-view" hidden><div class="view-head"><h1>To‘plamlar</h1>'+action('save','Tanlovni saqlash')+'</div><div id="groups"></div></section></main></div></div>'+
        dialog('editor','Analog qo‘shish','<div class="fields">'+fields({title})+'<label>Toifa *<select name="kind" required><option value="">Tanlang</option>'+options(site.kinds)+'</select></label>'+
        '<label>Valyuta<select name="currency"><option>UZS</option><option>USD</option></select></label>'+fields({price,...required,location:optional.location})+'</div>'+
        '<details class="section-fold"><summary>Xususiyatlar, manba va rasm</summary><div class="fields">'+fields({...specs,listed_at:optional.listed_at,condition:optional.condition,url:optional.url,note:optional.note})+
        '<label class="span2">Rasm <small>JPG, PNG, WebP · 5 MB</small><input type="file" name="photo" accept="image/jpeg,image/png,image/webp"></label></div></details>','Saqlash')+
        dialog('upload','CSV faylni import qilish','<p>Shablonni to‘ldiring. Fayl tanlangach, kiritiladigan satrlarni tekshirishingiz mumkin.</p>'+btn('download-template','CSV shablon','download')+
        '<details class="section-fold"><summary>Faylni to‘ldirish qoidalari</summary><p>Valyuta UZS yoki USD, sana YYYY-MM-DD. Toifalar: '+Object.entries(site.kinds).map(([k,n])=>esc(k)+' ('+esc(n)+')').join(', ')+'.</p></details>'+
        '<label class="filebox">'+icon('upload')+'CSV faylni tanlang <small>500 tagacha yozuv · 2 MB gacha</small><input type="file" accept=".csv,text/csv" required name="csv"></label><div id="import-preview" aria-live="polite"></div>','Import qilish')+
        dialog('save-group','To‘plamni saqlash','<p id="save-count"></p><label>To‘plam nomi<input name="name" required maxlength="120" placeholder="Masalan, Chilonzor bo‘yicha takliflar"></label>','Saqlash')+
        dialog('export','Eksport va API','<p id="export-info"></p><div class="format-links"><a id="csv-export" class="button" href="/api/analogs.csv">'+icon('download')+'CSV yuklab olish</a>'+
        '<a id="json-export" class="button" download="'+catalog+'-analoglar.json" href="/api/analogs">'+icon('download')+'JSON yuklab olish</a></div>'+
        '<label class="api-label">Qiyosiy baholash dasturi uchun API manzili<input type="url" id="api-url" readonly></label>'+btn('copy-api','Manzilni nusxalash','code'),'')+
        dialog('detail','Analog tafsilotlari','<div id="detail-body"></div>','');
}
