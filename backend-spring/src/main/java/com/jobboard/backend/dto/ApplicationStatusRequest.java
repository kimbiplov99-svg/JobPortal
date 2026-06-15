package com.jobboard.backend.dto;

import jakarta.validation.constraints.NotBlank;

public class ApplicationStatusRequest {
    @NotBlank
    private String status; // "REVIEWING", "INTERVIEWING", "OFFERED", "REJECTED", etc.

    public ApplicationStatusRequest() {}

    // Getters and Setters
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
}
