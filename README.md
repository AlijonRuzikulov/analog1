# Analoglar kataloglari

Ikkita mustaqil sayt. Har sayt o‘z ma’lumotlar bazasiga ega.

| Sayt | Mahalliy manzil | Analog turlari |
|---|---|---|
| Ko‘chmas mulk | [8801](http://127.0.0.1:8801/) | Turar joy, noturar joy, yer |
| Avto va texnika | [8802](http://127.0.0.1:8802/) | Yengil avtomobil, yuk transporti, maxsus texnika |

Node.js 22.13 yoki yangiroq versiyada ushbu papkadan `npm start` buyrug‘i ikkala saytni ishga tushiradi. Alohida ishga tushirish uchun `npm start -- estate` yoki `npm start -- vehicle` ishlatiladi. Ma’lumotlar va rasmlar saytlarning `data` papkasidagi alohida SQLite fayllarida saqlanadi.

## Analog yuklash

**Analog qo‘shish** formasida narx, valyuta, toifa va obyekt xususiyatlarini kiriting. E’lon havolasi va 5 MB gacha rasmni qo‘shish mumkin. Bir nechta analog uchun **CSV yuklash** oynasidan shu katalogga mos shablonni oling. Narxning valyutasi UZS yoki USD, sana YYYY-MM-DD shaklida yoziladi.

## Qiyosiy baholash dasturiga olish

Kerakli analoglarni belgilang va **CSV eksport** yoki **JSON eksport** tugmasini bosing. Analoglar belgilanmaganida joriy qidiruv va filtrlar bo‘yicha eksport qilinadi. **Dasturga ulash uchun API** bo‘limi shu tanlovning tayyor JSON manzilini beradi.

- `GET /api/analogs` → `{"catalog":"estate","analogs":[...]}` yoki `{"catalog":"vehicle","analogs":[...]}`.
- `GET /api/analogs?ids=id1,id2` → shu identifikatorlardagi yozuvlar. `kind`, `currency` va `q` filtrlari ham mavjud.
- `GET /api/analogs/{id}` → bitta analog. Agar rasm bo‘lsa, `photo_url` shu saytga nisbatan URL beradi.
- `GET /api/analogs.csv` → xuddi shu parametrlarni qabul qiluvchi UTF-8 CSV.

`price` maydoni e’lonning asl `currency` valyutasida keladi. Ko‘chmas mulk uchun `area` kvadrat metrda, avto va texnika uchun `mileage` kilometrda, `operating_hours` soatda beriladi. Bo‘sh maydonlar JSONda `null`.

## Jamoaviy ishga tushirish

Mahalliy manzillar standart sozlama. Portlarni `ANALOG_ESTATE_PORT` va `ANALOG_VEHICLE_PORT`, baza papkasini `ANALOG_DATA` orqali o‘zgartirish mumkin. Hostingda har sayt portini o‘z HTTPS manziliga yo‘naltiring. `ANALOG_USERNAME` va `ANALOG_PASSWORD` berilganda sayt va API HTTP Basic orqali kirishni so‘raydi. Tashqi interfeysga ulanish uchun `ANALOG_HOST` va `ANALOG_PASSWORD` talab qilinadi.
