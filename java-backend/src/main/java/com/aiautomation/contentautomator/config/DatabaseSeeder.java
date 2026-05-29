package com.aiautomation.contentautomator.config;

import com.aiautomation.contentautomator.entity.AiModelConfig;
import com.aiautomation.contentautomator.entity.Enterprise;
import com.aiautomation.contentautomator.entity.Role;
import com.aiautomation.contentautomator.entity.User;
import com.aiautomation.contentautomator.repository.AiModelConfigRepository;
import com.aiautomation.contentautomator.repository.EnterpriseRepository;
import com.aiautomation.contentautomator.repository.EnterpriseSettingsRepository;
import com.aiautomation.contentautomator.repository.RoleRepository;
import com.aiautomation.contentautomator.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.Optional;

@Component
public class DatabaseSeeder implements CommandLineRunner {

    private static final String SUPERADMIN_USERNAME = "superadmin";
    private static final String SUPERADMIN_PASSWORD = "Admin@2026";

    @Autowired private RoleRepository roleRepository;
    @Autowired private EnterpriseRepository enterpriseRepository;
    @Autowired private EnterpriseSettingsRepository enterpriseSettingsRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private AiModelConfigRepository aiModelConfigRepository;

    @Override
    public void run(String... args) throws Exception {
        System.out.println("====== [DatabaseSeeder] Starting Database Verification ======");

        // 0. One-time cleanup: remove legacy hardcoded demo accounts
        removeLegacyDemoAccounts();

        // 1. Seed Roles
        seedRole("ROLE_SUPER_ADMIN");
        seedRole("ROLE_ENTERPRISE_ADMIN");
        seedRole("ROLE_EMPLOYEE");

        Role superAdminRole = roleRepository.findByName("ROLE_SUPER_ADMIN").get();

        // 2. Seed System Enterprise
        if (!enterpriseRepository.existsById("system")) {
            System.out.println("[DatabaseSeeder] Seeding 'system' Enterprise...");
            Enterprise systemEnterprise = new Enterprise();
            systemEnterprise.setId("system");
            systemEnterprise.setName("System Administration");
            systemEnterprise.setDomain("system.aiautomation.com");
            enterpriseRepository.save(systemEnterprise);
        }

        // 3. Seed Super Admin
        String encodedPassword = passwordEncoder.encode(SUPERADMIN_PASSWORD);
        if (!userRepository.existsByUsername(SUPERADMIN_USERNAME)) {
            System.out.println("[DatabaseSeeder] Creating superadmin...");
            User superAdmin = new User();
            superAdmin.setTenantId("system");
            superAdmin.setUsername(SUPERADMIN_USERNAME);
            superAdmin.setPassword(encodedPassword);
            superAdmin.setEmail("superadmin@aiautomation.com");
            superAdmin.setRole(superAdminRole);
            superAdmin.setFirstName("Super");
            superAdmin.setLastName("Admin");
            superAdmin.setActive(true);
            userRepository.save(superAdmin);
        }

        // Force-reset password via JPQL UPDATE — bypasses Hibernate tenant filter (only affects SELECTs)
        int updated = userRepository.updatePasswordByUsername(encodedPassword, SUPERADMIN_USERNAME);
        System.err.println("████████████████████████████████████████████████████████");
        System.err.println("  superadmin password set in DB  →  rows updated: " + updated);
        System.err.println("  LOGIN: " + SUPERADMIN_USERNAME + "  /  " + SUPERADMIN_PASSWORD);
        System.err.println("████████████████████████████████████████████████████████");

        // 4. Seed AI Model Configs — keys are added via SuperAdmin UI, not from properties
        seedAiModel("GEMINI", "Google Gemini 1.5 Flash", "Google", "gemini-1.5-flash");
        seedAiModel("OPENAI", "OpenAI GPT-4o", "OpenAI", "gpt-4o");
        seedAiModel("ANTHROPIC", "Anthropic Claude 3.5 Sonnet", "Anthropic", "claude-sonnet-4-6");

        System.out.println("====== [DatabaseSeeder] Completed. Enterprises and employees are managed via SuperAdmin UI. ======");
    }

    private void removeLegacyDemoAccounts() {
        // Remove hardcoded seeder accounts — real enterprise accounts must come from SuperAdmin UI
        String[] legacyUsers = {"demoemployee", "enterpriseadmin"};
        for (String username : legacyUsers) {
            try {
                userRepository.findByUsername(username).ifPresent(u -> {
                    userRepository.delete(u);
                    System.out.println("[DatabaseSeeder] Removed legacy demo user: " + username);
                });
            } catch (Exception e) {
                System.out.println("[DatabaseSeeder] Could not remove " + username + ": " + e.getMessage());
            }
        }
        try {
            enterpriseSettingsRepository.deleteByTenantId("demo-enterprise");
        } catch (Exception ignored) {}
        try {
            enterpriseRepository.findById("demo-enterprise").ifPresent(e -> {
                enterpriseRepository.delete(e);
                System.out.println("[DatabaseSeeder] Removed legacy demo enterprise: demo-enterprise");
            });
        } catch (Exception e) {
            System.out.println("[DatabaseSeeder] Could not remove demo-enterprise: " + e.getMessage());
        }
    }

    private void seedRole(String name) {
        Optional<Role> roleOpt = roleRepository.findByName(name);
        if (roleOpt.isEmpty()) {
            System.out.println("[DatabaseSeeder] Seeding Role: " + name);
            Role role = new Role();
            role.setName(name);
            roleRepository.save(role);
        }
    }

    private void seedAiModel(String modelKey, String displayName, String provider, String modelId) {
        if (aiModelConfigRepository.findByModelKey(modelKey).isEmpty()) {
            System.out.println("[DatabaseSeeder] Seeding AI Model: " + displayName);
            AiModelConfig model = new AiModelConfig();
            model.setModelKey(modelKey);
            model.setDisplayName(displayName);
            model.setProvider(provider);
            model.setModelId(modelId);
            model.setApiKey(null);
            model.setConnected(false);
            model.setActive(false);
            aiModelConfigRepository.save(model);
        }
    }
}
