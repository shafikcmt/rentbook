# RentBook VPS-এ লাইভ করা (ধাপে ধাপে)

একবার এই ধাপগুলো করলে এরপর থেকে `main`-এ `git push` করলেই CI পাস হওয়ার পর সাইট নিজে থেকে আপডেট হবে।

| কী              | ঠিকানা                                  |
| --------------- | --------------------------------------- |
| বুকিং ওয়েবসাইট   | `https://rentbook.shafiqul.dev`         |
| সুপার অ্যাডমিন    | `https://rentbook-admin.shafiqul.dev`   |
| মালিক / ড্রাইভার | `https://rentbook-partner.shafiqul.dev` |
| API             | `https://rentbook-api.shafiqul.dev`     |

> আপনার অন্য প্রজেক্টগুলোর (heavenlymatch, pcbd, mcq) মতোই: আলাদা Docker Compose প্রজেক্ট `rentbook` আর নিজস্ব Cloudflare Tunnel। কোনো পোর্ট খোলে না, তাই 80/443-এর nginx বা অন্য প্রজেক্টে কিছু হাত দিতে হবে না। আলাদা DNS রেকর্ড বা Let's Encrypt-ও লাগবে না, Cloudflare নিজেই HTTPS দেবে।
>
> `admin.rentbook.shafiqul.dev` এর বদলে `rentbook-admin.shafiqul.dev` রাখা হয়েছে, কারণ Cloudflare-এর ফ্রি SSL শুধু এক ধাপের সাবডোমেইন (`*.shafiqul.dev`) কভার করে।

## ধাপ ১: Cloudflare Tunnel বানান

`shafiqul.dev` যে Cloudflare অ্যাকাউন্টে আছে সেখানে:

1. **Networking → Tunnels → Create Tunnel** (পুরনো মেনুতে Zero Trust → Networks → Tunnels)।
2. টাইপ **Cloudflared**, নাম দিন `rentbook`।
3. ইনস্টল পেজে **Docker** বেছে নিন। কমান্ডে `--token` এর পরে যে লম্বা মান আছে সেটা কপি করে রাখুন (ধাপ ৩-এ লাগবে)। কমান্ডটা সার্ভারে চালাবেন না, আমাদের Docker Compose নিজেই cloudflared চালাবে।
4. **Public hostname / Routes** এ এই ৪টি যোগ করুন:

| Subdomain          | Domain         | Service (Type: HTTP) |
| ------------------ | -------------- | -------------------- |
| `rentbook`         | `shafiqul.dev` | `web:3000`           |
| `rentbook-admin`   | `shafiqul.dev` | `admin:3000`         |
| `rentbook-partner` | `shafiqul.dev` | `partner:3000`       |
| `rentbook-api`     | `shafiqul.dev` | `api:4000`           |

Cloudflare নিজেই DNS রেকর্ড বানিয়ে দেবে। প্রথম deploy না হওয়া পর্যন্ত টানেল "Inactive/Down" দেখাবে, সেটা স্বাভাবিক।

## ধাপ ২: deploy ইউজারকে Docker-এর অনুমতি

VPS-এ root হিসেবে (আগেই করা থাকলে কোনো ক্ষতি নেই):

```bash
id deploy || adduser --disabled-password --gecos "" deploy   # deploy ইউজার না থাকলে বানাবে
usermod -aG docker deploy
mkdir -p /home/deploy/rentbook/backups /home/deploy/actions-runner-rentbook
chown -R deploy:deploy /home/deploy/rentbook /home/deploy/actions-runner-rentbook
```

## ধাপ ৩: সার্ভারের গোপন সেটিংস (`.env`)

GitHub-এ কোনো secret লাগবে না। সব গোপন তথ্য সার্ভারেই একটা ফাইলে থাকবে:

```bash
su - deploy
cd /home/deploy/rentbook
curl -o .env https://raw.githubusercontent.com/shafikcmt/rentbook/main/deploy/env.production.example
chmod 600 .env
openssl rand -hex 32   # ৩ বার চালান, ৩টা আলাদা মান পাবেন
nano .env
```

`.env`-এ যা অবশ্যই ভরবেন:

| নাম                       | কী দেবেন                                    |
| ------------------------- | ------------------------------------------- |
| `POSTGRES_PASSWORD`       | `openssl` থেকে পাওয়া ১ম মান                 |
| `JWT_ACCESS_SECRET`       | ২য় মান                                      |
| `JWT_REFRESH_SECRET`      | ৩য় মান                                      |
| `SUPER_ADMIN_PHONE`       | আপনার মোবাইল নম্বর (এটা দিয়েই অ্যাডমিনে লগইন) |
| `CLOUDFLARE_TUNNEL_TOKEN` | ধাপ ১-এ কপি করা টানেল token                 |

বাকিগুলো (SMS, bKash, Nagad, SSLCommerz, ম্যাপ) এখন ফাঁকা রাখলেও চলবে: টেস্ট (mock) পেজ দেখাবে আর OTP স্ক্রিনে দেখাবে (`SMS_PROVIDER=console`)। আসল গ্রাহক আসার আগে SMS গেটওয়ে আর পেমেন্ট কী বসিয়ে দেবেন।

## ধাপ ৪: নতুন runner রেজিস্টার করুন

1. GitHub-এ যান: **shafikcmt/rentbook → Settings → Actions → Runners → New self-hosted runner → Linux**। পেজে যে **token** দেখাবে সেটা কপি করুন (১ ঘণ্টা কাজ করে)।
2. VPS-এ:

```bash
su - deploy
cd /home/deploy/actions-runner-rentbook
curl -o runner.tar.gz -L https://github.com/actions/runner/releases/download/v2.338.2/actions-runner-linux-x64-2.338.2.tar.gz
tar xzf runner.tar.gz && rm runner.tar.gz
./config.sh --url https://github.com/shafikcmt/rentbook --token <এখানে-token> \
  --name rentbook-vps --labels rentbook --work _work --unattended
exit
```

3. সার্ভিস হিসেবে চালু করুন (root হিসেবে, যাতে রিবুটের পর নিজে চালু হয়):

```bash
cd /home/deploy/actions-runner-rentbook
./svc.sh install deploy
./svc.sh start
./svc.sh status
```

GitHub-এর Runners পেজে `rentbook-vps` **Idle** (সবুজ) দেখালে ঠিক আছে।

> ⚠️ রিপোটি public। তাই **Settings → Actions → General → Fork pull request workflows** -এ "Require approval for all external contributors" বেছে নিন, যাতে বাইরের কেউ PR দিয়ে আপনার সার্ভারে কোড চালাতে না পারে।

## ধাপ ৫: প্রথম deploy

GitHub-এ **Actions → Deploy → Run workflow → Run** চাপুন। প্রথমবার ১০–২০ মিনিট লাগতে পারে (সব build হয়)। সবুজ হলে, VPS-এ একবার ডাটাবেস seed করুন:

```bash
docker exec rentbook-api-1 npx prisma db seed
```

এখন `https://rentbook-admin.shafiqul.dev`-এ `SUPER_ADMIN_PHONE` দিয়ে লগইন করুন।

## এরপর থেকে

- কোড বদলান → `main`-এ push করুন (বা PR merge করুন) → CI সবুজ হলে **Deploy** নিজে চলবে → কয়েক মিনিটে লাইভ।
- Deploy লাল হলে: Actions-এ লগ দেখুন, বা VPS-এ `docker logs rentbook-api-1 --tail 100`।
- `.env` বদলালে (নতুন কী, ডোমেইন ইত্যাদি): GitHub-এ **Actions → Deploy → Run workflow** চালান, নতুন সেটিংস নিয়ে সব আবার চালু হবে।
- ব্যাকআপ (প্রতিদিন রাত ৩টায়), `crontab -e` (deploy ইউজারে) এ যোগ করুন:

```bash
0 3 * * * docker exec rentbook-db-1 pg_dump -U rentbook rentbook | gzip > /home/deploy/rentbook/backups/db-$(date +\%F).sql.gz && find /home/deploy/rentbook/backups -mtime +14 -delete
```

## পরে নিজের ডোমেইন নিলে

`rentbook.com.bd` বা অন্য ডোমেইন কিনলে: ডোমেইনটা Cloudflare-এ যোগ করুন, টানেলের Public hostname-এ নতুন নামগুলো দিন, `.env`-এ `API_PUBLIC_URL`, `WEB_URL`, `PARTNER_URL`, `CORS_ORIGINS` বদলান, তারপর **Run workflow**।
