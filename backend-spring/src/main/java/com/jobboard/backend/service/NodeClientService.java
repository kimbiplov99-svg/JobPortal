package com.jobboard.backend.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;
import java.util.HashMap;
import java.util.Map;

@Service
public class NodeClientService {

    @Value("${services.node.url}")
    private String nodeServiceUrl;

    private final RestTemplate restTemplate = new RestTemplate();

    public void logEvent(String eventType, Object jobId, Object applicantId, Map<String, Object> details) {
        try {
            String url = nodeServiceUrl + "/api/node/logs";
            Map<String, Object> payload = new HashMap<>();
            payload.put("event_type", eventType);
            payload.put("job_id", jobId);
            payload.put("applicant_id", applicantId);
            payload.put("details", details != null ? details : Map.of());

            restTemplate.postForObject(url, payload, Map.class);
            System.out.println("Spring Boot: Successfully logged event '" + eventType + "' to Node.js logger.");
        } catch (Exception e) {
            System.err.println("Spring Boot: Failed to send log to Node.js log service: " + e.getMessage());
        }
    }
}
