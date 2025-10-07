# Reddit Scraper API (Node.js + Playwright)

A backend scraper that fetches the latest **10 posts** from a given subreddit's **New** feed, along with the first **5 top-level comments (with replies)** from each post.

This version exposes the scraper as an **API endpoint** where you pass the subreddit name in the request body.

---

## Features

- Fetches the **latest 10 posts** from any subreddit.
- Extracts post details:
  - Title
  - Author
  - Upvotes (number or `null`)
  - URL (absolute link)
  - Posted timestamp (`ISO datetime`)
- Extracts **comments**:
  - First 5 top-level comments per post
  - Each comment includes author, body, upvotes, timestamp
  - Includes immediate replies in nested JSON format
- Polite scraping with random delays (500–1000ms).

---

## Requirements

- **Node.js** (v16 or higher recommended)
- **npm** (comes with Node.js)

---

## Installation

Clone this repository and install dependencies:

```bash
git clone https://github.com/yourusername/reddit-scraper-api.git
cd reddit-scraper-api
npm install
```

```bash
npx playwright install chromium
```

```bash
curl -X POST http://localhost:3000/scrape \
  -H "Content-Type: application/json" \
  -d '{"subreddit": "python"}'

```
