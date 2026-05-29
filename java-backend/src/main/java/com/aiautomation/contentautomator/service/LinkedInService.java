package com.aiautomation.contentautomator.service;

import com.aiautomation.contentautomator.entity.LinkedInSession;
import com.aiautomation.contentautomator.repository.LinkedInSessionRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;

import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;

import jakarta.annotation.PostConstruct;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@Service
public class LinkedInService {

    private static final Logger logger = LoggerFactory.getLogger(LinkedInService.class);
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Autowired
    private LinkedInSessionRepository sessionRepository;

    @Value("${linkedin.client.id}")
    private String clientId;

    @Value("${linkedin.client.secret}")
    private String clientSecret;

    @Value("${linkedin.redirect.uri}")
    private String redirectUri;

    // Cache the active session locally for ultra-fast checks
    private LinkedInSession activeSession;

    @PostConstruct
    public void init() {
        // Load the last session persisted in MySQL on startup to preserve state over
        // reboot!
        try {
            Optional<LinkedInSession> savedSession = sessionRepository.findFirstByOrderByIdDesc();
            if (savedSession.isPresent()) {
                LinkedInSession session = savedSession.get();
                if (session.getExpiresAt() == null || LocalDateTime.now().isBefore(session.getExpiresAt())) {
                    logger.info("Persisted LinkedIn active session loaded successfully from MySQL.");
                    this.activeSession = session;
                } else {
                    logger.warn("Saved LinkedIn session in database has expired. Purging from DB.");
                    sessionRepository.delete(session);
                }
            }
        } catch (Exception e) {
            logger.error("Failed to load persisted LinkedIn session during startup: {}", e.getMessage());
        }
    }

    public boolean isAuthenticated() {
        if (activeSession == null) {
            return false;
        }
        if (activeSession.getExpiresAt() != null && LocalDateTime.now().isAfter(activeSession.getExpiresAt())) {
            logger.warn("LinkedIn session access token has expired.");
            disconnect();
            return false;
        }
        return true;
    }

    public void disconnect() {
        logger.info("Clearing active LinkedIn session tokens and purging from MySQL database");
        this.activeSession = null;
        try {
            sessionRepository.deleteAll();
        } catch (Exception e) {
            logger.error("Failed to clear database session tokens: {}", e.getMessage());
        }
    }

    public Map<String, Object> exchangeCodeForToken(String code) {
        String tokenUrl = "https://www.linkedin.com/oauth/v2/accessToken";

        MultiValueMap<String, String> formData = new LinkedMultiValueMap<>();
        formData.add("grant_type", "authorization_code");
        formData.add("code", code);
        formData.add("redirect_uri", redirectUri);
        formData.add("client_id", clientId);
        formData.add("client_secret", clientSecret);

        logger.info("Initiating LinkedIn code-to-token exchange with Redirect URI: {}", redirectUri);

        try {
            RestClient restClient = RestClient.create();
            ResponseEntity<String> response = restClient.post()
                    .uri(tokenUrl)
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(formData)
                    .retrieve()
                    .toEntity(String.class);

            if (!response.getStatusCode().is2xxSuccessful()) {
                logger.error("LinkedIn token exchange failed: {}", response.getBody());
                throw new IllegalStateException("LinkedIn OAuth API returned error: " + response.getBody());
            }

            Map<String, Object> resData = objectMapper.readValue(response.getBody(), Map.class);
            String token = (String) resData.get("access_token");
            Integer expiresSeconds = (Integer) resData.get("expires_in");

            if (token == null || token.trim().isEmpty()) {
                throw new IllegalStateException("No access_token attribute returned by LinkedIn OAuth.");
            }

            // Fetch profile URN + display name immediately to verify and cache details
            Map<String, String> profileData = fetchProfileDataFromApi(token);
            String profileId = profileData.get("profileId");
            String linkedInName = profileData.get("name");

            // Persist session to MySQL database!
            LocalDateTime expiresAt = expiresSeconds != null ? LocalDateTime.now().plusSeconds(expiresSeconds) : null;
            LinkedInSession session = new LinkedInSession(token, profileId, expiresAt);
            session.setLinkedInName(linkedInName);

            // Delete old session entries to keep table clean
            sessionRepository.deleteAll();
            this.activeSession = sessionRepository.save(session);

            logger.info("LinkedIn session successfully cached and saved to MySQL.");
            return resData;

        } catch (Exception e) {
            logger.error("Error occurred during LinkedIn auth code token exchange: ", e);
            throw new RuntimeException("Failed to exchange auth token: " + e.getMessage(), e);
        }
    }

    public String getProfileId() {
        if (activeSession == null) {
            throw new IllegalStateException("Cannot fetch profile URN: LinkedIn session is not connected.");
        }
        return activeSession.getProfileId();
    }

    private Map<String, String> fetchProfileDataFromApi(String token) {
        RestClient restClient = RestClient.create();

        // 1. Try standard OIDC endpoint (/v2/userinfo) — returns sub + name
        try {
            logger.info("Fetching LinkedIn profile data via standard OIDC endpoint (/v2/userinfo)");
            String response = restClient.get()
                    .uri("https://api.linkedin.com/v2/userinfo")
                    .header("Authorization", "Bearer " + token)
                    .retrieve()
                    .body(String.class);

            Map<String, Object> userInfo = objectMapper.readValue(response, Map.class);
            String sub = (String) userInfo.get("sub");
            if (sub != null && !sub.trim().isEmpty()) {
                String name = (String) userInfo.get("name");
                if (name == null) {
                    String given = (String) userInfo.get("given_name");
                    String family = (String) userInfo.get("family_name");
                    name = ((given != null ? given : "") + " " + (family != null ? family : "")).trim();
                }
                logger.info("Successfully fetched profile ID sub: {}", sub);
                Map<String, String> result = new HashMap<>();
                result.put("profileId", sub);
                result.put("name", name != null && !name.isEmpty() ? name : "LinkedIn User");
                return result;
            }
        } catch (Exception e) {
            logger.warn("OIDC Userinfo API call failed: {}. Trying legacy fallback...", e.getMessage());
        }

        // 2. Try classic endpoint fallback (/v2/me)
        try {
            logger.info("Falling back to classic profile endpoint (/v2/me)");
            String response = restClient.get()
                    .uri("https://api.linkedin.com/v2/me")
                    .header("Authorization", "Bearer " + token)
                    .retrieve()
                    .body(String.class);

            Map<String, Object> profileData = objectMapper.readValue(response, Map.class);
            String id = (String) profileData.get("id");
            if (id != null && !id.trim().isEmpty()) {
                logger.info("Successfully fetched classic profile ID: {}", id);
                String firstName = (String) profileData.get("localizedFirstName");
                String lastName = (String) profileData.get("localizedLastName");
                String name = ((firstName != null ? firstName : "") + " " + (lastName != null ? lastName : "")).trim();
                Map<String, String> result = new HashMap<>();
                result.put("profileId", id);
                result.put("name", !name.isEmpty() ? name : "LinkedIn User");
                return result;
            }
        } catch (Exception e) {
            logger.error("Classic profile fallback API call also failed: ", e);
        }

        throw new IllegalStateException("Failed to retrieve authenticated user URN profile ID across all endpoints.");
    }

    public Map<String, Object> postToFeed(String content) {
        if (!isAuthenticated()) {
            throw new IllegalStateException("Cannot publish to feed: Active session is not authenticated.");
        }

        String token = activeSession.getAccessToken();
        String authorUrn = "urn:li:person:" + activeSession.getProfileId();

        RestClient restClient = RestClient.create();

        // 1. Try modern /v2/posts endpoint
        try {
            logger.info("Attempting to publish feed share via modern endpoint (/v2/posts) for author: {}", authorUrn);

            Map<String, Object> distribution = new HashMap<>();
            distribution.put("feedDistribution", "MAIN_FEED");
            distribution.put("targetEntities", List.of());

            Map<String, Object> payload = new HashMap<>();
            payload.put("author", authorUrn);
            payload.put("commentary", content);
            payload.put("visibility", "PUBLIC");
            payload.put("distribution", distribution);
            payload.put("lifecycleState", "PUBLISHED");

            ResponseEntity<String> response = restClient.post()
                    .uri("https://api.linkedin.com/v2/posts")
                    .header("Authorization", "Bearer " + token)
                    .header("X-Restli-Protocol-Version", "2.0.0")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(payload)
                    .retrieve()
                    .toEntity(String.class);

            if (response.getStatusCode().is2xxSuccessful()) {
                logger.info("Successfully published post to feed via modern /v2/posts.");
                String postUrn = response.getHeaders().getFirst("x-linkedin-id");
                if (postUrn == null || postUrn.isEmpty()) {
                    postUrn = "Success";
                }
                Map<String, Object> res = new HashMap<>();
                res.put("status", "success");
                res.put("message", "Blog post published to LinkedIn successfully!");
                res.put("details", "Post URN: " + postUrn);
                return res;
            }
            logger.warn("Modern posts endpoint returned non-success code {}: {}", response.getStatusCode(),
                    response.getBody());
        } catch (Exception e) {
            logger.warn("Failed to post via modern /v2/posts API: {}. Trying classic fallback...", e.getMessage());
        }

        // 2. Try classic ugcPosts fallback
        try {
            logger.info("Initiating classic share fallback via classic endpoint (/v2/ugcPosts)");

            Map<String, Object> shareCommentary = new HashMap<>();
            shareCommentary.put("text", content);

            Map<String, Object> shareContent = new HashMap<>();
            shareContent.put("shareCommentary", shareCommentary);
            shareContent.put("shareMediaCategory", "NONE");

            Map<String, Object> comShare = new HashMap<>();
            comShare.put("com.linkedin.ugc.ShareContent", shareContent);

            Map<String, Object> specificContent = new HashMap<>();
            specificContent.put("specificContent", comShare);

            Map<String, Object> visibility = new HashMap<>();
            visibility.put("com.linkedin.ugc.MemberNetworkVisibility", "PUBLIC");

            Map<String, Object> ugcPayload = new HashMap<>();
            ugcPayload.put("author", authorUrn);
            ugcPayload.put("lifecycleState", "PUBLISHED");
            ugcPayload.put("specificContent", comShare);
            ugcPayload.put("visibility", visibility);

            ResponseEntity<String> response = restClient.post()
                    .uri("https://api.linkedin.com/v2/ugcPosts")
                    .header("Authorization", "Bearer " + token)
                    .header("X-Restli-Protocol-Version", "2.0.0")
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(ugcPayload)
                    .retrieve()
                    .toEntity(String.class);

            if (response.getStatusCode().is2xxSuccessful()) {
                logger.info("Successfully published post to feed via fallback classic /v2/ugcPosts.");
                Map<String, Object> responseBody = objectMapper.readValue(response.getBody(), Map.class);
                String postUrn = (String) responseBody.get("id");

                Map<String, Object> res = new HashMap<>();
                res.put("status", "success");
                res.put("message", "Blog post published to LinkedIn successfully! (ugc fallback)");
                res.put("details", "UGC Post ID: " + postUrn);
                return res;
            }

            logger.error("Fallback classic ugcPosts also failed: {}", response.getBody());
            throw new IllegalStateException("LinkedIn API failed: " + response.getBody());

        } catch (Exception e) {
            logger.error("Failed fallback /v2/ugcPosts: ", e);
            throw new RuntimeException(
                    "Failed to post to LinkedIn. All endpoints returned errors. Trace: " + e.getMessage(), e);
        }
    }
}
