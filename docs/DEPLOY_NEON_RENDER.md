# Deploying AIMSS-Z Backend & Database on Neon + Render (Temporary Free Stack)

This setup runs the **PostgreSQL** database on **Neon** (free tier) and the **Node.js/Express API** on **Render** (free tier), connected to your **Vercel** frontend (`https://zahirascienceunion.org` / `https://aimss-z.vercel.app`). When your Oracle Cloud VPS is provisioned, you can migrate in minutes with `pg_dump`.

---

## 1. Create Free PostgreSQL Database on Neon
1. Sign in to [neon.tech](https://neon.tech) and click **New Project** (pick a nearby region such as **Singapore `ap-southeast-1`** or **Mumbai**).
2. In **Connection Details**, choose **Direct connection** (unchecked "Connection pooling" so Prisma `db push` works smoothly) and copy the `postgresql://...?sslmode=require` URL.

---

## 2. Deploy Backend API on Render (1-Click Blueprint)
1. Sign in to [dashboard.render.com](https://dashboard.render.com).
2. Click **New + → Blueprint** and select your GitHub repo **`Rimaz-Moulana/AIMSS-Z`** (`master` branch).
   - Render automatically reads [render.yaml](../render.yaml).
3. When prompted for environment variables:
   - **`DATABASE_URL`**: Paste your Neon direct connection string (`postgresql://...?sslmode=require`).
   - **`ADMIN_PASSWORD`**: Choose a strong Super Admin password for `superadmin@zahirascienceunion.org`.
4. Click **Apply**. Render will:
   - Install dependencies & run `npx prisma generate`
   - Run `npm run start:prod` (`prisma db push`, idempotent `seed.js`, and start `node src/server.js`)
   - Verify `/health` returns `200 OK`
5. Copy your live Render URL, e.g. `https://aimss-z-api.onrender.com`.

> **Note on Render Free Tier**: Free web services spin down after 15 minutes of inactivity (~30–50s cold start on first request). You can optionally ping `https://aimss-z-api.onrender.com/health` every 14 minutes with a free monitor (e.g. UptimeRobot) if you want it warm. Also note that Render's free disk is ephemeral, so uploaded CMS/material files reset on redeploy unless stored externally or until moved to Oracle VPS.

---

## 3. Connect Vercel Frontend to Render Backend
In **Vercel → Project Settings → Environment Variables** (Production):
- Set **`API_INTERNAL_URL`** = `https://aimss-z-api.onrender.com` (keeps `/api/*` proxied cleanly through Next.js rewrites on your domain), **or** set **`NEXT_PUBLIC_API_URL`** = `https://aimss-z-api.onrender.com`.
- Redeploy Vercel (`npx vercel deploy --prod`).

---

## 4. Moving to Oracle Cloud VPS Later
Once `Rimaz-Moulana/aimss-z-oci-provisioner` provisions `aimss-z-vps`:
1. Export your Neon database:
   ```bash
   pg_dump "$NEON_DATABASE_URL" --no-owner --no-acl -f aimss_neon_backup.sql
   ```
2. Restore into PostgreSQL on your Oracle VPS (`docker-compose.oci.yml`):
   ```bash
   psql "$ORACLE_DATABASE_URL" -f aimss_neon_backup.sql
   ```
3. Update `API_INTERNAL_URL` (or `NEXT_PUBLIC_API_URL`) in Vercel to point to your Oracle VPS API URL and redeploy Vercel.
