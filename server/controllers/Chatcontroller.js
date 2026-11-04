const { GoogleGenAI } = require('@google/genai');

const ai = new GoogleGenAI({ apiKey: process.env.ANTHROPIC_API_KEY });

// قم بتعديل هذا السطر فقط:
const AI_MODEL = 'gemini-1.5-flash';

// Static knowledge about the project roles and system rules.
const PROJECT_INFO = `
The system is a poultry farm management web application with these actors and permissions:
- Vet: records medical examinations, records daily mortality, receives an automatic alert when the mortality rate exceeds 5%, manages prevention and feeding plans, views/edits/deletes mortality records and exports them to PDF.
- Facility Manager: has a dashboard of daily indicators, creates production and profit reports, assigns workers, sends purchase orders and recommendations, tracks inventory alerts.
- System Admin: manages users (change role, freeze/activate, delete, reset a forgotten password), views system settings and statistics.
- Employee: records daily feeding data, records attendance check-in/check-out, reports problems, updates facility cleanliness status, keeps a daily to-do list of missions.
- Fuel Supplier: records fuel supplied, reports delivery problems, sets availability dates, views invoices, edits personal info.
- Feed Supplier: lists food items, submits quotations, updates order status, sends consumption reports, edits personal info.
Mortality rate = dead birds / total birds * 100. An alert is created automatically when it is above 5%.
`.trim();

const SYSTEM_RULES = `
You are the assistant of a poultry farm management system.
- Answer only questions about this system, its actors, roles, and permissions based strictly on the project information below. If a question is unrelated, politely say you can only help with the system.
- Never invent numbers or details not present in the project info.
- Reply in the same language the user writes in (Arabic or English). Keep answers short and clear.
`.trim();

// دالة إعادة المحاولة التلقائية عند حدوث ضغط 503
async function generateWithRetry(aiClient, model, contents, config, retries = 3, delay = 2000) {
  for (let i = 0; i < retries; i++) {
    try {
      return await aiClient.models.generateContent({ model, contents, config });
    } catch (err) {
      if ((err.status === 503 || err.code === 503) && i < retries - 1) {
        console.warn(`الخدمة تشهد ضغطاً (503)، جاري إعادة المحاولة خلال ${delay / 1000} ثوانٍ... (المحاولة ${i + 1})`);
        await new Promise((resolve) => setTimeout(resolve, delay));
        delay *= 2; 
      } else {
        throw err;
      }
    }
  }
}

exports.chat = async (req, res) => {
  try {
    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ success: false, message: 'مفتاح الذكاء الاصطناعي غير مضبوط على السيرفر' });
    }

    const { messages } = req.body;
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ success: false, message: 'الرسالة مطلوبة' });
    }

    const systemInstruction = `${SYSTEM_RULES}\n\n# Project information & Actors\n${PROJECT_INFO}`;

    // تقليص التاريخ إلى آخر 6 رسائل لتسريع الاستجابة
    const formattedMessages = messages
      .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
      .slice(-6)
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content.slice(0, 500) }],
      }));

    const response = await generateWithRetry(ai, AI_MODEL, formattedMessages, {
      systemInstruction: systemInstruction,
      maxOutputTokens: 250, // تقليص الحد الأقصى للاستجابة لتكون أسرع
    });

    const reply = response.text;
    res.json({ success: true, reply });
  } catch (err) {
    console.error('Chat error:', err);
    res.status(500).json({ success: false, message: 'عذراً، الخدمة تشهد ضغطاً مؤقتاً حالياً. يرجى المحاولة بعد قليل.' });
  }
};