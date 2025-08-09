Darren Live Tracker Stocks - Ready for Netlify
===============================================

This project is a simple Vite + React app that fetches live prices from Yahoo Finance
and shows percentage to a user-set price target.

How to run locally:
1. npm install
2. npm run dev -- --host    (use --host to view on other devices in your network)
3. Open the URL shown (usually http://localhost:5173)

How to build for deploy:
1. npm install
2. npm run build
3. The production files are in the `dist/` folder.

Deploy to Netlify (recommended via GitHub):
1. Push this repo to GitHub.
2. In Netlify: "New site" -> "Import from Git" -> choose GitHub.
3. Build command: `npm run build`
4. Publish directory: `dist`
5. Deploy.

Notes:
- Uses Yahoo quote endpoint: https://query1.finance.yahoo.com/v7/finance/quote?symbols=...
- If prices do not appear after deploy, open browser console to check errors (CORS or network).
