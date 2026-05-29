package com.aiautomation.contentautomator.service;

import com.aiautomation.contentautomator.repository.AiModelConfigRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class GeminiService {

    private static final Logger logger = LoggerFactory.getLogger(GeminiService.class);
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Autowired
    private AiModelConfigRepository aiModelConfigRepository;

    // API key is managed exclusively via SuperAdmin UI (stored in ai_model_config table).
    // No fallback to application.properties — key must be set in SuperAdmin → AI Models → Gemini.
    private String resolveApiKey() {
        return aiModelConfigRepository.findByModelKey("GEMINI")
                .filter(m -> m.isConnected() && m.getApiKey() != null && !m.getApiKey().isBlank())
                .map(m -> m.getApiKey())
                .orElseThrow(() -> new RuntimeException("GEMINI_NO_KEY"));
    }

    public Map<String, Object> generateBlogsAndEmail(String topic, String contextText) {
        String geminiApiKey = resolveApiKey();

        try {
            logger.info("Initializing Gemini connection for topic: '{}'", topic);
            
            String contextPrompt = "";
            if (contextText != null && !contextText.trim().isEmpty()) {
                contextPrompt = "\n\nAdditional source context extracted from file uploads:\n---\n" + contextText + "\n---";
            }

            String prompt = "You are an expert LinkedIn content strategist and copywriter.\n" +
                    "Based on the topic: \"" + topic + "\"" + contextPrompt + "\n\n" +
                    "Generate exactly:\n" +
                    "1. Three (3) LinkedIn posts optimised for professional engagement and virality.\n\n" +
                    "   STRICT LINKEDIN FORMATTING RULES (follow exactly for all 3 posts):\n" +
                    "   • Line 1: A powerful hook — a bold statement, surprising fact, or provocative question. No label, just the hook.\n" +
                    "   • Blank line after the hook.\n" +
                    "   • Body in short paragraphs of 2-3 sentences each, separated by blank lines.\n" +
                    "   • Use emoji as visual bullets: ✅ → 💡 🔥 📌 🎯 ⚡ (never use -, *, or numbered lists).\n" +
                    "   • Section labels written in ALL CAPS with a leading emoji (e.g. '📌 THE PROBLEM', '💡 KEY STRATEGIES', '🎯 HOW TO START').\n" +
                    "   • End the post with one sentence inviting readers to comment (e.g. 'What has been your biggest challenge with this? Drop it below 👇').\n" +
                    "   • Very last line: 4-5 relevant professional hashtags (e.g. #AI #Leadership #Innovation #FutureOfWork).\n" +
                    "   • Target length: 1000–1500 characters per post.\n" +
                    "   • ABSOLUTELY NO MARKDOWN: zero **, zero ##, zero *, zero -, zero backticks, zero HTML.\n\n" +
                    "2. One (1) professional outreach email with a compelling 'subject' and a warm, concise 'body'.\n\n" +
                    "Respond ONLY with a raw valid JSON object — no markdown fences, no explanation outside the JSON:\n" +
                    "{\n" +
                    "  \"blogs\": [\n" +
                    "    {\"title\": \"Post 1 short title\", \"content\": \"Full LinkedIn post text\"},\n" +
                    "    {\"title\": \"Post 2 short title\", \"content\": \"Full LinkedIn post text\"},\n" +
                    "    {\"title\": \"Post 3 short title\", \"content\": \"Full LinkedIn post text\"}\n" +
                    "  ],\n" +
                    "  \"email\": {\"subject\": \"Email subject\", \"body\": \"Email body\"}\n" +
                    "}";

            // Prepare Request Body for Gemini API
            Map<String, Object> textPart = new HashMap<>();
            textPart.put("text", prompt);

            Map<String, Object> partContainer = new HashMap<>();
            partContainer.put("parts", Collections.singletonList(textPart));

            Map<String, Object> requestBody = new HashMap<>();
            requestBody.put("contents", Collections.singletonList(partContainer));

            String apiUrl = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=" + geminiApiKey;

            RestClient restClient = RestClient.create();
            String responseStr = restClient.post()
                    .uri(apiUrl)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(requestBody)
                    .retrieve()
                    .body(String.class);

            // Parse response
            Map<String, Object> responseMap = objectMapper.readValue(responseStr, Map.class);
            List<Map<String, Object>> candidates = (List<Map<String, Object>>) responseMap.get("candidates");
            if (candidates == null || candidates.isEmpty()) {
                throw new IllegalStateException("Gemini returned empty candidate response.");
            }

            Map<String, Object> candidate = candidates.get(0);
            Map<String, Object> contentMap = (Map<String, Object>) candidate.get("content");
            List<Map<String, Object>> parts = (List<Map<String, Object>>) contentMap.get("parts");
            if (parts == null || parts.isEmpty()) {
                throw new IllegalStateException("Gemini candidate response holds no content parts.");
            }

            String generatedText = (String) parts.get(0).get("text");
            generatedText = generatedText.strip();

            // Extract JSON out of markdown backticks if returned
            if (generatedText.startsWith("```")) {
                Pattern pattern = Pattern.compile("```(?:json)?\\s*(.*?)\\s*```", Pattern.DOTALL);
                Matcher matcher = pattern.matcher(generatedText);
                if (matcher.find()) {
                    generatedText = matcher.group(1).strip();
                }
            }

            Map<String, Object> result = objectMapper.readValue(generatedText, Map.class);
            List<Map<String, Object>> blogs = (List<Map<String, Object>>) result.get("blogs");
            Map<String, Object> email = (Map<String, Object>) result.get("email");

            if (blogs != null && blogs.size() >= 3 && email != null) {
                // Attach token usage for cost tracking
                Map<String, Object> usageMeta = (Map<String, Object>) responseMap.get("usageMetadata");
                int inputTokens = 0, outputTokens = 0;
                if (usageMeta != null) {
                    Number p = (Number) usageMeta.get("promptTokenCount");
                    Number c = (Number) usageMeta.get("candidatesTokenCount");
                    if (p != null) inputTokens = p.intValue();
                    if (c != null) outputTokens = c.intValue();
                }
                result.put("_inputTokens", inputTokens);
                result.put("_outputTokens", outputTokens);
                logger.info("Successfully fetched and structured content from Gemini API");
                return result;
            } else {
                throw new IllegalArgumentException("Structured JSON response has incomplete blogs or email entries.");
            }

        } catch (Exception e) {
            throw resolveGeminiException(e, "content generation");
        }
    }

    public Map<String, String> generateSingleLinkedInPost(String topic, String contextText, String previousContent) {
        String geminiApiKey = resolveApiKey();
        try {
            String contextPrompt = (contextText != null && !contextText.trim().isEmpty())
                    ? "\n\nAdditional source context:\n---\n" + contextText + "\n---" : "";
            String previousPrompt = (previousContent != null && !previousContent.trim().isEmpty())
                    ? "\n\nPrevious post to AVOID duplicating (create something meaningfully different in angle, structure, and examples):\n---\n" + previousContent + "\n---" : "";

            String prompt = "You are an expert LinkedIn content strategist and copywriter.\n" +
                    "Based on the topic: \"" + topic + "\"" + contextPrompt + previousPrompt + "\n\n" +
                    "Generate exactly ONE new LinkedIn post that is clearly different from the previous post.\n\n" +
                    "STRICT LINKEDIN FORMATTING RULES (follow exactly):\n" +
                    "• Line 1: A powerful hook — a bold statement, surprising fact, or provocative question. No label, just the hook.\n" +
                    "• Blank line after the hook.\n" +
                    "• Body in short paragraphs of 2-3 sentences each, separated by blank lines.\n" +
                    "• Use emoji as visual bullets: ✅ → 💡 🔥 📌 🎯 ⚡ (never use -, *, or numbered lists).\n" +
                    "• Section labels written in ALL CAPS with a leading emoji.\n" +
                    "• End the post with one sentence inviting readers to comment.\n" +
                    "• Very last line: 4-5 relevant professional hashtags.\n" +
                    "• Target length: 1000–1500 characters.\n" +
                    "• ABSOLUTELY NO MARKDOWN: zero **, zero ##, zero *, zero -, zero backticks.\n\n" +
                    "Respond ONLY with a raw valid JSON object:\n" +
                    "{\"title\": \"Short post title\", \"content\": \"Full LinkedIn post text\"}";

            Map<String, Object> textPart = new HashMap<>();
            textPart.put("text", prompt);
            Map<String, Object> partContainer = new HashMap<>();
            partContainer.put("parts", Collections.singletonList(textPart));
            Map<String, Object> requestBody = new HashMap<>();
            requestBody.put("contents", Collections.singletonList(partContainer));

            String apiUrl = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=" + geminiApiKey;
            RestClient restClient = RestClient.create();
            String responseStr = restClient.post()
                    .uri(apiUrl)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(requestBody)
                    .retrieve()
                    .body(String.class);

            Map<String, Object> responseMap = objectMapper.readValue(responseStr, Map.class);
            List<Map<String, Object>> candidates = (List<Map<String, Object>>) responseMap.get("candidates");
            Map<String, Object> candidate = candidates.get(0);
            Map<String, Object> contentMap = (Map<String, Object>) candidate.get("content");
            List<Map<String, Object>> parts = (List<Map<String, Object>>) contentMap.get("parts");

            String generatedText = ((String) parts.get(0).get("text")).strip();
            if (generatedText.startsWith("```")) {
                Pattern pattern = Pattern.compile("```(?:json)?\\s*(.*?)\\s*```", Pattern.DOTALL);
                Matcher matcher = pattern.matcher(generatedText);
                if (matcher.find()) generatedText = matcher.group(1).strip();
            }

            Map<String, Object> result = objectMapper.readValue(generatedText, Map.class);
            Map<String, String> post = new HashMap<>();
            post.put("title", (String) result.get("title"));
            post.put("content", (String) result.get("content"));

            // Attach token counts for cost tracking
            Map<String, Object> usageMeta = (Map<String, Object>) responseMap.get("usageMetadata");
            int inputTokens = 0, outputTokens = 0;
            if (usageMeta != null) {
                Number p = (Number) usageMeta.get("promptTokenCount");
                Number c = (Number) usageMeta.get("candidatesTokenCount");
                if (p != null) inputTokens = p.intValue();
                if (c != null) outputTokens = c.intValue();
            }
            post.put("_inputTokens", String.valueOf(inputTokens));
            post.put("_outputTokens", String.valueOf(outputTokens));
            return post;

        } catch (Exception e) {
            throw resolveGeminiException(e, "post regeneration");
        }
    }

    public Map<String, String> regenerateEmail(String topic, String contextText, String previousSubject, String previousBody) {
        String geminiApiKey = resolveApiKey();
        try {
            String contextPrompt = (contextText != null && !contextText.trim().isEmpty())
                    ? "\n\nAdditional context:\n---\n" + contextText + "\n---" : "";
            String previousPrompt = "";
            if (previousSubject != null || previousBody != null) {
                previousPrompt = "\n\nPrevious email to AVOID duplicating (write something meaningfully different in tone, angle, and structure):\nSubject: " + previousSubject + "\nBody:\n" + previousBody + "\n---";
            }

            String prompt = "You are a professional B2B email copywriter.\n" +
                    "Write one concise outreach email for the topic: \"" + topic + "\"" + contextPrompt + previousPrompt + "\n\n" +
                    "The email should be professional, warm, personalised, and under 150 words.\n\n" +
                    "Respond ONLY with a raw valid JSON object:\n" +
                    "{\"subject\": \"Email subject line\", \"body\": \"Full email body\"}";

            Map<String, Object> textPart = new HashMap<>();
            textPart.put("text", prompt);
            Map<String, Object> partContainer = new HashMap<>();
            partContainer.put("parts", Collections.singletonList(textPart));
            Map<String, Object> requestBody = new HashMap<>();
            requestBody.put("contents", Collections.singletonList(partContainer));

            String apiUrl = "https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=" + geminiApiKey;
            RestClient restClient = RestClient.create();
            String responseStr = restClient.post()
                    .uri(apiUrl)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(requestBody)
                    .retrieve()
                    .body(String.class);

            Map<String, Object> responseMap = objectMapper.readValue(responseStr, Map.class);
            List<Map<String, Object>> candidates = (List<Map<String, Object>>) responseMap.get("candidates");
            Map<String, Object> candidate = candidates.get(0);
            Map<String, Object> contentMap = (Map<String, Object>) candidate.get("content");
            List<Map<String, Object>> parts = (List<Map<String, Object>>) contentMap.get("parts");

            String generatedText = ((String) parts.get(0).get("text")).strip();
            if (generatedText.startsWith("```")) {
                Pattern pattern = Pattern.compile("```(?:json)?\\s*(.*?)\\s*```", Pattern.DOTALL);
                Matcher matcher = pattern.matcher(generatedText);
                if (matcher.find()) generatedText = matcher.group(1).strip();
            }

            Map<String, Object> result = objectMapper.readValue(generatedText, Map.class);
            Map<String, String> email = new HashMap<>();
            email.put("subject", (String) result.get("subject"));
            email.put("body", (String) result.get("body"));

            // Attach token counts for cost tracking
            Map<String, Object> usageMeta = (Map<String, Object>) responseMap.get("usageMetadata");
            int inputTokens = 0, outputTokens = 0;
            if (usageMeta != null) {
                Number p = (Number) usageMeta.get("promptTokenCount");
                Number c = (Number) usageMeta.get("candidatesTokenCount");
                if (p != null) inputTokens = p.intValue();
                if (c != null) outputTokens = c.intValue();
            }
            email.put("_inputTokens", String.valueOf(inputTokens));
            email.put("_outputTokens", String.valueOf(outputTokens));
            return email;

        } catch (Exception e) {
            throw resolveGeminiException(e, "email regeneration");
        }
    }

    private RuntimeException resolveGeminiException(Exception e, String operation) {
        String raw = e.getMessage() != null ? e.getMessage() : "";
        String lower = raw.toLowerCase();
        logger.error("Gemini {} failed: {}", operation, raw);

        if (lower.contains("429") || lower.contains("resource_exhausted") || lower.contains("quota")) {
            return new RuntimeException("GEMINI_QUOTA_EXCEEDED");
        }
        if (lower.contains("400") || lower.contains("api_key_invalid") || lower.contains("api key not valid")) {
            return new RuntimeException("GEMINI_INVALID_KEY");
        }
        if (lower.contains("403")) {
            return new RuntimeException("GEMINI_FORBIDDEN");
        }
        return new RuntimeException("GEMINI_ERROR: " + raw);
    }

    private Map<String, String> generateMockSinglePost(String topic) {
        int variant = (int) (System.currentTimeMillis() % 3);
        Map<String, String> post = new HashMap<>();
        post.put("_inputTokens", "0");
        post.put("_outputTokens", "0");

        if (variant == 0) {
            post.put("title", "A new angle on " + capitalize(topic));
            post.put("content", "The conventional wisdom on " + topic + " is overdue for a rethink.\n\n" +
                    "Here is what high-performers are doing differently right now 👇\n\n" +
                    "📌 THE SHIFT NOBODY TALKS ABOUT\n\n" +
                    "Most teams optimise for speed. The ones winning at " + topic + " optimise for signal quality — they know which inputs compound and which ones just create noise.\n\n" +
                    "💡 THREE THINGS THAT ACTUALLY MOVE THE NEEDLE\n\n" +
                    "✅ Ruthless prioritisation — doing fewer things with greater depth beats spreading effort thin every single time.\n\n" +
                    "✅ Tight feedback loops — weekly reviews that inform the next cycle, not quarterly post-mortems that arrive too late.\n\n" +
                    "✅ Cross-functional ownership — when everyone owns the outcome, accountability is no longer a management tax.\n\n" +
                    "🎯 THE BOTTOM LINE\n\n" +
                    "Consistency compounds. The organisations that will lead in " + topic + " over the next three years are building the habits today that others will try to copy tomorrow.\n\n" +
                    "What's one practice your team has adopted that changed the game? Share it below 👇\n\n" +
                    "#" + capitalize(topic).replace(" ", "") + " #Strategy #Leadership #Productivity #Innovation");
        } else if (variant == 1) {
            post.put("title", "The hidden cost of ignoring " + capitalize(topic));
            post.put("content", "Every quarter businesses delay acting on " + topic + ", the gap between them and the competition widens.\n\n" +
                    "Here is the uncomfortable truth nobody is putting in their slide decks 👇\n\n" +
                    "🔥 THE REAL COST\n\n" +
                    "It is not just lost revenue. Inaction on " + topic + " erodes team confidence, slows hiring, and signals to the market that you are a follower — not a leader.\n\n" +
                    "⚡ WHERE THE URGENCY COMES FROM\n\n" +
                    "✅ First movers in " + topic + " are locking in network effects that late adopters cannot buy their way into.\n\n" +
                    "✅ Talent is actively choosing employers who are already investing here — the best candidates have options.\n\n" +
                    "✅ Regulatory and market pressure will force action eventually — acting now means you define the terms, not the regulator.\n\n" +
                    "💡 THE GOOD NEWS\n\n" +
                    "The window is still open. Organisations that move decisively in the next 90 days will own the narrative for the next three years.\n\n" +
                    "What is the single biggest internal blocker slowing your team's progress here? Let's problem-solve together 👇\n\n" +
                    "#" + capitalize(topic).replace(" ", "") + " #BusinessGrowth #CompetitiveStrategy #Leadership #Execution");
        } else {
            post.put("title", "What separates top performers in " + capitalize(topic));
            post.put("content", "I have spent the last year studying what the top 10% of " + topic + " practitioners do differently. The results are counterintuitive.\n\n" +
                    "Spoiler: it is rarely about having more resources 👇\n\n" +
                    "🎯 INSIGHT 1 — THEY OPERATE WITH FEWER ASSUMPTIONS\n\n" +
                    "Top performers in " + topic + " validate early and often. They treat their initial strategy as a hypothesis — not a commitment. This removes ego from the equation.\n\n" +
                    "🎯 INSIGHT 2 — THEY INVEST DISPROPORTIONATELY IN COMMUNICATION\n\n" +
                    "The best-performing teams spend 40% more time aligning stakeholders upfront. Slower start, much faster finish.\n\n" +
                    "🎯 INSIGHT 3 — THEY MEASURE OUTCOMES, NOT ACTIVITY\n\n" +
                    "They are not tracking hours or effort. They track one thing: did the needle move? Every meeting, every sprint, every initiative is evaluated against that single standard.\n\n" +
                    "⚡ THE PATTERN\n\n" +
                    "Clarity over complexity. Progress over perfection. Results over recognition.\n\n" +
                    "Which of these three insights resonates most with where your team is right now? Drop it in the comments 👇\n\n" +
                    "#" + capitalize(topic).replace(" ", "") + " #HighPerformance #Leadership #Strategy #ProfessionalDevelopment");
        }

        return post;
    }

    private Map<String, Object> generateMockContent(String topic) {
        logger.info("Generating high-quality mock fallback content for sandbox flow");
        
        Map<String, Object> result = new HashMap<>();

        List<Map<String, String>> blogs = new ArrayList<>();
        
        Map<String, String> blog1 = new HashMap<>();
        blog1.put("title", "Strategic advantages of " + capitalize(topic));
        blog1.put("content", "Most companies talk about " + topic + ". Very few actually implement it well.\n\n" +
                "Here's the framework that separates the leaders from the laggards 👇\n\n" +
                "📌 THE REALITY\n\n" +
                "In today's competitive landscape, " + topic + " has shifted from a nice-to-have into a core business driver. The organisations that get this right aren't just growing — they're compounding.\n\n" +
                "💡 THE THREE PILLARS\n\n" +
                "✅ Operational Speed — Build adaptive models that respond to real-time market signals, not last quarter's data.\n\n" +
                "✅ Technology Orchestration — Automate the repeatable so your best people can focus on the irreplaceable.\n\n" +
                "✅ Data Integrity — Every major decision deserves a clean, reliable data pipeline behind it.\n\n" +
                "🎯 THE BOTTOM LINE\n\n" +
                "Success with " + topic + " isn't a one-time project. It's a continuous discipline that compounds over time with the right executive buy-in and iteration culture.\n\n" +
                "What's the single biggest blocker you've faced when implementing this? Drop it in the comments 👇\n\n" +
                "#" + capitalize(topic).replace(" ", "") + " #Leadership #BusinessStrategy #Innovation #GrowthMindset");
        blogs.add(blog1);

        Map<String, String> blog2 = new HashMap<>();
        blog2.put("title", "3 mistakes to avoid with " + capitalize(topic));
        blog2.put("content", "I've watched companies invest heavily in " + topic + " and still fail. The reason is almost always the same.\n\n" +
                "Here are the 3 execution pitfalls costing businesses the most 👇\n\n" +
                "📌 PITFALL 1 — WORKING IN SILOS\n\n" +
                "When teams don't share context, the best strategies fragment at the handoff point. Cross-functional visibility isn't optional — it's the foundation.\n\n" +
                "📌 PITFALL 2 — SKIPPING CHANGE MANAGEMENT\n\n" +
                "Technology is 30% of the transformation. Culture is the other 70%. Ignoring the human side of adoption creates resistance that no tool can solve.\n\n" +
                "📌 PITFALL 3 — TREATING THE PILOT AS THE FINISH LINE\n\n" +
                "A pilot that works is a starting point, not a destination. The organisations winning with " + topic + " run continuous iteration loops — they never stop refining.\n\n" +
                "🎯 THE FIX\n\n" +
                "Build a small steering group. Define clear KPIs. Review weekly. Adjust fast.\n\n" +
                "Which of these three have you seen play out in your organisation? I'd love to hear your experience 👇\n\n" +
                "#" + capitalize(topic).replace(" ", "") + " #ChangeManagement #ExecutionStrategy #Leadership #Productivity");
        blogs.add(blog2);

        Map<String, String> blog3 = new HashMap<>();
        blog3.put("title", "The future of " + capitalize(topic) + ": trends to watch");
        blog3.put("content", "The next 3 years of " + topic + " will look nothing like the last 3.\n\n" +
                "Here's what the smartest operators are positioning for right now 👇\n\n" +
                "📌 TREND 1 — HYPER-AUTOMATION\n\n" +
                "AI and workflow automation are converging. The companies winning won't just automate tasks — they'll automate entire decision loops.\n\n" +
                "📌 TREND 2 — SUSTAINABILITY BY DEFAULT\n\n" +
                "ESG is moving from reporting checkbox to strategic priority. " + capitalize(topic) + " frameworks that don't account for ecological alignment will face increasing regulatory and reputational risk.\n\n" +
                "📌 TREND 3 — COGNITIVE DECISION SUPPORT\n\n" +
                "Real-time predictive intelligence is replacing static dashboards. Leaders who embrace this shift will make faster, better-calibrated decisions than those relying on lagging indicators.\n\n" +
                "⚡ THE OPPORTUNITY\n\n" +
                "Adapting early to these shifts creates a durable competitive moat. The window to move first is still open — but it won't be forever.\n\n" +
                "Which of these trends excites or concerns you most? Let's discuss 👇\n\n" +
                "#" + capitalize(topic).replace(" ", "") + " #FutureOfWork #Innovation #AI #BusinessTransformation");
        blogs.add(blog3);

        result.put("blogs", blogs);

        Map<String, String> email = new HashMap<>();
        email.put("subject", "Accelerate your roadmap: Automation strategies for " + capitalize(topic));
        email.put("body", "Dear Partner,\n\nI hope this message finds you well.\n\nI have been closely monitoring your brand's growth and wanted to share a few curated insights regarding " + topic + ". Our consulting teams have engineered automated content systems that help enterprises double their audience engagement and scale their authority in this space.\n\nI have compiled three targeted thought-leadership pieces for your review, and would love to show you how we can set up an automated syndication pipeline directly for your communication channels.\n\nWould you be open to a quick 10-minute exploratory conversation next Tuesday at 11 AM EST? Let me know if that fits your schedule, or if another slot works better.\n\nWarm regards,\n\nThe AI Content Automation Team");
        result.put("email", email);

        result.put("_inputTokens", 0);
        result.put("_outputTokens", 0);
        return result;
    }

    private String capitalize(String str) {
        if (str == null || str.isEmpty()) return str;
        return str.substring(0, 1).toUpperCase() + str.substring(1);
    }
}
