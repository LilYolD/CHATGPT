
const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json({ limit: "10mb" }));
app.use(express.static(path.join(__dirname)));

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    app: "CHATGPT",
    ai: "Google Gemini 3.5 Flash Lite"
  });
});

app.post("/api/chat", async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "Не настроен GEMINI_API_KEY в Render"
      });
    }

    const { messages } = req.body;

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        error: "Сообщение отсутствует"
      });
    }

    const cleanMessages = messages
      .filter(m =>
        ["user", "assistant"].includes(m.role) &&
        typeof m.content === "string"
      )
      .slice(-30);

    const contents = cleanMessages.map(m => ({
      role: m.role === "user" ? "user" : "model",
      parts: [{ text: m.content }]
    }));

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text: "Ты ChatGPT — полезный, умный и дружелюбный ИИ-помощник. Отвечай на языке пользователя. Используй Markdown, когда это удобно."
            }]
          },
          contents,
          generationConfig: {
            temperature: 0.7
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("GEMINI ERROR:", data);

      return res.status(response.status).json({
        error: data.error?.message || "Ошибка Gemini API"
      });
    }

    const reply = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("") || "";

    if (!reply) {
      return res.status(500).json({
        error: "Gemini не вернул ответ"
      });
    }

    res.json({ reply });

  } catch (error) {
    console.error("SERVER ERROR:", error);

    res.status(500).json({
      error: error.message || "Ошибка сервера"
    });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`CHATGPT started on port ${PORT}`);
});
