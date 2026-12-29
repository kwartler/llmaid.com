<!-- AI assisted with Claude -->
# llmaid.com (Data Doctor)

Homework site for CSCI E-96, Session 5. An AI model suggests data cleaning steps in base R for a messy orders file. Students accept or reject each step with a reason, download the R script, and submit a signed JSON file.

Learning goals:
1. AI cleaning suggestions can be wrong.
2. The analyst accepts or rejects each step, with a reason.
3. Only a column profile and 5 sample rows are sent to the model.

Settings are in `public/config.js` (the one model, the dataset, the Worker URL). The API, access codes and budgets come from [SPA-foundation](https://github.com/kwartler/SPA-foundation).

Deploy: `npx wrangler deploy`
