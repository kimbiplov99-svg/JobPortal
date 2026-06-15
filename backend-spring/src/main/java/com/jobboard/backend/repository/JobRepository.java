package com.jobboard.backend.repository;

import com.jobboard.backend.entity.Job;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface JobRepository extends JpaRepository<Job, Long> {
    List<Job> findAllByOrderByCreatedAtDesc();
    List<Job> findByPostedByIdOrderByCreatedAtDesc(Long userId);
    List<Job> findByIdIn(List<Long> ids);
}
