package com.aiautomation.contentautomator.controller;

import com.aiautomation.contentautomator.entity.LinkedInSession;
import com.aiautomation.contentautomator.repository.LinkedInSessionRepository;
import com.aiautomation.contentautomator.security.UserPrincipal;
import com.aiautomation.contentautomator.service.LinkedInService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.view.RedirectView;
import org.springframework.web.server.ResponseStatusException;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

@RestController
public class LinkedInAuthController {

    private static final Logger logger = LoggerFactory.getLogger(LinkedInAuthController.class);

    @Autowired
    private LinkedInService linkedinService;

    @Autowired
    private LinkedInSessionRepository linkedInSessionRepository;

    @Value("${linkedin.client.id}")
    private String clientId;

    @Value("${linkedin.redirect.uri}")
    private String redirectUri;

    @GetMapping("/auth/linkedin/login")
    public RedirectView linkedinLogin() {
        logger.info("Initiating LinkedIn OAuth Authorization Redirect");

        if (clientId == null || clientId.trim().isEmpty() || clientId.contains("your_linkedin")) {
            logger.error("LinkedIn Client ID is missing or holds placeholder configuration.");
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "LinkedIn Integration is not configured. Please supply LINKEDIN_CLIENT_ID in your properties.");
        }

        try {
            String encodedRedirect = URLEncoder.encode(redirectUri, StandardCharsets.UTF_8);
            String authUrl = "https://www.linkedin.com/oauth/v2/authorization?" +
                    "response_type=code" +
                    "&client_id=" + clientId +
                    "&redirect_uri=" + encodedRedirect +
                    "&state=linkedin_oauth_state_secure_123" +
                    "&scope=openid%20profile%20w_member_social%20email" +
                    "&prompt=login" +
                    "&max_age=0";

            logger.info("Redirecting user session to URL: {}", authUrl);
            return new RedirectView(authUrl);
        } catch (Exception e) {
            logger.error("Failed to construct LinkedIn login redirect URL: ", e);
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Failed to initiate login: " + e.getMessage());
        }
    }

    @GetMapping(value = "/auth/linkedin/callback", produces = MediaType.TEXT_HTML_VALUE)
    @ResponseBody
    public String linkedinCallback(
            @RequestParam(value = "code", required = false) String code,
            @RequestParam(value = "error", required = false) String error,
            @RequestParam(value = "error_description", required = false) String errorDescription,
            @RequestParam(value = "state", required = false) String state) {

        if (error != null) {
            logger.error("LinkedIn OAuth Callback reported error: {} - {}", error, errorDescription);
            return "<html>\n" +
                    "  <head>\n" +
                    "    <title>LinkedIn Connection Failed</title>\n" +
                    "    <style>\n" +
                    "      body { font-family: -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, Helvetica, Arial, sans-serif; background-color: #08090b; color: #f43f5e; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }\n" +
                    "      .card { background: #101114; padding: 2.5rem; border-radius: 16px; border: 1px solid rgba(244, 63, 94, 0.2); text-align: center; max-width: 450px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); }\n" +
                    "      h2 { margin-top: 0; font-weight: 800; }\n" +
                    "      p { color: #94a3b8; font-size: 14px; line-height: 1.6; margin-bottom: 1.5rem; }\n" +
                    "      button { padding: 0.75rem 1.5rem; border: none; border-radius: 8px; background: #f43f5e; color: white; font-weight: bold; cursor: pointer; transition: all 0.2s; }\n" +
                    "      button:hover { filter: brightness(1.1); }\n" +
                    "    </style>\n" +
                    "  </head>\n" +
                    "  <body>\n" +
                    "    <div class=\"card\">\n" +
                    "      <h2>Connection Failed</h2>\n" +
                    "      <p>" + (errorDescription != null ? errorDescription : (error != null ? error : "The authorization flow was aborted.")) + "</p>\n" +
                    "      <button onclick=\"window.close()\">Dismiss Window</button>\n" +
                    "    </div>\n" +
                    "  </body>\n" +
                    "</html>";
        }

        if (code == null || code.trim().isEmpty()) {
            logger.error("LinkedIn OAuth Callback missing authorization code parameter.");
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Authorization callback received without code.");
        }

        try {
            logger.info("Exchanging received authorization code for access token");
            linkedinService.exchangeCodeForToken(code);
            String profileId = linkedinService.getProfileId();
            logger.info("LinkedIn User authenticated successfully under ID: {}", profileId);

            // Render gorgeous glassmorphic success page that posts a message to the React opener window!
            return "<html>\n" +
                    "  <head>\n" +
                    "    <title>LinkedIn Connection Successful</title>\n" +
                    "    <style>\n" +
                    "      body { font-family: -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, Helvetica, Arial, sans-serif; background-color: #08090b; color: #10b981; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }\n" +
                    "      .card { background: #101114; padding: 2.5rem; border-radius: 16px; border: 1px solid rgba(20, 184, 166, 0.2); text-align: center; max-width: 450px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); }\n" +
                    "      h2 { margin-top: 0; font-weight: 800; color: #14b8a6; }\n" +
                    "      p { color: #94a3b8; font-size: 14px; line-height: 1.6; margin-bottom: 1.5rem; }\n" +
                    "      button { padding: 0.75rem 1.5rem; border: none; border-radius: 8px; background: linear-gradient(135deg, #06b6d4 0%, #14b8a6 100%); color: white; font-weight: bold; cursor: pointer; transition: all 0.2s; box-shadow: 0 4px 15px rgba(20, 184, 166, 0.3); }\n" +
                    "      button:hover { filter: brightness(1.1); transform: translateY(-1px); }\n" +
                    "    </style>\n" +
                    "  </head>\n" +
                    "  <body>\n" +
                    "    <div class=\"card\">\n" +
                    "      <h2>Connection Successful!</h2>\n" +
                    "      <p>Your LinkedIn account is now connected securely to AutoContent.AI. This popup will close automatically.</p>\n" +
                    "      <script>\n" +
                    "        // Post message back to the React app dashboard opener window\n" +
                    "        if (window.opener) {\n" +
                    "          window.opener.postMessage({ type: \"LINKEDIN_AUTH_SUCCESS\" }, \"*\");\n" +
                    "        }\n" +
                    "        // Self-close popup after 1.5 seconds\n" +
                    "        setTimeout(() => {\n" +
                    "          window.close();\n" +
                    "        }, 1500);\n" +
                    "      </script>\n" +
                    "      <button onclick=\"window.close()\">Done</button>\n" +
                    "    </div>\n" +
                    "  </body>\n" +
                    "</html>";

        } catch (Exception e) {
            logger.error("Error occurred during LinkedIn auth code token exchange: ", e);
            return "<html>\n" +
                    "  <head>\n" +
                    "    <title>LinkedIn Authentication Error</title>\n" +
                    "    <style>\n" +
                    "      body { font-family: -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, Helvetica, Arial, sans-serif; background-color: #08090b; color: #f43f5e; display: flex; align-items: center; justify-content: center; height: 100vh; margin: 0; }\n" +
                    "      .card { background: #101114; padding: 2.5rem; border-radius: 16px; border: 1px solid rgba(244, 63, 94, 0.2); text-align: center; max-width: 450px; box-shadow: 0 10px 30px rgba(0,0,0,0.5); }\n" +
                    "      h2 { margin-top: 0; font-weight: 800; }\n" +
                    "      p { color: #94a3b8; font-size: 14px; line-height: 1.6; margin-bottom: 1.5rem; }\n" +
                    "      button { padding: 0.75rem 1.5rem; border: none; border-radius: 8px; background: #f43f5e; color: white; font-weight: bold; cursor: pointer; }\n" +
                    "    </style>\n" +
                    "  </head>\n" +
                    "  <body>\n" +
                    "    <div class=\"card\">\n" +
                    "      <h2>Token Exchange Error</h2>\n" +
                    "      <p>" + e.getMessage() + "</p>\n" +
                    "      <button onclick=\"window.close()\">Dismiss Window</button>\n" +
                    "    </div>\n" +
                    "  </body>\n" +
                    "</html>";
        }
    }

    @PostMapping("/linkedin/post")
    public ResponseEntity<Map<String, Object>> postToLinkedInProfile(@RequestBody Map<String, String> request) {
        String content = request.get("content");
        if (content == null || content.trim().isEmpty()) {
            Map<String, Object> err = new HashMap<>();
            err.put("detail", "Content cannot be empty.");
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(err);
        }

        if (!linkedinService.isAuthenticated()) {
            Map<String, Object> err = new HashMap<>();
            err.put("detail", "LinkedIn is not connected or authenticated. Please click 'Connect LinkedIn' first.");
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(err);
        }

        try {
            logger.info("Executing custom direct post share request to LinkedIn");
            Map<String, Object> result = linkedinService.postToFeed(content);
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            logger.error("Failed direct post to LinkedIn feed: {}", e.getMessage());
            Map<String, Object> err = new HashMap<>();
            err.put("detail", e.getMessage());
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(err);
        }
    }

    @PostMapping("/auth/linkedin/disconnect")
    public Map<String, Object> linkedinDisconnect() {
        linkedinService.disconnect();
        Map<String, Object> res = new HashMap<>();
        res.put("status", "success");
        res.put("message", "Disconnected successfully");
        return res;
    }

    @PostMapping("/api/linkedin/link-user")
    public ResponseEntity<?> linkLinkedInToUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof UserPrincipal)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("message", "Session expired. Please log in again."));
        }
        UserPrincipal principal = (UserPrincipal) auth.getPrincipal();

        Optional<LinkedInSession> sessionOpt = linkedInSessionRepository.findFirstByOrderByIdDesc();
        if (sessionOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("message", "No LinkedIn session found. Please connect LinkedIn first."));
        }

        LinkedInSession session = sessionOpt.get();
        session.setUserId(principal.getId());
        session.setTenantId(principal.getTenantId());
        linkedInSessionRepository.save(session);

        logger.info("LinkedIn session linked to userId={} tenantId={} profileId={}",
                principal.getId(), principal.getTenantId(), session.getProfileId());

        return ResponseEntity.ok(Map.of(
                "status", "linked",
                "profileId", session.getProfileId(),
                "userId", principal.getId()
        ));
    }
}
