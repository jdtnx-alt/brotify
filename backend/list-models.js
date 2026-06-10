require('dotenv').config();
const { GoogleGenerativeAI } = require('@google/generative-ai');

async function listModels() {
  try {
    console.log("Using API Key:", process.env.GEMINI_API_KEY ? "Yes" : "No");
    
    // The current SDK might not have a direct listModels if it's old, 
    // but we can fetch manually via REST to be 100% sure what's available.
    const apiKey = process.env.GEMINI_API_KEY;
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
    const data = await response.json();
    
    if (data.models) {
      console.log("Available models (supporting generateContent):");
      data.models
        .filter(m => m.supportedGenerationMethods.includes("generateContent"))
        .forEach(m => console.log(`- ${m.name}`));
    } else {
      console.error("Error fetching models:", data);
    }
  } catch (error) {
    console.error("Script error:", error);
  }
}

listModels();
