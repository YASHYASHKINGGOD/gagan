// scrape.js
// Interactive Reddit scraper with Playwright (Node.js)
// Usage: node scrape.js
// → prompts user for subreddit, then writes to reddit_results.json

import fs from "fs";
import path from "path";
import readline from "readline";
import { chromium } from "playwright";

const POLITE_MIN = 500;
const POLITE_MAX = 1000;

function sleep(ms) {
  return new Promise((res) => setTimeout(res, ms));
}

function politeSleep() {
  const delay = Math.random() * (POLITE_MAX - POLITE_MIN) + POLITE_MIN;
  return sleep(delay);
}

function parseVotes(raw) {
  if (!raw) return null;
  raw = raw.trim();
  if (raw === "•" || raw === "vote" || raw === "votes") return null;
  try {
    if (raw.endsWith("k")) {
      return Math.round(parseFloat(raw) * 1000);
    }
    return parseInt(raw.replace(",", ""), 10);
  } catch {
    return null;
  }
}

async function extractPostsFromListing(page) {
  const posts = [];
  const things = await page.$$("div.thing");

  for (const thing of things) {
    if (posts.length >= 10) break;
    const promoted = await thing.getAttribute("data-promoted");
    if (promoted === "true") continue;

    const titleEl = await thing.$("a.title");
    const title = titleEl ? (await titleEl.innerText()).trim() : null;

    const authorEl = await thing.$("a.author");
    const author = authorEl ? (await authorEl.innerText()).trim() : null;

    const scoreEl = await thing.$("div.score");
    const scoreRaw = scoreEl
      ? (await scoreEl.getAttribute("title")) ||
        (await scoreEl.innerText()).trim()
      : null;
    const upvotes = parseVotes(scoreRaw);

    const timeEl = await thing.$("time");
    const postedAt = timeEl ? await timeEl.getAttribute("datetime") : null;

    const permalinkEl = await thing.$("a.comments");
    let postUrl = permalinkEl
      ? await permalinkEl.getAttribute("href")
      : await thing.getAttribute("data-url");
    if (postUrl && !postUrl.startsWith("http")) {
      postUrl = "https://old.reddit.com" + postUrl;
    }

    posts.push({
      title,
      author,
      upvotes,
      url: postUrl,
      posted_at: postedAt,
    });
  }
  return posts;
}

async function extractCommentsFromPost(page, maxTopLevel = 5) {
  const comments = [];
  const commentDivs = await page.$$("div.comment");

  const topLevel = [];
  for (const c of commentDivs) {
    const parent = await c.getAttribute("data-parent");
    if (!parent || parent.startsWith("t3_")) {
      topLevel.push(c);
    }
    if (topLevel.length >= maxTopLevel) break;
  }

  for (const c of topLevel) {
    try {
      const authorEl = await c.$("a.author");
      const author = authorEl ? (await authorEl.innerText()).trim() : null;

      const timeEl = await c.$("time");
      const postedAt = timeEl ? await timeEl.getAttribute("datetime") : null;

      const bodyEl = await c.$("div.md");
      const body = bodyEl ? (await bodyEl.innerText()).trim() : null;

      const scoreEl = await c.$("span.score");
      const scoreRaw = scoreEl ? (await scoreEl.innerText()).trim() : null;
      const upvotes = parseVotes(scoreRaw);

      const replies = [];
      const childContainer = await c.$("div.child");
      if (childContainer) {
        const replyDivs = await childContainer.$$("div.comment");
        for (const r of replyDivs) {
          try {
            const rAuthorEl = await r.$("a.author");
            const rAuthor = rAuthorEl
              ? (await rAuthorEl.innerText()).trim()
              : null;

            const rTimeEl = await r.$("time");
            const rPostedAt = rTimeEl
              ? await rTimeEl.getAttribute("datetime")
              : null;

            const rBodyEl = await r.$("div.md");
            const rBody = rBodyEl ? (await rBodyEl.innerText()).trim() : null;

            const rScoreEl = await r.$("span.score");
            const rScoreRaw = rScoreEl
              ? (await rScoreEl.innerText()).trim()
              : null;
            const rUpvotes = parseVotes(rScoreRaw);

            replies.push({
              author: rAuthor,
              posted_at: rPostedAt,
              body: rBody,
              upvotes: rUpvotes,
            });
          } catch {}
        }
      }

      comments.push({
        author,
        posted_at: postedAt,
        body,
        upvotes,
        replies,
      });
    } catch {}
  }

  return comments;
}

async function scrapeSubreddit(subreddit) {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: "reddit-scraper-bot/0.1",
  });
  const page = await context.newPage();

  const baseUrl = `https://old.reddit.com/r/${subreddit}/top/`;
  try {
    await page.goto(baseUrl, { timeout: 15000 });
  } catch (e) {
    console.error(`[error] Failed to load subreddit: ${e}`);
    await browser.close();
    return { subreddit, posts: [] };
  }

  const postsMeta = await extractPostsFromListing(page);
  const results = {
    subreddit,
    scraped_at: new Date().toISOString(),
    posts: [],
  };

  for (const meta of postsMeta) {
    const postEntry = { ...meta, comments: [] };
    if (meta.url) {
      try {
        await page.goto(meta.url, { timeout: 20000 });
        await politeSleep();
        postEntry.comments = await extractCommentsFromPost(page, 5);
      } catch (e) {
        console.error(`[warn] Failed to load post ${meta.url}: ${e}`);
      }
    }
    results.posts.push(postEntry);
    await politeSleep();
  }

  await browser.close();
  return results;
}

function askQuestion(query) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) =>
    rl.question(query, (ans) => {
      rl.close();
      resolve(ans);
    })
  );
}

export default async function main(subreddit) {
  //   const subreddit = await askQuestion(
  //     "Enter the subreddit you want to scrape (without /r/): "
  //   );
  const outFile = "reddit_results.json";

  const data = await scrapeSubreddit(subreddit);
  fs.writeFileSync(outFile, JSON.stringify(data, null, 2), "utf-8");
  console.log(`\n✅ Wrote results to ${path.resolve(outFile)}`);
}
