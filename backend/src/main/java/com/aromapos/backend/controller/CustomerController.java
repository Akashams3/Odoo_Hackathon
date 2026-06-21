package com.aromapos.backend.controller;

import com.aromapos.backend.model.Customer;
import com.aromapos.backend.model.Coupon;
import com.aromapos.backend.model.Order;
import com.aromapos.backend.repository.CustomerRepository;
import com.aromapos.backend.repository.CouponRepository;
import com.aromapos.backend.repository.OrderRepository;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.HashMap;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/customers")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class CustomerController {

    private final CustomerRepository customerRepository;
    private final OrderRepository orderRepository;
    private final CouponRepository couponRepository;
    private final JavaMailSender mailSender;

    // List all customers (admin view)
    @GetMapping
    public ResponseEntity<?> getAllCustomers() {
        List<Customer> customers = customerRepository.findAll();
        // Build response with order count
        List<Map<String, Object>> result = customers.stream().map(c -> {
            Map<String, Object> map = new HashMap<>();
            map.put("id", c.getId());
            map.put("name", c.getName());
            map.put("email", c.getEmail());
            map.put("phone", c.getPhone());
            List<Order> orders = c.getEmail() != null ? orderRepository.findByCustomerEmailOrderByCreatedAtDesc(c.getEmail()) : List.of();
            map.put("total_orders", orders.size());
            return map;
        }).collect(Collectors.toList());
        return ResponseEntity.ok(result);
    }

    // Get orders for a specific customer by email
    @GetMapping("/orders")
    public ResponseEntity<?> getCustomerOrders(@RequestParam String email) {
        List<Order> orders = orderRepository.findByCustomerEmailOrderByCreatedAtDesc(email);
        return ResponseEntity.ok(Map.of("orders", orders));
    }

    @PostMapping("/profile")
    public ResponseEntity<?> saveProfile(@RequestBody ProfileRequest request) {
        if (request.getEmail() == null || request.getEmail().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Email is required"));
        }

        Customer customer = customerRepository.findByEmail(request.getEmail())
                .map(existing -> {
                    existing.setName(request.getName());
                    return customerRepository.save(existing);
                })
                .orElseGet(() -> {
                    Customer newCustomer = Customer.builder()
                            .name(request.getName())
                            .email(request.getEmail())
                            .phone("temp-" + System.currentTimeMillis())
                            .build();
                    return customerRepository.save(newCustomer);
                });

        return ResponseEntity.ok(Map.of("message", "Profile saved", "id", customer.getId()));
    }

    @GetMapping("/inactive")
    public ResponseEntity<?> getInactiveCustomers() {
        return ResponseEntity.ok(customerRepository.findInactiveCustomers());
    }

    @PostMapping("/send-promo")
    public ResponseEntity<?> sendPromo(@RequestBody PromoRequest request) {
        if (request.getCustomerId() == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Customer ID required"));
        }

        Customer customer = customerRepository.findById(request.getCustomerId())
                .orElseThrow(() -> new RuntimeException("Customer not found"));

        if (customer.getEmail() == null || customer.getEmail().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Customer has no email"));
        }

        String code = "PROMO-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        
        Coupon coupon = Coupon.builder()
                .code(code)
                .discountPercentage(10)
                .customer(customer)
                .expiresAt(LocalDateTime.now().plusDays(7))
                .isUsed(false)
                .build();
                
        couponRepository.save(coupon);

        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom("your_email@gmail.com");
            message.setTo(customer.getEmail());
            message.setSubject("Your 10% AromaPOS Coupon!");
            
            String body = "Hello " + customer.getName() + ",\n\n";
            if (request.getCustomMessage() != null && !request.getCustomMessage().isEmpty()) {
                body += request.getCustomMessage() + "\n\n";
            }
            body += "Use the following coupon code on your next visit to get 10% off your order:\n";
            body += "Coupon Code: " + code + "\n\n";
            body += "Expires in 7 days. See you soon!";
            
            message.setText(body);
            mailSender.send(message);
            System.out.println("Email successfully sent to " + customer.getEmail());
        } catch (Exception e) {
            System.err.println("Failed to send email: " + e.getMessage());
            // Still return success since the coupon was created
        }

        Map<String, Object> response = new HashMap<>();
        response.put("message", "Promo email sent successfully");
        response.put("code", code);
        return ResponseEntity.ok(response);
    }

    @Data
    static class ProfileRequest {
        private String name;
        private String email;
    }

    @Data
    static class PromoRequest {
        private Integer customerId;
        private String customMessage;
    }
}
