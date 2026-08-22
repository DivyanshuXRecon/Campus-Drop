import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

// Lazy initialization of GoogleGenAI
let aiClient: GoogleGenAI | null = null;
function getGenAI(): GoogleGenAI | null {
  if (!aiClient && process.env.GEMINI_API_KEY) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // Health check endpoint
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // AI Logistics Assistant Endpoint for Drop Camp - VIT Bhopal
  app.post("/api/ai/helpdesk", async (req, res) => {
    try {
      const { message, query, shipmentContext, activeShipmentsContext, userProfile, conversationHistory } = req.body;
      const userQuery = message || query;

      if (!userQuery || typeof userQuery !== "string") {
        return res.status(400).json({ error: "Query or message is required" });
      }

      const ai = getGenAI();

      const systemPrompt = `You are "Drop Camp AI Assistant", the official campus logistics AI copilot for VIT Bhopal University's smart parcel portal (Drop Camp).

YOUR ROLE & MISSION:
- Assist student Shreyesh (Roll: 22BCE10482, Boys Hostel Block 2, Room 412) and other VIT Bhopal students with parcel pickups, tracking, claim OTPs, hostel collection windows, and return pickups.
- Supported Courier Platforms:
  1. Amazon (Amazon Locker / Block 2 Lobby / OTP Claim)
  2. Flipkart (Ekart logistics / Block 2 Delivery Desk)
  3. Myntra (Myntra Wardrobe Delivery & Hostel Return Pickups)
  4. Ajio (Ajio Luxe Polybags / Central Gate Hub)
  5. Delhivery (Surface & Express Cargo / Robotics & Project Components)
  6. India Post (Speed Post & Registered Dak / Campus Post Counter)

CAMPUS OPERATING HOURS & LOGISTICS RULES:
- Student Delivery Window: 4:30 PM - 8:30 PM daily at Hostel Lobby Counters.
- Claiming Parcels: Students MUST show their 4-digit Claim OTP and student ID to the on-duty delivery agent.
- Outbound Courier & Returns: Students can schedule return pickups for Myntra, Amazon, Ajio directly from their hostel reception.

CURRENT STUDENT CONTEXT:
User: Shreyesh
Roll Number: 22BCE10482
Hostel: Boys Hostel Block 2, Room 412
University: VIT Bhopal University (Kothri Kalan, Sehore, MP - 466114)
Active Parcels Context: ${JSON.stringify(activeShipmentsContext || shipmentContext || "Standard student parcel roster")}

GUIDELINES:
- Friendly, efficient, student-oriented tone.
- Output clean Markdown with bullet points and bold highlights.
- If asked about a tracking number or OTP, provide direct and accurate answers.`;

      if (ai) {
        try {
          const contents: any[] = [];

          if (Array.isArray(conversationHistory)) {
            for (const item of conversationHistory.slice(-6)) {
              if (item.sender === "user") {
                contents.push({ role: "user", parts: [{ text: item.text }] });
              } else if (item.sender === "ai") {
                contents.push({ role: "model", parts: [{ text: item.text }] });
              }
            }
          }

          contents.push({ role: "user", parts: [{ text: userQuery }] });

          const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: contents.length === 1 ? userQuery : contents,
            config: {
              systemInstruction: systemPrompt,
              temperature: 0.7,
            },
          });

          const replyText = response.text || "I have verified the Drop Camp campus delivery log for your request.";
          return res.json({ reply: replyText });
        } catch (genError: any) {
          console.error("Gemini API generation error:", genError);
        }
      }

      // Campus fallback response
      const lowerMsg = userQuery.toLowerCase();
      let fallbackReply = "";

      if (lowerMsg.includes("amazon") || lowerMsg.includes("amz-vit-9824in") || lowerMsg.includes("mouse") || lowerMsg.includes("4829")) {
        fallbackReply = `📦 **Amazon Delivery Status for Shreyesh:**\n\n- **Item:** Logitech MX Master 3S Wireless Mouse\n- **Tracking:** \`AMZ-VIT-9824IN\`\n- **Status:** **Ready for Pickup** at Boys Hostel Block 2 Lobby\n- **Claim OTP:** \`4829\` (Show this to Suniel Rathore, Van MP-04-AX-8912)\n- **Pickup Window:** Today between **4:30 PM - 8:30 PM**`;
      } else if (lowerMsg.includes("flipkart") || lowerMsg.includes("flp-vit-7712in") || lowerMsg.includes("keyboard") || lowerMsg.includes("7721")) {
        fallbackReply = `📦 **Flipkart Delivery Status for Shreyesh:**\n\n- **Item:** Keychron K2 Mechanical Keyboard\n- **Tracking:** \`FLP-VIT-7712IN\`\n- **Status:** **In Transit** (Ekart Hub Bhopal -> VIT Main Gate)\n- **Assigned Slot:** Rack #B2-19\n- **Expected Delivery:** Today by 5:30 PM`;
      } else if (lowerMsg.includes("myntra") || lowerMsg.includes("return") || lowerMsg.includes("myn-vit-3321in") || lowerMsg.includes("hoodie")) {
        fallbackReply = `📦 **Myntra Delivery & Return Status:**\n\n- **Item:** Campus Fleece Winter Hoodie (Puma)\n- **Status:** **Delivered & Collected** at Block 2 Desk\n- **Return Window:** Eligible for 7-day return. You can book an outbound return pickup directly from the "Book Outbound / Return" tab.`;
      } else if (lowerMsg.includes("post office") || lowerMsg.includes("speed post") || lowerMsg.includes("dak") || lowerMsg.includes("ed982310492in")) {
        fallbackReply = `📬 **India Post (Speed Post Dak) for Shreyesh:**\n\n- **Item:** NPTEL & IEEE Project Certificate Dossier\n- **Tracking:** \`ED982310492IN\`\n- **Status:** Arrived at **Campus Dak Desk #01 (Main Gate)**\n- **Collection:** Bring your student ID card between 10:00 AM - 4:00 PM on working days.`;
      } else if (lowerMsg.includes("time") || lowerMsg.includes("hours") || lowerMsg.includes("when")) {
        fallbackReply = `⏰ **VIT Bhopal Drop Camp Courier Timings:**\n\n- **Hostel Parcel Counters (Block 1, 2, 3 & Girls Hostel):** 4:30 PM – 8:30 PM daily\n- **Central Dak & Post Office Desk (Main Gate):** 10:00 AM – 4:00 PM\n- **Outbound Courier Dispatch:** Pickups collected by 2:00 PM daily.`;
      } else {
        fallbackReply = `👋 **Hello Shreyesh!** I am your Drop Camp campus logistics assistant for VIT Bhopal.\n\nYou currently have **2 active parcels pending collection**:\n1. **Amazon** (Logitech MX Master Mouse) - OTP: \`4829\` at Block 2 Rack #B2-14\n2. **India Post** (IEEE Certificate) at Dak Counter #01\n\nLet me know if you need driver contact numbers or want to change your delivery drop point!`;
      }

      return res.json({ reply: fallbackReply });
    } catch (err: any) {
      console.error("AI helpdesk handler error:", err);
      return res.status(500).json({ error: "Internal AI processing failure" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Drop Camp server running on port ${PORT}`);
  });
}

startServer();
