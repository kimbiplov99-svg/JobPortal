package com.jobboard.backend.dto;

import jakarta.validation.constraints.NotBlank;
import java.util.List;

public class JobPostRequest {
    @NotBlank
    private String title;

    @NotBlank
    private String company;

    @NotBlank
    private String location;

    private String salaryRange;

    private String jobType;

    private String skills; // Comma separated list for SQL search

    @NotBlank
    private String description; // Rich text/markdown for MongoDB

    private List<String> skillsRequired; // For MongoDB indexing

    private List<String> interestsTags; // For MongoDB semantic search tagging

    public JobPostRequest() {}

    // Getters and Setters
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getCompany() { return company; }
    public void setCompany(String company) { this.company = company; }

    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }

    public String getSalaryRange() { return salaryRange; }
    public void setSalaryRange(String salaryRange) { this.salaryRange = salaryRange; }

    public String getJobType() { return jobType; }
    public void setJobType(String jobType) { this.jobType = jobType; }

    public String getSkills() { return skills; }
    public void setSkills(String skills) { this.skills = skills; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public List<String> getSkillsRequired() { return skillsRequired; }
    public void setSkillsRequired(List<String> skillsRequired) { this.skillsRequired = skillsRequired; }

    public List<String> getInterestsTags() { return interestsTags; }
    public void setInterestsTags(List<String> interestsTags) { this.interestsTags = interestsTags; }
}
