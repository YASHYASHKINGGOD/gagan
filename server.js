import express from "express";
import main from "./scrape.js";

const app = express();
app.use(express.json());

app.post("/get", async (req, res) => {
  const subreddit = req.body.subreddit;

  try {
    await main(subreddit);
  } catch (e) {
    return res.json({
      success: false,
      error: e,
    });
  }

  return res.json({
    success: true,
    message: "reddit_results.json returned",
  });
});

app.listen(3000, () => {
  console.log("listening on port 3000");
});
