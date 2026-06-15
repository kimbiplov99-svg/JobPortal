package com.jobboard.backend.dto;

import jakarta.validation.constraints.NotBlank;

public class ApplicationSubmitRequest {
    @NotBlank
    private String resumeUrl;

    private String coverLetter;

    public ApplicationSubmitRequest() {}

    // Getters and Setters
    public String getResumeUrl() { return resumeUrl; }
    public void setResumeUrl(String resumeUrl) { this.resumeUrl = resumeUrl; }

    public String getCoverLetter() { return coverLetter; }
    public void setCoverLetter(String coverLetter) { this.coverLetter = coverLetter; }
}
