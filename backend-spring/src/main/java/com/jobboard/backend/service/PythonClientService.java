package com.jobboard.backend.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class PythonClientService {

    @Value("${services.python.url}")
    private String pythonServiceUrl;

    private final RestTemplate restTemplate = new RestTemplate();

    public void saveJobDescription(Long jobId, String description, List<String> skillsRequired, List<String> interestsTags) {
        try {
            String url = pythonServiceUrl + "/api/python/jobs";
            Map<String, Object> payload = new HashMap<>();
            payload.put("job_id", jobId);
            payload.put("description", description);
            payload.put("skills_required", skillsRequired != null ? skillsRequired : List.of());
            payload.put("interests_tags", interestsTags != null ? interestsTags : List.of());

            restTemplate.postForObject(url, payload, Map.class);
            System.out.println("Spring Boot: Successfully synchronized Job Description & Embedding with Python service.");
        } catch (Exception e) {
            System.err.println("Spring Boot: Failed to sync with Python service: " + e.getMessage());
        }
    }
}
