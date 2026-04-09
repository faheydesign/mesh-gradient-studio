# Mesh Gradient Studio

Interactive mesh gradient generator for social banners (LinkedIn, Facebook, X, YouTube).

## Local development

```bash
npm install
npm run dev
```

Opens at http://localhost:5173

## Build

```bash
npm run build
```

Outputs to `dist/`.

## Deploy to Vercel

### Option A: GitHub + Vercel (recommended)

1. Create a new repo on GitHub
2. Push this folder:
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/YOUR_USERNAME/mesh-gradient-studio.git
   git push -u origin main
   ```
3. Go to https://vercel.com/new
4. Import the repo — Vercel auto-detects Vite
5. Click Deploy. Done.

### Option B: Vercel CLI

```bash
npm i -g vercel
vercel
```

Follow the prompts. First deploy creates the project, subsequent `vercel --prod` pushes go live instantly.

## Custom domain

In your Vercel project → Settings → Domains, add your domain. Vercel walks you through the DNS records.
