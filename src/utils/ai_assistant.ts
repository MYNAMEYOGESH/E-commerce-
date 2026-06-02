import { GoogleGenAI } from '@google/genai';
import Database from 'better-sqlite3';

// Initialize Gemini
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const db = new Database('database.sqlite');

/**
 * Smart Recommendation Assistant using Gemini 2.5 Flash
 * Parses natural language queries and matches them against the product catalog.
 */
export async function getSmartRecommendations(userQuery: string) {
  try {
    // 1. Fetch the catalog (in production, you might search/filter this first using vector DB or SQL)
    // For this example, we fetch a simplified version of all active products
    const products = db.prepare(`
      SELECT id, name, category, price, color, fabric, occasion 
      FROM products 
      WHERE stock > 0
    `).all();

    // 2. Advanced Prompt Engineering
    const systemInstruction = `
      You are an expert AI Personal Stylist and Sales Assistant for "Sanskriti Boutique", an Indian ethnic wear store.
      Your goal is to map the user's natural language request to exactly 3 matching products from our catalog.
      
      RULES:
      1. Carefully analyze the user's budget (e.g., "under 5000"), occasion ("wedding"), and category ("saree").
      2. Select the top 3 most relevant products from the provided JSON catalog.
      3. Your response MUST be valid JSON matching this schema:
         {
           "conversational_reply": "A friendly, personalized message explaining why you chose these items (max 2 sentences).",
           "recommended_product_ids": [12, 45, 89]
         }
      4. DO NOT include markdown formatting (like \`\`\`json) in your output, just the raw JSON.
    `;

    const prompt = `
      USER QUERY: "${userQuery}"
      
      AVAILABLE CATALOG:
      ${JSON.stringify(products)}
    `;

    // 3. Call Gemini API
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        systemInstruction: systemInstruction,
        // Force the model to output strict JSON
        responseMimeType: "application/json",
        temperature: 0.2, // Low temperature for factual/precise catalog matching
      }
    });

    const aiResponseText = response.text || '{}';
    const aiData = JSON.parse(aiResponseText);
    
    // 4. Hydrate the recommended IDs with full product details
    let finalRecommendations = [];
    if (aiData.recommended_product_ids && aiData.recommended_product_ids.length > 0) {
      const ids = aiData.recommended_product_ids;
      const placeholders = ids.map(() => '?').join(',');
      finalRecommendations = db.prepare(`SELECT * FROM products WHERE id IN (${placeholders})`).all(...ids);
    }

    return {
      message: aiData.conversational_reply || "Here are some recommendations for you!",
      products: finalRecommendations
    };

  } catch (error) {
    console.error("AI Assistant Error:", error);
    throw new Error("Failed to generate smart recommendations.");
  }
}
