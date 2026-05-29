package com.aiautomation.contentautomator.repository;

import com.aiautomation.contentautomator.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;
import java.util.Optional;

@Repository
public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByUsername(String username);
    boolean existsByUsername(String username);
    List<User> findByTenantIdOrderByIdAsc(String tenantId);
    long countByTenantId(String tenantId);
    void deleteByTenantId(String tenantId);

    // Direct JPQL UPDATE — bypasses Hibernate tenant filter (filters only affect SELECT queries)
    @Modifying
    @Transactional
    @Query("UPDATE User u SET u.password = :password WHERE u.username = :username")
    int updatePasswordByUsername(@Param("password") String password, @Param("username") String username);
}
