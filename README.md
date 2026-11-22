# Jaiyu Printing Shop

Next.js site for [print.jaiyu.com](https://print.jaiyu.com). App Router, TypeScript, and Tailwind CSS.

## Getting started

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

`.env.example` lists the Supabase URL, publishable key, and secret key. Put real values in `.env.local`. The secret key stays on the server.

Staff open `/admin` with a Supabase Auth email and password. Only addresses listed in `STAFF_EMAILS` get in.
