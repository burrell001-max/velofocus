# VeloFocus launch setup

The site is configured for the custom domain **https://velofocus.xyz/**.
Everything in the code is ready. The steps below happen outside the repository.

## 1. Connect the custom domain (GitHub Pages)

The repository root contains `CNAME` with `velofocus.xyz`, and every canonical,
hreflang, Open Graph, JSON-LD and sitemap URL uses `https://velofocus.xyz/`.

1. Register or confirm ownership of `velofocus.xyz`.
2. At your DNS provider, point the apex domain to GitHub Pages:
   - `A` records to `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - optional `AAAA` records to `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153`
   - `CNAME` record for `www` to `burrell001-max.github.io` (if you use `www`, add `www.velofocus.xyz` to the GitHub Pages custom domain setting so it redirects to the apex).
3. In GitHub: repository Settings -> Pages -> Custom domain, enter `velofocus.xyz` and wait for the DNS check.
4. Turn on **Enforce HTTPS** in the same settings page. The site contains no `http://` asset links.
5. If you later choose a different domain, replace `velofocus.xyz` in all files, in `CNAME`, and in `indexnow.py`.

## 2. Google Search Console

1. Add a Domain property for `velofocus.xyz` and verify it with the DNS TXT record Google gives you (or add the HTML verification meta tag or file to the repository root).
2. Submit `https://velofocus.xyz/sitemap.xml`.
3. Use URL Inspection on the home page and request indexing. Repeat for one page in each language.
4. Keep the `CNAME` file and HTTPS setting in place; do not delete the verification file or TXT record.

## 3. Bing Webmaster Tools and Yahoo

1. Sign in to Bing Webmaster Tools, add `https://velofocus.xyz/`, and verify with the DNS TXT record, the `BingSiteAuth.xml` file, or by importing the property from Google Search Console.
2. Submit `https://velofocus.xyz/sitemap.xml`. Yahoo search results come from Bing, so this covers Yahoo too.

## 4. IndexNow

- Key file: `d3cb5619a5596bae7d08620ccaaf1549.txt` in the repository root, served at `https://velofocus.xyz/d3cb5619a5596bae7d08620ccaaf1549.txt`.
- Key: `d3cb5619a5596bae7d08620ccaaf1549`.
- After a deploy, notify participating engines (Bing, Yahoo, Yandex, Seznam, Naver):

```bash
python indexnow.py
```

or for specific changed pages:

```bash
python indexnow.py index.html es/index.html
```

The helper reads `sitemap.xml` and POSTs to `https://api.indexnow.org/indexnow`.

## 5. Google AdSense

- `ads.txt` contains: `google.com, pub-5783852883880667, DIRECT, f08c47fec0942fa0`.
- The AdSense loader (`ca-pub-5783852883880667`) is in the `<head>` of the 70 content pages (timer home pages, How to Use, Blog, Guides index and the 30 guide articles). It is intentionally omitted from About, Contact, Privacy Policy, Cookie Policy, Terms of Service and Sitemap pages.
- Reserved `.ad-slot` boxes stay at a fixed minimum height, below the main content and away from navigation and action buttons, so a late ad cannot shift the timer controls.
- In AdSense -> Privacy & messaging, turn on a **GDPR message** (Google's certified CMP) for EEA, UK and Swiss visitors. The Privacy Policy and Cookie Policy already disclose cookies, Google AdSense, consent and opt-out choices.
- After approval, paste any manual ad unit IDs into the reserved slots, or rely on Auto ads. Do not place ads on the legal, contact or utility pages.

## 6. Google Tag Manager

- Container ID: `GTM-K8RH97JL`.
- The GTM loader and gtag dataLayer initialization are in the `<head>` of all 130 HTML pages, immediately after the opening `<head>` tag.
- Each page has one GTM loader, one `window.dataLayer` initialization and one `gtag` function. Do not add another GTM or Google tag snippet.
- The live container loads Google Analytics 4 (`G-8JBB1T443X`) once. It has no AdSense tag, so the AdSense loader in the content pages is the only one.
- Manage analytics and marketing tags in the Google Tag Manager interface. Publish a container version after each change.

## 7. GoatCounter analytics

- Page-view analytics use GoatCounter at `https://velofocus.goatcounter.com/count`.
- The async loader `https://gc.zgo.at/count.js` is placed once at the end of the `<body>` on all 130 public HTML pages, using HTTPS.
- Do not add another GoatCounter loader. Keep `GTM-K8RH97JL` and the AdSense loader in the `<head>` unchanged.
- View stats in the GoatCounter dashboard at `https://velofocus.goatcounter.com/`. The script is cookieless and counts page views only.

## 8. Re-submit after changes

Whenever pages change, run `python indexnow.py` after the GitHub Pages deploy finishes, and check the sitemap status in Search Console and Bing Webmaster Tools.
