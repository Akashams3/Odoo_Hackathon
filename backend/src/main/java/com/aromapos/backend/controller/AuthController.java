package com.aromapos.backend.controller;

import com.aromapos.backend.model.User;
import com.aromapos.backend.security.JwtUtils;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class AuthController {

    private final AuthenticationManager authenticationManager;
    private final JwtUtils jwtUtils;
    private final com.aromapos.backend.repository.UserRepository userRepository;
    private final com.aromapos.backend.repository.CustomerRepository customerRepository;

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody LoginRequest loginRequest) {
        Authentication auth = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(loginRequest.getUsername(), loginRequest.getPassword())
        );

        User user = (User) auth.getPrincipal();
        String token = jwtUtils.generateToken(user.getUsername(), user.getRole().name());

        return ResponseEntity.ok(new AuthResponse(token, user.getUsername(), user.getRole().name(), user.getProfilePic()));
    }

    @PutMapping("/profile")
    public ResponseEntity<?> updateProfile(@RequestBody ProfileRequest request) {
        if (request.getUsername() == null) {
            return ResponseEntity.badRequest().body("Username required");
        }
        User user = userRepository.findByUsername(request.getUsername())
                .orElseThrow(() -> new RuntimeException("User not found"));
        
        user.setProfilePic(request.getProfilePic() != null ? request.getProfilePic() : "");
        userRepository.save(user);

        return ResponseEntity.ok(new ProfileResponse(true, user.getProfilePic()));
    }

    @PostMapping("/customer-login")
    public ResponseEntity<?> customerLogin(@RequestBody CustomerLoginRequest request) {
        if (request.getEmail() == null || request.getEmail().isEmpty()) {
            return ResponseEntity.badRequest().body("Email required");
        }
        
        com.aromapos.backend.model.Customer customer = customerRepository.findByEmail(request.getEmail())
                .orElseGet(() -> {
                    com.aromapos.backend.model.Customer newCustomer = com.aromapos.backend.model.Customer.builder()
                            .name(request.getName() != null && !request.getName().isEmpty() ? request.getName() : "Guest Customer")
                            .email(request.getEmail())
                            .phone("cust-" + System.currentTimeMillis())
                            .build();
                    return customerRepository.save(newCustomer);
                });

        String token = jwtUtils.generateToken(customer.getEmail(), "CUSTOMER");
        return ResponseEntity.ok(new AuthResponse(token, customer.getName(), "CUSTOMER", null));
    }

    @Data
    static class CustomerLoginRequest {
        private String name;
        private String email;
    }

    @Data
    static class ProfileRequest {
        private String username;
        private String profilePic;
    }

    @Data
    static class ProfileResponse {
        private boolean success;
        private String profilePic;

        public ProfileResponse(boolean success, String profilePic) {
            this.success = success;
            this.profilePic = profilePic;
        }
    }

    @Data
    static class LoginRequest {
        private String username;
        private String password;
    }

    @Data
    static class AuthResponse {
        private String token;
        private String username;
        private String role;
        private String profilePic;

        public AuthResponse(String token, String username, String role, String profilePic) {
            this.token = token;
            this.username = username;
            this.role = role;
            this.profilePic = profilePic;
        }
    }
}
