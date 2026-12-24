# بشناس | معرفی و کشف کسب‌وکارهای محلی

بشناس یک سایت فارسی و راست‌به‌چپ برای معرفی و کشف کسب‌وکارهای محلی است که بدون سرور، دیتابیس بیرونی یا پنل اختصاصی کار می‌کند. سایت با Jekyll روی GitHub Pages ساخته می‌شود و داده، بررسی، انتشار و رأی‌ها همگی در GitHub نگهداری می‌شوند.

## روش کار

1. کاربر از صفحه «ثبت کسب‌وکار» فرم GitHub Issue را تکمیل می‌کند و اطلاعات، مختصات و تصویر مربعی را می‌فرستد.
2. GitHub Action اطلاعات Issue را به یک Pull Request تبدیل می‌کند. مدیر پروژه اطلاعات و تصویر را بررسی می‌کند.
3. فقط Pull Requestهای تأییدشده و Mergeشده وارد مجموعه `_businesses/` می‌شوند و روی سایت نمایش داده می‌شوند.
4. هر کسب‌وکار با Issue خودش شناخته می‌شود. رأی مثبت یا منفی از طریق Reactionهای `+1` و `-1` همان Issue ثبت می‌شود.
5. Action زمان‌بندی‌شده هر پنج‌شنبه ساعت ۱۲ ظهر به وقت تهران، Reactionهای دوره جاری را می‌شمارد و `_data/weekly_votes.json` را به‌روزرسانی می‌کند. بنابراین امتیازها بدون حذف سابقه GitHub، در هر دوره از صفر محاسبه می‌شوند.

## اجرای محلی

برای پیش‌نمایش کامل Jekyll به Ruby و Bundler نیاز است:

```bash
bundle install
bundle exec jekyll serve
```

اگر فقط فایل‌های استاتیک را می‌خواهید بررسی کنید، یک وب‌سرور ساده هم کافی است؛ با این تفاوت که Liquid و Collectionهای Jekyll پردازش نمی‌شوند.

## تنظیمات GitHub

در مخزن `shahabsystem/Beshenas` این موارد را فعال کنید:

- در Settings → Pages، منبع انتشار را روی **GitHub Actions** بگذارید.
- در Settings → Actions → General، اجازه اجرای Workflowها و مجوز نوشتن برای `GITHUB_TOKEN` را فعال کنید.
- در Settings → Actions → General، گزینه Workflow permissions را روی **Read and write permissions** قرار دهید.
- مدیران، Pull Requestهای ساخته‌شده از Issueها را بررسی و فقط موارد معتبر را Merge کنند.
- برای دامنه اختصاصی، پس از مشخص‌شدن نام دامنه، فایل `CNAME` را در ریشه اضافه کنید و DNS را به مقصد GitHub Pages تنظیم کنید.

## ساختار مهم

- `_businesses/`: صفحات کسب‌وکارهای تأییدشده.
- `_data/weekly_votes.json`: رتبه‌بندی تولیدشده برای دوره فعلی.
- `.github/ISSUE_TEMPLATE/business.yml`: فرم ثبت عمومی.
- `.github/workflows/process-business.yml`: تبدیل Issue به Pull Request.
- `.github/workflows/weekly-votes.yml`: محاسبه امتیازهای دوره‌ای.
- `.github/workflows/deploy.yml`: ساخت و انتشار Jekyll.

## محدودیت آگاهانه

GitHub برای جلوگیری از رأی جعلی و ثبت محتوای ناشناس، برای ساخت Issue و Reaction حساب کاربری می‌خواهد. بنابراین «بدون ثبت‌نام» در این نسخه به معنای بدون ثبت‌نام در بشناس و بدون حساب جداگانه است، اما ثبت Issue و رأی‌دادن نیازمند حساب GitHub است. این محدودیت نتیجه مستقیم انتخاب معماری کاملاً GitHub-native است.
