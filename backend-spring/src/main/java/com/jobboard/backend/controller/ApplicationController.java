package com.jobboard.backend.controller;

import com.jobboard.backend.dto.ApplicationStatusRequest;
import com.jobboard.backend.dto.ApplicationSubmitRequest;
import com.jobboard.backend.entity.Application;
import com.jobboard.backend.entity.Job;
import com.jobboard.backend.entity.User;
import com.jobboard.backend.repository.ApplicationRepository;
import com.jobboard.backend.repository.JobRepository;
import com.jobboard.backend.repository.UserRepository;
import com.jobboard.backend.security.UserPrincipal;
import com.jobboard.backend.service.NodeClientService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/applications")
public class ApplicationController {

    @Autowired
    private ApplicationRepository applicationRepository;

    @Autowired
    private JobRepository jobRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private NodeClientService nodeClientService;

    @PostMapping("/job/{jobId}/apply")
    public ResponseEntity<?> applyToJob(
            @PathVariable Long jobId,
            @Valid @RequestBody ApplicationSubmitRequest request,
            @AuthenticationPrincipal UserPrincipal currentUser) {

        if (!currentUser.getAuthorities().iterator().next().getAuthority().equals("ROLE_JOB_SEEKER")) {
            return new ResponseEntity<>(Map.of("error", "Unauthorized: Only Job Seekers can apply for jobs"), HttpStatus.FORBIDDEN);
        }

        Job job = jobRepository.findById(jobId)
                .orElseThrow(() -> new RuntimeException("Job not found with id: " + jobId));

        // Check if already applied
        if (applicationRepository.existsByJobIdAndApplicantId(jobId, currentUser.getId())) {
            return new ResponseEntity<>(Map.of("error", "You have already applied for this job!"), HttpStatus.BAD_REQUEST);
        }

        User applicant = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new RuntimeException("Logged in user not found"));

        Application application = new Application(
                job,
                applicant,
                request.getResumeUrl(),
                request.getCoverLetter()
        );

        Application savedApplication = applicationRepository.save(application);

        // Logging
        nodeClientService.logEvent(
                "APPLICATION_SUBMITTED",
                job.getId(),
                currentUser.getId(),
                Map.of("title", job.getTitle(), "company", job.getCompany(), "applicant", applicant.getUsername())
        );

        return ResponseEntity.ok(savedApplication);
    }

    @GetMapping("/my")
    public ResponseEntity<List<Application>> getMyApplications(@AuthenticationPrincipal UserPrincipal currentUser) {
        if (!currentUser.getAuthorities().iterator().next().getAuthority().equals("ROLE_JOB_SEEKER")) {
            return new ResponseEntity<>(HttpStatus.FORBIDDEN);
        }
        return ResponseEntity.ok(applicationRepository.findByApplicantIdOrderByAppliedAtDesc(currentUser.getId()));
    }

    @GetMapping("/job/{jobId}")
    public ResponseEntity<?> getApplicationsForJob(@PathVariable Long jobId, @AuthenticationPrincipal UserPrincipal currentUser) {
        Job job = jobRepository.findById(jobId)
                .orElseThrow(() -> new RuntimeException("Job not found with id: " + jobId));

        // Security check: Only the employer who posted the job can view applicants
        if (!job.getPostedBy().getId().equals(currentUser.getId())) {
            return new ResponseEntity<>(Map.of("error", "Unauthorized: Only the job poster can view applications"), HttpStatus.FORBIDDEN);
        }

        return ResponseEntity.ok(applicationRepository.findByJobIdOrderByAppliedAtDesc(jobId));
    }

    @PutMapping("/{id}/status")
    public ResponseEntity<?> updateApplicationStatus(
            @PathVariable Long id,
            @Valid @RequestBody ApplicationStatusRequest request,
            @AuthenticationPrincipal UserPrincipal currentUser) {

        Application application = applicationRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Application not found with id: " + id));

        // Security check: Only the employer who posted the job can change status
        if (!application.getJob().getPostedBy().getId().equals(currentUser.getId())) {
            return new ResponseEntity<>(Map.of("error", "Unauthorized: Only the job poster can update application status"), HttpStatus.FORBIDDEN);
        }

        String oldStatus = application.getStatus();
        application.setStatus(request.getStatus().toUpperCase());
        Application updatedApplication = applicationRepository.save(application);

        // Logging
        nodeClientService.logEvent(
                "STATUS_UPDATED",
                application.getJob().getId(),
                application.getApplicant().getId(),
                Map.of(
                        "jobTitle", application.getJob().getTitle(),
                        "applicant", application.getApplicant().getUsername(),
                        "oldStatus", oldStatus,
                        "newStatus", updatedApplication.getStatus()
                )
        );

        return ResponseEntity.ok(updatedApplication);
    }
}
