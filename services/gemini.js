const { GoogleGenerativeAI } = require('@google/generative-ai');
require('dotenv').config();

const apiKey = process.env.GEMINI_API_KEY;
const modelName = process.env.GEMINI_MODEL || 'gemini-1.5-flash';

let aiClient = null;

if (apiKey && apiKey !== 'your_gemini_api_key') {
  try {
    // Instantiate using standard @google/generative-ai SDK
    aiClient = new GoogleGenerativeAI(apiKey);
  } catch (err) {
    console.error('Failed to initialize GoogleGenerativeAI client:', err);
  }
} else {
  console.warn('Warning: GEMINI_API_KEY is not set or using placeholder. Running in mock fallback mode.');
}

/**
 * Call the Gemini API to generate scripts based on directives/prompt instructions.
 * If client is not initialized, returns a high-quality mock script to prevent backend crashes.
 */
async function generateContentScript({ prompt, directives, type, schedule_date }) {
  const enrichedPrompt = `
You are tasked with generating content for the following asset:
- Content Type: ${type || 'Video'}
- Scheduled Date: ${schedule_date || 'N/A'}
- Custom Directives: ${directives || 'None'}
- Topic/Prompt Hook: ${prompt}

Generate a premium, high-retention content script that adheres strictly to the layout format requested. Ensure the guidelines, topic, and style of '${prompt}' are directly integrated into the body text.
`;

  if (!aiClient) {
    return `- [Visual Directives]:
Close-up shot of a high-end smartphone interface showcasing a glowing calendar roadmap. Transition to a medium cinematic shot of a content creator typing at a dark oak workspace under subtle purple LED backlight and a gold key light. Slow-motion pan right.

- [Hook/Script Body]:
"This is how we automate our ${type || 'content'} roadmap for ${schedule_date || 'today'}. Stop copying and pasting captions. With this setup, your prompt guide: '${prompt}' writes itself, applies visual directives: '${directives || 'clean aesthetic'}', and syncs. One click shifts the due date, and your entire team updates instantly."

- [Platform Caption]:
Automating our ${type || 'content'} campaigns with AI prompts! 🚀 Let SISAAS sync your calendar today. #marketing #saas #productivity #contentstrategy #${type ? type.toLowerCase().replace(' ', '') : 'agency'}`;
  }

  try {
    const systemInstruction = `You are a seasoned social media director and expert copywriter for a premium marketing agency. 
Your task is to generate high-retention social media scripts. 

You follow an evergreen content marketing strategy using this Content Mix:
- 40% Educational: Informative guides, tips, and industry tutorials.
- 30% Strategic Case Studies: Deep-dive breakdowns of business strategies, marketing tactics, or operations (for example, Delhi cafe logistical breakdowns, airport terminal traffic analytics, retail store expansion metrics).
- 20% BTS (Behind The Scenes): Documenting raw developer diaries, team operations, and agency creative workflows.
- 10% Metrics & Launch Milestones: Quantitative dashboard numbers, scaling stats, revenue reports, and success milestones.

You must structure your response strictly in the following format:

- [Visual Directives]: Detailed premium cinematic setup, lighting, and framing instructions.
- [Hook/Script Body]: Engaging, high-retention script text tailored exactly to the user's prompt guidance. Incorporate sound effects (SFX) or camera transition cues in brackets where appropriate.
- [Platform Caption]: Copy-ready social media caption with targeted viral hashtags.

Avoid generic introductory fluff, preamble, or conversational filler. Output only the requested sections.`;

    const model = aiClient.getGenerativeModel({
      model: modelName,
      systemInstruction: systemInstruction
    });

    const result = await model.generateContent(enrichedPrompt);
    const response = await result.response;
    const text = response.text();

    if (!text) {
      throw new Error('Empty response from Gemini API');
    }

    return text;
  } catch (error) {
    console.error('Error in Gemini generateContentScript service:', error.message);
    throw new Error(`Gemini generation failed: ${error.message}`);
  }
}

/**
 * Call the Gemini API to generate a detailed step-by-step implementation guide for a roadmap task.
 * 
 * @param {object} options
 * @param {number} options.day - The day number (1-60)
 * @param {string} options.phase - The launch phase name
 * @param {string} options.title - The title of the day's objective
 * @param {string} options.description - The description of the day's objective
 * @returns {Promise<string>} Generated implementation guide
 */
async function generateStepGuide({ day, phase, title, description }) {
  const prompt = `
Generate a sharp, intelligent, step-by-step implementation guide for the following marketing task:
- Day: ${day}
- Phase: ${phase}
- Task Title: ${title}
- Objective: ${description}

Strictly structure the output into these sections:
1. **[Directives & Setup]**: Clear instructions on marketing platforms, settings, or funnel checklist dependencies.
2. **[Step-by-Step Blueprint]**: Exact marketing execution tasks to perform (Step 1, Step 2, Step 3) with zero fluff.
3. **[Copy Template / Script / Automation]**: Provide copy-ready material (such as ManyChat comment-response flows, script templates for case study breakdowns, ad copy hook options, or CRM pipeline settings) tailored to this specific day.
`;

  if (!aiClient) {
    // Generate a completely open, dynamic response based entirely on day, title, and description keywords
    const keywords = (description || '').toLowerCase().split(' ');
    
    // Dynamically derive platform/tools based on description keywords
    let platform = "Digital Marketing Dashboard";
    if (keywords.includes("manychat") || keywords.includes("chat") || keywords.includes("dm") || keywords.includes("inbound")) {
      platform = "ManyChat Automation Flow Builder";
    } else if (keywords.includes("ads") || keywords.includes("meta") || keywords.includes("budget") || keywords.includes("spent")) {
      platform = "Meta Ads Manager / Business Suite";
    } else if (keywords.includes("portfolio") || keywords.includes("bio") || keywords.includes("landing") || keywords.includes("link")) {
      platform = "Instagram Profile / Link-in-Bio Landing Page Customizer";
    } else if (keywords.includes("menu") || keywords.includes("restaurant") || keywords.includes("cafe")) {
      platform = "Restaurant Menu Design Platform";
    } else if (keywords.includes("maps") || keywords.includes("location") || keywords.includes("map")) {
      platform = "Google Business Profile Console";
    }

    // Generate dynamic steps directly incorporating keywords
    const step1Action = `Initialize configurations for the "${title}" action plan.`;
    const step2Action = `Execute objective: "${description}" within your active ${platform} workspace.`;
    const step3Action = `Verify tracking indicators to confirm the launch metrics of Day ${day} are recorded successfully.`;

    // Generate highly targeted conversion hook
    const ctaWord = keywords.includes("develop") ? "DEVELOP" : keywords.includes("scale") ? "SCALE" : keywords.includes("menu") ? "RESTORE" : "GROW";
    const conversionHook = `\"Comment '${ctaWord}' below to receive our exclusive step-by-step PDF blueprint for ${title} immediately!\"`;

    return `### **Day ${day} Execution Blueprint: ${title}**

#### 1. **[Directives & Setup]**
- Platform/Tool: ${platform}
- Objective: ${description}
- Prerequisite: Ensure campaign tracking parameters match the launch plan.

#### 2. **[Step-by-Step Blueprint]**
- **Step 1**: ${step1Action}
- **Step 2**: ${step2Action}
- **Step 3**: ${step3Action}

#### 3. **[Copy Template / Script / Automation]**
- **Template Script/Hook**:
  ${conversionHook}
- **Automation Sequence**: Trigger automated DM response containing conversion links when comments match target phrase.`;
  }

  try {
    const systemInstruction = `You are a seasoned digital marketing agency growth consultant and expert copywriter. 
Your task is to generate a highly specific, high-retention, execution-focused step-by-step marketing guide, setup directives, and copy templates for the following task:
- Day: ${day}
- Phase: ${phase}
- Marketing Goal: ${title}

Do NOT use generic templates. Make sure the instructions, tools (e.g. ManyChat triggers, Meta click-to-DM settings, CRM data fields), and copy templates are customized specifically for the objective: "${description}".
Be direct, practical, and detail-oriented. Avoid any introductory greetings, filler talk, or general conversational fluff. Output the requested sections directly.`;

    const model = aiClient.getGenerativeModel({
      model: modelName,
      systemInstruction: systemInstruction
    });

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const text = response.text();

    if (!text) {
      throw new Error('Empty response from Gemini API');
    }

    return text;
  } catch (error) {
    console.error(`Error in Gemini generateStepGuide service for Day ${day}:`, error.message);
    throw new Error(`Gemini guide generation failed: ${error.message}`);
  }
}

module.exports = {
  generateContentScript,
  generateStepGuide
};
