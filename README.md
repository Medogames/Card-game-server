# سيرفر اللعب الأونلاين (Relay)

سيرفر صغير بيوصّل لاعبين على الإنترنت. مش بيشغّل اللعبة، بس بيمرّر الرسائل بين المضيف والضيف.

## التشغيل على Render (مجاني)
1. ارفع فولدر `server` ده على ريبو GitHub (أو الريبو كله).
2. في Render: New ← Web Service ← اختار الريبو. Root Directory = `server`.
3. Build Command: `npm install` ، Start Command: `node server.js`.
4. بعد ما يخلص هيدّيك عنوان زي `https://اسمك.onrender.com`. اكتبه في اللعبة (اللعب أونلاين) كـ `اسمك.onrender.com`.

ملاحظة: النسخة المجانية بتنام لو مفيش استخدام، فأول دخول ممكن ياخد دقيقة.

## تشغيل محلي
`npm install && node server.js` (البورت 8080 أو متغير PORT).
