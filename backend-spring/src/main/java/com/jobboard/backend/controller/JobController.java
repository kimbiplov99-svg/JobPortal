package com.jobboard.backend.controller;

import com.jobboard.backend.dto.JobPostRequest;
import com.jobboard.backend.entity.Job;
import com.jobboard.backend.entity.User;
import com.jobboard.backend.repository.JobRepository;
import com.jobboard.backend.repository.UserRepository;
import com.jobboard.backend.security.UserPrincipal;
import com.jobboard.backend.service.NodeClientService;
import com.jobboard.backend.service.PythonClientService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.client.RestTemplate;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/jobs")
public class JobController {

    @Autowired
    private JobRepository jobRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PythonClientService pythonClientService;

    @Autowired
    private NodeClientService nodeClientService;

    @Value("${services.python.url}")
    private String pythonServiceUrl;

    private final RestTemplate restTemplate = new RestTemplate();

    @PostMapping
    public ResponseEntity<?> createJob(@Valid @RequestBody JobPostRequest request, @AuthenticationPrincipal UserPrincipal currentUser) {
        if (!currentUser.getAuthorities().iterator().next().getAuthority().equals("ROLE_EMPLOYER")) {
            return new ResponseEntity<>(Map.of("error", "Unauthorized: Only Employers can post jobs"), HttpStatus.FORBIDDEN);
        }

        User employer = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new RuntimeException("Logged in user not found"));

        // Save SQL part
        Job job = new Job(
                request.getTitle(),
                request.getCompany(),
                request.getLocation(),
                request.getSalaryRange(),
                request.getJobType(),
                request.getSkills(),
                employer
        );
        Job savedJob = jobRepository.save(job);

        // Sync MongoDB part via Python Service
        pythonClientService.saveJobDescription(
                savedJob.getId(),
                request.getDescription(),
                request.getSkillsRequired(),
                request.getInterestsTags()
        );

        // Logging
        nodeClientService.logEvent(
                "JOB_POSTED",
                savedJob.getId(),
                currentUser.getId(),
                Map.of("title", savedJob.getTitle(), "company", savedJob.getCompany())
        );

        return ResponseEntity.ok(savedJob);
    }

    @GetMapping
    public ResponseEntity<List<Job>> getAllJobs() {
        return ResponseEntity.ok(jobRepository.findAllByOrderByCreatedAtDesc());
    }

    @GetMapping("/{id}")
    public ResponseEntity<?> getJobDetails(@PathVariable Long id) {
        Job job = jobRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Job not found with id: " + id));

        // Attempt to fetch rich description from Python service (MongoDB)
        Map<String, Object> response = new HashMap<>();
        response.put("id", job.getId());
        response.put("title", job.getTitle());
        response.put("company", job.getCompany());
        response.put("location", job.getLocation());
        response.put("salaryRange", job.getSalaryRange());
        response.put("jobType", job.getJobType());
        response.put("skills", job.getSkills());
        response.put("createdAt", job.getCreatedAt());
        response.put("postedBy", Map.of("id", job.getPostedBy().getId(), "username", job.getPostedBy().getUsername()));

        try {
            String url = pythonServiceUrl + "/api/python/jobs/" + id;
            Map<?, ?> descMap = restTemplate.getForObject(url, Map.class);
            if (descMap != null) {
                response.put("description", descMap.get("description"));
                response.put("skillsRequired", descMap.get("skills_required"));
                response.put("interestsTags", descMap.get("interests_tags"));
            }
        } catch (Exception e) {
            System.err.println("Spring Boot: Could not load MongoDB description details for job " + id + ": " + e.getMessage());
            response.put("description", "Full details temporary unavailable.");
            response.put("skillsRequired", List.of());
            response.put("interestsTags", List.of());
        }

        return ResponseEntity.ok(response);
    }

    @PostMapping("/batch")
    public ResponseEntity<List<Job>> getJobsBatch(@RequestBody List<Long> ids) {
        if (ids == null || ids.isEmpty()) {
            return ResponseEntity.ok(List.of());
        }
        return ResponseEntity.ok(jobRepository.findByIdIn(ids));
    }
}
