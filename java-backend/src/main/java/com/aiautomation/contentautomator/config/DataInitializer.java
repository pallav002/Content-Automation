package com.aiautomation.contentautomator.config;

import com.aiautomation.contentautomator.entity.Enterprise;
import com.aiautomation.contentautomator.entity.Role;
import com.aiautomation.contentautomator.entity.User;
import com.aiautomation.contentautomator.repository.EnterpriseRepository;
import com.aiautomation.contentautomator.repository.RoleRepository;
import com.aiautomation.contentautomator.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
public class DataInitializer implements ApplicationRunner {

    private static final Logger logger = LoggerFactory.getLogger(DataInitializer.class);
    private static final String SUPERADMIN_USERNAME = "superadmin";
    private static final String SUPERADMIN_PASSWORD = "Admin@2026";
    private static final String SUPERADMIN_EMAIL    = "admin@system.com";
    private static final String SYSTEM_TENANT       = "system";

    @Autowired private UserRepository       userRepository;
    @Autowired private RoleRepository       roleRepository;
    @Autowired private EnterpriseRepository enterpriseRepository;
    @Autowired private PasswordEncoder      passwordEncoder;

    @Override
    public void run(ApplicationArguments args) {
        ensureRoles();
        ensureSystemEnterprise();
        ensureSuperAdmin();
    }

    private void ensureRoles() {
        for (String name : new String[]{"ROLE_SUPER_ADMIN", "ROLE_ENTERPRISE_ADMIN", "ROLE_EMPLOYEE"}) {
            if (roleRepository.findByName(name).isEmpty()) {
                Role r = new Role();
                r.setName(name);
                roleRepository.save(r);
                logger.info("Created role: {}", name);
            }
        }
    }

    private void ensureSystemEnterprise() {
        if (!enterpriseRepository.existsById(SYSTEM_TENANT)) {
            Enterprise e = new Enterprise();
            e.setId(SYSTEM_TENANT);
            e.setName("System");
            e.setActive(true);
            enterpriseRepository.save(e);
            logger.info("Created system enterprise");
        }
    }

    private void ensureSuperAdmin() {
        Role superAdminRole = roleRepository.findByName("ROLE_SUPER_ADMIN")
                .orElseThrow(() -> new IllegalStateException("ROLE_SUPER_ADMIN not found after init"));

        userRepository.findByUsername(SUPERADMIN_USERNAME).ifPresentOrElse(
            existing -> {
                existing.setPassword(passwordEncoder.encode(SUPERADMIN_PASSWORD));
                userRepository.save(existing);
                logger.info("SuperAdmin password reset — login: {} / {}", SUPERADMIN_USERNAME, SUPERADMIN_PASSWORD);
            },
            () -> {
                User u = new User();
                u.setUsername(SUPERADMIN_USERNAME);
                u.setPassword(passwordEncoder.encode(SUPERADMIN_PASSWORD));
                u.setEmail(SUPERADMIN_EMAIL);
                u.setTenantId(SYSTEM_TENANT);
                u.setRole(superAdminRole);
                u.setActive(true);
                userRepository.save(u);
                logger.info("SuperAdmin created — login: {} / {}", SUPERADMIN_USERNAME, SUPERADMIN_PASSWORD);
            }
        );
    }
}
