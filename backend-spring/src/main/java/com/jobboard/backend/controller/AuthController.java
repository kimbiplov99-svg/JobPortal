package com.jobboard.backend.controller;

import com.jobboard.backend.dto.JwtAuthenticationResponse;
import com.jobboard.backend.dto.LoginRequest;
import com.jobboard.backend.dto.SignupRequest;
import com.jobboard.backend.entity.User;
import com.jobboard.backend.repository.UserRepository;
import com.jobboard.backend.security.JwtTokenProvider;
import com.jobboard.backend.security.UserPrincipal;
import com.jobboard.backend.service.NodeClientService;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    @Autowired
    private AuthenticationManager authenticationManager;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtTokenProvider tokenProvider;

    @Autowired
    private NodeClientService nodeClientService;

    @PostMapping("/register")
    public ResponseEntity<?> registerUser(@Valid @RequestBody SignupRequest signupRequest) {
        if (userRepository.existsByUsername(signupRequest.getUsername())) {
            return new ResponseEntity<>(Map.of("error", "Username is already taken!"), HttpStatus.BAD_REQUEST);
        }

        if (userRepository.existsByEmail(signupRequest.getEmail())) {
            return new ResponseEntity<>(Map.of("error", "Email Address already in use!"), HttpStatus.BAD_REQUEST);
        }

        // Validate role
        String role = signupRequest.getRole().toUpperCase();
        if (!role.equals("JOB_SEEKER") && !role.equals("EMPLOYER")) {
            return new ResponseEntity<>(Map.of("error", "Invalid role. Role must be either JOB_SEEKER or EMPLOYER."), HttpStatus.BAD_REQUEST);
        }

        // Creating user's account
        User user = new User(
                signupRequest.getUsername(),
                signupRequest.getEmail(),
                passwordEncoder.encode(signupRequest.getPassword()),
                role
        );

        User result = userRepository.save(user);

        // Audit Logging
        nodeClientService.logEvent(
                "USER_REGISTERED",
                null,
                result.getId(),
                Map.of("username", result.getUsername(), "role", result.getRole())
        );

        return ResponseEntity.ok(Map.of("message", "User registered successfully", "userId", result.getId()));
    }

    @PostMapping("/login")
    public ResponseEntity<?> authenticateUser(@Valid @RequestBody LoginRequest loginRequest) {
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(
                        loginRequest.getUsernameOrEmail(),
                        loginRequest.getPassword()
                )
        );

        SecurityContextHolder.getContext().setAuthentication(authentication);

        String jwt = tokenProvider.generateToken(authentication);
        UserPrincipal userPrincipal = (UserPrincipal) authentication.getPrincipal();

        // Audit Logging
        nodeClientService.logEvent(
                "USER_LOGGED_IN",
                null,
                userPrincipal.getId(),
                Map.of("username", userPrincipal.getUsername())
        );

        return ResponseEntity.ok(new JwtAuthenticationResponse(
                jwt,
                userPrincipal.getUsername(),
                userPrincipal.getEmail(),
                userPrincipal.getAuthorities().iterator().next().getAuthority().replace("ROLE_", "")
        ));
    }
}
