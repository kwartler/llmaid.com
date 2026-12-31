// AI assisted with Claude
// Site settings. apiBase is the course Worker URL from SPA-foundation.
window.LLMAID_CONFIG = {
  apiBase: "https://dmb-course-api.ted-labs.workers.dev",
  appId: "data-doctor",
  assignmentId: "s5-data-doctor",
  appVersion: "1.2.0",
  model: "openai/gpt-6-luna",          // the one model every student uses
  modelLabel: "OpenAI GPT-6 Luna",    // shown on the page
  siteUrl: "https://llmaid.com/",
  sampleRows: 5,
  // One JSON submission per scenario. frame is the R data frame name.
  scenarios: [
    { id: "retail", label: "Retail orders", file: "data/orders_messy.csv", frame: "orders",
      intro: "Online orders from a home goods retailer." },
    { id: "hotel", label: "Hotel bookings", file: "data/bookings_messy.csv", frame: "bookings",
      intro: "Room bookings at a city hotel, with whether each booking was cancelled." }
  ]
};
