# Deploying AIMSS-Z (zahirascienceunion.org on Vercel + Oracle Cloud Free Tier VPS Backend)

## Architecture
- **Frontend (`aimss-z/`)**: Hosted on **Vercel** at `https://zahirascienceunion.org`.
- **Backend (`backend/`) + PostgreSQL + Caddy**: Hosted on **Oracle Cloud (OCI) Free Tier VPS** at `https://api.zahirascienceunion.org` (no frontend container on the VPS).

---

## 1. DNS Configuration (At Your Domain Registrar)
Add an `A` record for the API subdomain pointing to your Oracle Cloud VPS Public IP:
- **Type**: `A`
- **Name**: `api` (creates `api.zahirascienceunion.org`)
- **Value**: `<YOUR_ORACLE_VPS_PUBLIC_IP>`

*(Your root domain `zahirascienceunion.org` and `www` stay pointed to Vercel.)*

---

## 2. Oracle Cloud Free Tier VPS Setup (Backend + PostgreSQL)

1. In Oracle Cloud Console → **Networking → Virtual Cloud Networks → Security Lists** (or NSG), add Ingress Rules for:
   - `TCP 80` from `0.0.0.0/0`
   - `TCP 443` from `0.0.0.0/0`
2. SSH into your Oracle VPS, open the Ubuntu firewall (if `ufw` or `iptables` is active), install Docker & Docker Compose, clone the repo, and configure `.env`:
   ```bash
   cp .env.oci.example .env
   nano .env
   ```
   Set strong values for `POSTGRES_PASSWORD`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `ADMIN_PASSWORD` (your **Super Admin** password).
3. Start PostgreSQL + Node.js API + Caddy (automatically runs `prisma db push` and seeds the **Super Admin** account on startup):
   ```bash
   docker compose -f docker-compose.oci.yml up -d --build
   ```
4. Verify HTTPS & API health:
   ```bash
   curl https://api.zahirascienceunion.org/health
   ```

---

## 3. Vercel Setup (Frontend Only)

1. In Vercel Project Settings for `zahirascienceunion.org`:
   - **Root Directory**: `aimss-z`
   - **Environment Variable**:
     `NEXT_PUBLIC_API_URL=https://api.zahirascienceunion.org`
2. Trigger a Redeploy on Vercel.

---

## 4. Super Admin Login
Go to `https://zahirascienceunion.org/login` and sign in with:
- **Identifier**: value of `ADMIN_IDENTIFIER` in `.env` (default `superadmin@zahirascienceunion.org`)
- **Password**: value of `ADMIN_PASSWORD` in `.env`
