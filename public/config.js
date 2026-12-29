// AI assisted with Claude
// Site settings. apiBase is the course Worker URL from SPA-foundation.
window.LLMAID_CONFIG = {
  apiBase: "https://dmb-course-api.ted-labs.workers.dev",
  appId: "data-doctor",
  assignmentId: "s5-data-doctor",
  appVersion: "1.0.0",
  model: "openai/gpt-6-luna",          // the one model every student uses
  modelLabel: "OpenAI GPT-6 Luna",    // shown on the page
  dataUrl: "data/orders_messy.csv",    // the course dataset
  publicDataUrl: "https://llmaid.com/data/orders_messy.csv",
  sampleRows: 5
};
