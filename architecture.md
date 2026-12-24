# معماری و طراحی بشناس

## تصمیم معماری

بشناس یک سایت ایستا با Jekyll و GitHub Pages است. هیچ درخواست runtime به Backend، MySQL، Manus Storage یا OAuth Manus ندارد. GitHub هم مخزن کد و هم محل داده و گردش‌کار محتوایی است.

## مدل داده

- هر فایل `_businesses/*.md` یک کسب‌وکار تأییدشده است.
- front matter شامل `title`, `business_slug`, `category`, `phone`, `address`, `description`, `latitude`, `longitude`, `image` و `issue_number` است.
- `_data/weekly_votes.json` فایل تولیدشده رتبه‌بندی دوره جاری است؛ داده خام رأی‌ها همان Reactionهای Issueها هستند.
- تصویر از Attachment عمومی GitHub Issue استفاده می‌کند تا فایل باینری جدیدی در مخزن لازم نباشد.

## گردش‌کار محتوا

`business.yml` فرم Issue را تعریف می‌کند. `process-business.yml` بعد از ایجاد یا ویرایش Issue برچسب‌خورده، بدنه را می‌خواند، فایل Markdown را در شاخه `business/issue-N` می‌سازد و Pull Request باز می‌کند. مدیر با بررسی Pull Request، کیفیت اطلاعات و تصویر را کنترل می‌کند. Merge شدن Pull Request معادل تأیید و انتشار است.

## گردش‌کار رأی

هر صفحه لینک Issue متناظر را دارد و روش رأی‌دادن را توضیح می‌دهد. `scripts/sync-weekly-votes.mjs` Reactionهای `+1` و `-1` را با API GitHub می‌خواند، Reactionهای خارج از دوره را کنار می‌گذارد، کاربران تکراری را یکی می‌کند و خروجی مرتب‌شده را در `_data/weekly_votes.json` می‌نویسد. `weekly-votes.yml` پنج‌شنبه‌ها ساعت `08:30 UTC` اجرا می‌شود که برابر ۱۲:۰۰ ظهر تهران است.

## انتشار

`deploy.yml` با `actions/jekyll-build-pages` سایت را می‌سازد و با `actions/deploy-pages` منتشر می‌کند. برای دامنه اختصاصی، نام دامنه باید از کاربر دریافت شود؛ سپس `CNAME` و تنظیمات DNS اضافه می‌شود.

## طراحی بصری

جهت طراحی، نقشه‌نگار معاصر با کنتراست جوهری و سبز زعفرانی است: پس‌زمینه استخوانی `#f8f6f0`، سرمه‌ای `#14213d`، سبز `#d2f34b` و نارنجی `#ff805d`. رابط کاملاً RTL، واکنش‌گرا و موبایل‌محور است. صفحه اصلی روی برترین‌های دوره، شفافیت رأی منفی و فهرست قابل جست‌وجو تمرکز دارد.
