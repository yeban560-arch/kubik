# Кубик — клиент-сервер для Vercel

public/ — то, что видит браузер: index.html (вход, вкладки), plain.html («Обычный»), map.html («Orient»), map.jpg
api/    — серверные функции: plain.js, map.js (задание, проверка, подсказки, монеты)
lib/    — модель кубика, данные карты, подпись токенов, начисление монет (всё только на сервере)
dev.js  — локальная проверка: `node dev.js` → http://localhost:3000

## Как выложить
1. Залей папку в GitHub-репозиторий и импортируй его в Vercel (или запусти `vercel` из этой папки).
2. Project Settings → Environment Variables → добавь TOKEN_SECRET = любая длинная случайная строка.
   Без неё в production функции вернут ошибку — так и задумано.
3. Deploy. Адрес Supabase и публичный ключ уже прописаны в lib/award.js
   (можно переопределить переменными SUPABASE_URL и SUPABASE_KEY). 
