package com.aiautomation.contentautomator.controller;

import com.aiautomation.contentautomator.dto.*;
import com.aiautomation.contentautomator.entity.AiUsageRecord;
import com.aiautomation.contentautomator.entity.BlogArticle;
import com.aiautomation.contentautomator.entity.ContentGeneration;
import com.aiautomation.contentautomator.entity.MarketingEmail;
import com.aiautomation.contentautomator.repository.AiModelConfigRepository;
import com.aiautomation.contentautomator.repository.AiUsageRecordRepository;
import com.aiautomation.contentautomator.repository.BlogArticleRepository;
import com.aiautomation.contentautomator.repository.ContentGenerationRepository;
import com.aiautomation.contentautomator.repository.MarketingEmailRepository;
import com.aiautomation.contentautomator.service.AiCostCalculator;
import com.aiautomation.contentautomator.service.EmailService;
import com.aiautomation.contentautomator.service.ExternalApiService;
import com.aiautomation.contentautomator.service.GeminiService;
import com.aiautomation.contentautomator.security.UserPrincipal;
import com.aiautomation.contentautomator.service.LinkedInService;
import jakarta.transaction.Transactional;
// ── AI model routing imports — uncomment when activating OpenAI or Anthropic ─
// import com.aiautomation.contentautomator.service.OpenAIService;
// import com.aiautomation.contentautomator.service.AnthropicService;
// ─────────────────────────────────────────────────────────────────────────────
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.CompletableFuture;

@RestController
@CrossOrigin(origins = "*", allowedHeaders = "*")
public class GenerateController {

    private static final Logger logger = LoggerFactory.getLogger(GenerateController.class);

    @Autowired
    private GeminiService geminiService;

    @Autowired
    private AiUsageRecordRepository aiUsageRecordRepository;

    @Autowired
    private AiCostCalculator aiCostCalculator;

    @Autowired
    private AiModelConfigRepository aiModelConfigRepository;

    // ── AI model routing fields — uncomment when activating OpenAI or Anthropic ──
    // @Autowired
    // private OpenAIService openAIService;
    //
    // @Autowired
    // private AnthropicService anthropicService;
    // ─────────────────────────────────────────────────────────────────────────────

    @Autowired
    private LinkedInService linkedinService;

    @Autowired
    private ExternalApiService externalApiService;

    @Autowired
    private EmailService emailService;

    @Autowired
    private ContentGenerationRepository generationRepository;

    @Autowired
    private BlogArticleRepository blogArticleRepository;

    @Autowired
    private MarketingEmailRepository marketingEmailRepository;

    private String resolveAiErrorMessage(String errorCode) {
        if (errorCode == null) return "AI generation failed. Please try again.";
        return switch (errorCode) {
            case "GEMINI_QUOTA_EXCEEDED" ->
                "Gemini API quota limit reached. Please add a new API key in SuperAdmin → AI Models → Gemini.";
            case "GEMINI_INVALID_KEY" ->
                "Invalid Gemini API key. Please update the key in SuperAdmin → AI Models → Gemini.";
            case "GEMINI_FORBIDDEN" ->
                "Gemini API access denied. Please check the API key permissions in SuperAdmin → AI Models → Gemini.";
            case "GEMINI_NO_KEY" ->
                "No Gemini API key configured. Please add a key in SuperAdmin → AI Models → Gemini.";
            default -> errorCode.startsWith("GEMINI_ERROR:") ? errorCode.replace("GEMINI_ERROR: ", "") : errorCode;
        };
    }

    @PostMapping("/api/generate-content")
    public GenerateResponse generateContent(@RequestBody GenerateRequest request) {
        logger.info("Initiating content orchestration pipeline for topic prompt: '{}'", request.getTopic());

        // ── AI Model routing block — UNCOMMENT when OpenAI or Anthropic key is added ──
        // Map<String, Object> contentPayload;
        // Optional<AiModelConfig> activeModel = aiModelConfigRepository.findByActiveTrue();
        // String activeKey = activeModel.map(AiModelConfig::getModelKey).orElse("GEMINI");
        // if ("OPENAI".equals(activeKey)) {
        //     contentPayload = openAIService.generateBlogsAndEmail(request.getTopic(), request.getContext_text());
        // } else if ("ANTHROPIC".equals(activeKey)) {
        //     contentPayload = anthropicService.generateBlogsAndEmail(request.getTopic(), request.getContext_text());
        // } else {
        //     contentPayload = geminiService.generateBlogsAndEmail(request.getTopic(), request.getContext_text());
        // }
        // ── DELETE the line below when uncommenting routing block above ──────────

        // Resolve active model key for cost tracking (defaults to GEMINI)
        String activeModelKey = aiModelConfigRepository.findByActiveTrue()
                .map(m -> m.getModelKey()).orElse("GEMINI");

        Map<String, Object> contentPayload;
        try {
            contentPayload = geminiService.generateBlogsAndEmail(request.getTopic(), request.getContext_text());
        } catch (RuntimeException e) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, resolveAiErrorMessage(e.getMessage()));
        }

        List<Map<String, String>> rawBlogs = (List<Map<String, String>>) contentPayload.get("blogs");
        Map<String, String> rawEmail = (Map<String, String>) contentPayload.get("email");

        if (rawBlogs == null || rawBlogs.size() < 3 || rawEmail == null) {
            logger.error("Content orchestration interrupted: AI generated payload has insufficient details.");
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "AI generation was unable to compile the three blogs or email. Please verify settings and retry.");
        }

        List<BlogDto> blogsDto = new ArrayList<>();
        for (Map<String, String> rawBlog : rawBlogs) {
            blogsDto.add(new BlogDto(rawBlog.get("title"), rawBlog.get("content")));
        }
        EmailDto emailDto = new EmailDto(rawEmail.get("subject"), rawEmail.get("body"));

        logger.info("Content drafted successfully. Persisting record to MySQL database...");

        ContentGeneration generation = new ContentGeneration(
                request.getTopic(),
                request.getRecipient_email(),
                request.getContext_text()
        );

        UserPrincipal generationPrincipal = null;
        try {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            if (auth != null && auth.getPrincipal() instanceof UserPrincipal principal) {
                generationPrincipal = principal;
                generation.setUserId(principal.getId());
                generation.setTenantId(principal.getTenantId());
            }
        } catch (Exception ignored) {}

        for (BlogDto b : blogsDto) {
            generation.addBlog(new BlogArticle(b.getTitle(), b.getContent()));
        }
        generation.setEmail(new MarketingEmail(emailDto.getSubject(), emailDto.getBody()));

        try {
            generationRepository.save(generation);
            logger.info("Generation history logged in MySQL. generationId={}", generation.getId());
        } catch (Exception e) {
            logger.error("Failed to save content generation history: {}", e.getMessage());
        }

        // Save token-based usage record
        try {
            if (generationPrincipal != null) {
                int inputTokens = contentPayload.containsKey("_inputTokens")
                        ? ((Number) contentPayload.get("_inputTokens")).intValue() : 0;
                int outputTokens = contentPayload.containsKey("_outputTokens")
                        ? ((Number) contentPayload.get("_outputTokens")).intValue() : 0;
                AiUsageRecord usage = new AiUsageRecord();
                usage.setTenantId(generationPrincipal.getTenantId());
                usage.setUserId(generationPrincipal.getId());
                usage.setContentGenerationId(generation.getId());
                usage.setModelName(aiCostCalculator.getDisplayName(activeModelKey));
                usage.setModelId(aiCostCalculator.getModelId(activeModelKey));
                usage.setRequestType("GENERATE");
                usage.setInputTokens(inputTokens);
                usage.setOutputTokens(outputTokens);
                usage.setTotalTokens(inputTokens + outputTokens);
                usage.setEstimatedCostUsd(aiCostCalculator.calculateCost(activeModelKey, inputTokens, outputTokens));
                aiUsageRecordRepository.save(usage);
            }
        } catch (Exception e) {
            logger.error("Failed to save AI usage record: {}", e.getMessage());
        }

        // Only webhook auto-runs; LinkedIn posts and email require manual approval
        logger.info("Dispatching webhook syndication task for blog 3...");
        String blog3Title = blogsDto.get(2).getTitle();
        String blog3Content = blogsDto.get(2).getContent();

        CompletableFuture<Map<String, Object>> externalApiTask = CompletableFuture.supplyAsync(() ->
                externalApiService.sendBlogToExternalApi(blog3Title, blog3Content)
        ).exceptionally(ex -> {
            logger.error("External Webhook push failed: {}", ex.getMessage());
            Map<String, Object> err = new HashMap<>();
            err.put("status", "failed");
            err.put("message", "Webhook dispatch error");
            err.put("details", ex.getMessage());
            return err;
        });

        externalApiTask.join();

        Map<String, AutomationStatusDto> automationsMap = new HashMap<>();
        try {
            Map<String, Object> res = externalApiTask.get();
            automationsMap.put("external_api", new AutomationStatusDto(
                    (String) res.get("status"),
                    (String) res.get("message"),
                    (String) res.get("details")
            ));
        } catch (Exception e) {
            logger.error("Error aggregating webhook result: {}", e.getMessage());
        }

        logger.info("Content generation complete. Returning response with generationId={}", generation.getId());

        return new GenerateResponse(
                generation.getId(),
                blogsDto,
                emailDto,
                automationsMap
        );
    }

    @PostMapping("/api/publish/linkedin")
    public ResponseEntity<Map<String, Object>> publishLinkedIn(@RequestBody Map<String, Object> request) {
        Object genIdObj = request.get("generationId");
        Object blogIdxObj = request.get("blogIndex");
        if (genIdObj == null || blogIdxObj == null) {
            return ResponseEntity.badRequest().body(Map.of("status", "failed", "message", "generationId and blogIndex are required"));
        }
        Long generationId = ((Number) genIdObj).longValue();
        int blogIndex = ((Number) blogIdxObj).intValue();

        logger.info("Manual LinkedIn publish requested: generationId={}, blogIndex={}", generationId, blogIndex);

        List<BlogArticle> blogs = blogArticleRepository.findByGenerationIdOrderByIdAsc(generationId);
        if (blogIndex < 0 || blogIndex >= blogs.size()) {
            return ResponseEntity.badRequest().body(Map.of("status", "failed", "message", "Blog index out of range"));
        }

        BlogArticle blog = blogs.get(blogIndex);
        Map<String, Object> result = linkedinService.postToFeed(blog.getContent());
        if ("success".equals(result.get("status"))) {
            blog.setPostedToLinkedIn(true);
            blogArticleRepository.save(blog);
        }
        return ResponseEntity.ok(result);
    }

    @PostMapping("/api/publish/email")
    public ResponseEntity<Map<String, Object>> publishEmail(@RequestBody Map<String, Object> request) {
        Object genIdObj = request.get("generationId");
        if (genIdObj == null) {
            return ResponseEntity.badRequest().body(Map.of("status", "failed", "message", "Generation was not saved to database — please generate content again"));
        }
        Long generationId = ((Number) genIdObj).longValue();

        logger.info("Manual email send requested: generationId={}", generationId);

        Optional<MarketingEmail> emailOpt = marketingEmailRepository.findByGenerationId(generationId);
        if (emailOpt.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("status", "failed", "message", "Email not found for this generation"));
        }

        Optional<ContentGeneration> genOpt = generationRepository.findById(generationId);
        if (genOpt.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("status", "failed", "message", "Generation not found"));
        }

        MarketingEmail email = emailOpt.get();
        ContentGeneration gen = genOpt.get();

        Map<String, Object> result = emailService.sendEmail(gen.getRecipientEmail(), email.getSubject(), email.getBody());
        if ("success".equals(result.get("status")) && !(String.valueOf(result.get("message")).toLowerCase().contains("sandbox"))) {
            email.setEmailSent(true);
            marketingEmailRepository.save(email);
        }
        return ResponseEntity.ok(result);
    }

    @PostMapping("/api/generate/regenerate-post")
    @Transactional
    public ResponseEntity<Map<String, Object>> regeneratePost(@RequestBody Map<String, Object> request) {
        Object genIdObj = request.get("generationId");
        Long generationId = genIdObj != null ? ((Number) genIdObj).longValue() : null;
        Object blogIdxObj2 = request.get("blogIndex");
        if (blogIdxObj2 == null) {
            return ResponseEntity.badRequest().body(Map.of("status", "failed", "message", "blogIndex is required"));
        }
        int blogIndex = ((Number) blogIdxObj2).intValue();
        String topic = (String) request.get("topic");
        String contextText = (String) request.get("contextText");
        String previousContent = (String) request.get("previousContent");

        logger.info("Regenerating LinkedIn post: generationId={}, blogIndex={}", generationId, blogIndex);

        String regenModelKey = aiModelConfigRepository.findAll().stream()
                .filter(m -> m.isActive()).findFirst()
                .map(m -> m.getModelKey()).orElse("GEMINI");

        Map<String, String> newPost;
        try {
            newPost = geminiService.generateSingleLinkedInPost(topic, contextText, previousContent);
        } catch (RuntimeException e) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of("status", "failed", "message", resolveAiErrorMessage(e.getMessage())));
        }

        if (generationId != null) {
            List<BlogArticle> blogs = blogArticleRepository.findByGenerationIdOrderByIdAsc(generationId);
            if (blogIndex < blogs.size()) {
                BlogArticle blog = blogs.get(blogIndex);
                blog.setTitle(newPost.get("title"));
                blog.setContent(newPost.get("content"));
                blogArticleRepository.save(blog);
            }
        }

        // Save token-based usage record for regeneration
        try {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            if (auth != null && auth.getPrincipal() instanceof UserPrincipal principal) {
                int inputTokens = Integer.parseInt(newPost.getOrDefault("_inputTokens", "0"));
                int outputTokens = Integer.parseInt(newPost.getOrDefault("_outputTokens", "0"));
                AiUsageRecord usage = new AiUsageRecord();
                usage.setTenantId(principal.getTenantId());
                usage.setUserId(principal.getId());
                usage.setContentGenerationId(generationId);
                usage.setModelName(aiCostCalculator.getDisplayName(regenModelKey));
                usage.setModelId(aiCostCalculator.getModelId(regenModelKey));
                usage.setRequestType("REGENERATE_BLOG");
                usage.setInputTokens(inputTokens);
                usage.setOutputTokens(outputTokens);
                usage.setTotalTokens(inputTokens + outputTokens);
                usage.setEstimatedCostUsd(aiCostCalculator.calculateCost(regenModelKey, inputTokens, outputTokens));
                aiUsageRecordRepository.save(usage);
            }
        } catch (Exception e) {
            logger.error("Failed to save AI usage record for blog regen: {}", e.getMessage());
        }

        Map<String, Object> response = new HashMap<>();
        response.put("title", newPost.get("title"));
        response.put("content", newPost.get("content"));
        response.put("status", "success");
        return ResponseEntity.ok(response);
    }

    @PostMapping("/api/generate/regenerate-email")
    @Transactional
    public ResponseEntity<Map<String, Object>> regenerateEmail(@RequestBody Map<String, Object> request) {
        Object genIdObj = request.get("generationId");
        Long generationId = genIdObj != null ? ((Number) genIdObj).longValue() : null;
        String topic = (String) request.get("topic");
        String contextText = (String) request.get("contextText");
        String previousSubject = (String) request.get("previousSubject");
        String previousBody = (String) request.get("previousBody");

        logger.info("Regenerating email: generationId={}", generationId);

        String emailModelKey = aiModelConfigRepository.findAll().stream()
                .filter(m -> m.isActive()).findFirst()
                .map(m -> m.getModelKey()).orElse("GEMINI");

        Map<String, String> newEmail;
        try {
            newEmail = geminiService.regenerateEmail(topic, contextText, previousSubject, previousBody);
        } catch (RuntimeException e) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                    .body(Map.of("status", "failed", "message", resolveAiErrorMessage(e.getMessage())));
        }

        if (generationId != null) {
            Optional<MarketingEmail> emailOpt = marketingEmailRepository.findByGenerationId(generationId);
            if (emailOpt.isPresent()) {
                MarketingEmail email = emailOpt.get();
                email.setSubject(newEmail.get("subject"));
                email.setBody(newEmail.get("body"));
                marketingEmailRepository.save(email);
            }
        }

        // Save token-based usage record for email regeneration
        try {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            if (auth != null && auth.getPrincipal() instanceof UserPrincipal principal) {
                int inputTokens = Integer.parseInt(newEmail.getOrDefault("_inputTokens", "0"));
                int outputTokens = Integer.parseInt(newEmail.getOrDefault("_outputTokens", "0"));
                AiUsageRecord usage = new AiUsageRecord();
                usage.setTenantId(principal.getTenantId());
                usage.setUserId(principal.getId());
                usage.setContentGenerationId(generationId);
                usage.setModelName(aiCostCalculator.getDisplayName(emailModelKey));
                usage.setModelId(aiCostCalculator.getModelId(emailModelKey));
                usage.setRequestType("REGENERATE_EMAIL");
                usage.setInputTokens(inputTokens);
                usage.setOutputTokens(outputTokens);
                usage.setTotalTokens(inputTokens + outputTokens);
                usage.setEstimatedCostUsd(aiCostCalculator.calculateCost(emailModelKey, inputTokens, outputTokens));
                aiUsageRecordRepository.save(usage);
            }
        } catch (Exception e) {
            logger.error("Failed to save AI usage record for email regen: {}", e.getMessage());
        }

        Map<String, Object> response = new HashMap<>();
        response.put("subject", newEmail.get("subject"));
        response.put("body", newEmail.get("body"));
        response.put("status", "success");
        return ResponseEntity.ok(response);
    }
}
