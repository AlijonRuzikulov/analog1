# Analoglar kataloglari

Ikkita mustaqil sayt. Har sayt o‘z ma’lumotlar bazasiga ega.

| Sayt | Mahalliy manzil | Analog turlari |
|---|---|---|
| Ko‘chmas mulk | [8801](http://127.0.0.1:8801/) | Turar joy, noturar joy, yer |
| Avto va texnika | [8802](http://127.0.0.1:8802/) | Yengil avtomobil, yuk transporti, maxsus texnika |

Node.js 22.13 yoki yangiroq versiyada ushbu papkadan `npm start` buyrug‘i ikkala saytni ishga tushiradi. Alohida ishga tushirish uchun `npm start -- estate` yoki `npm start -- vehicle` ishlatiladi. Ma’lumotlar va rasmlar saytlarning `data` papkasidagi alohida SQLite fayllarida saqlanadi.

## Analog yuklash

**Analog qo‘shish** formasida narx, valyuta, toifa va obyekt xususiyatlarini kiriting. **Xususiyatlar, manba va rasm** ostida e’lon havolasi va 5 MB gacha rasmni qo‘shish mumkin. Bir nechta analog uchun **CSV yuklash** oynasidan shu katalogga mos shablonni oling. Narxning valyutasi UZS yoki USD, sana YYYY-MM-DD shaklida yoziladi. Fayl tanlangach, dastlabki yozuvlar va xatolar ko‘rinadi. **Import qilish** tasdiqlanganda to‘g‘ri fayl bazaga yoziladi, takroriy yozuvlar o‘tkazib yuboriladi.

## Taqqoslash va to‘plamlar

1. Katalogdan toifani tanlang yoki qidiruvga nom, manzil yoki modelni yozing. **Filtrlar** orqali valyuta, rasm mavjudligi, maydon yoki ishlab chiqarilgan yilni belgilang.
2. Analoglar yonidagi katakchalarni belgilang va **Taqqoslash** bo‘limini oching. Xususiyatlar yonma-yon ko‘rinadi. **Faqat farqlar** bir xil qiymatli satrlarni yashiradi.
3. Har bir toifa va valyuta bo‘yicha tanlangan takliflarning narx oralig‘i va medianasi hisoblanadi. Ko‘chmas mulkda 1 m² narxi, transport va texnikada butun obyekt narxi olinadi.
4. **To‘plamni saqlash** orqali tanlovga nom bering. Keyin **To‘plamlar** ichidan qayta ochish yoki eksport qilish mumkin.

## Qiyosiy baholash dasturiga olish

**Eksport va API** oynasidan belgilangan analoglarni CSV yoki JSON ko‘rinishida oling yoki API manzilini nusxalang. Katalogda analoglar belgilanmaganida joriy qidiruv va filtrlar qo‘llanadi. Saqlangan to‘plamning API manzili o‘zgarmaydi. Undagi analog tahrirlanganda keyingi so‘rov yangilangan qiymatni qaytaradi.

- `GET /api/analogs` → `{"catalog":"estate","analogs":[...]}` yoki `{"catalog":"vehicle","analogs":[...]}`.
- `GET /api/analogs?ids=id1,id2` → shu identifikatorlardagi yozuvlar. `kind`, `currency`, `q`, `photo=1`, `min` va `max` filtrlari mavjud. Chegaralar ko‘chmas mulkda maydon, transportda ishlab chiqarilgan yilga qo‘llanadi. `sort=name|date|price` saralashni tanlaydi.
- `GET /api/collections` → saqlangan to‘plamlar. `GET /api/analogs?collection=ID` → bitta to‘plamning analoglari.
- `GET /api/analogs/{id}` → bitta analog. Agar rasm bo‘lsa, `photo_url` shu saytga nisbatan URL beradi.
- `GET /api/analogs.csv` → xuddi shu parametrlarni qabul qiluvchi UTF-8 CSV.

`price` maydoni e’lonning asl `currency` valyutasida keladi. Ko‘chmas mulk uchun `area` kvadrat metrda, avto va texnika uchun `mileage` kilometrda, `operating_hours` soatda beriladi. Bo‘sh maydonlar JSONda `null`.

## Jamoaviy ishga tushirish

Mahalliy manzillar standart sozlama. Portlarni `ANALOG_ESTATE_PORT` va `ANALOG_VEHICLE_PORT`, baza papkasini `ANALOG_DATA` orqali o‘zgartirish mumkin. Hostingda har sayt portini o‘z HTTPS manziliga yo‘naltiring. `ANALOG_USERNAME` va `ANALOG_PASSWORD` berilganda sayt va API HTTP Basic orqali kirishni so‘raydi. Tashqi interfeysga ulanish uchun `ANALOG_HOST` va `ANALOG_PASSWORD` talab qilinadi.
