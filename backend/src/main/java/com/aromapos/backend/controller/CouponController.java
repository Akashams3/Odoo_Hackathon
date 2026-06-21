package com.aromapos.backend.controller;

import com.aromapos.backend.model.Coupon;
import com.aromapos.backend.repository.CouponRepository;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.Map;

@RestController
@RequestMapping("/api/coupons")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class CouponController {

    private final CouponRepository couponRepository;

    @PostMapping("/validate")
    public ResponseEntity<?> validateCoupon(@RequestBody ValidateRequest request) {
        if (request.getCode() == null || request.getCode().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Code is required"));
        }

        return couponRepository.findByCode(request.getCode())
                .map(coupon -> {
                    if (coupon.getIsUsed()) {
                        return ResponseEntity.badRequest().body(Map.of("error", "Coupon has already been used"));
                    }
                    if (coupon.getExpiresAt() != null && coupon.getExpiresAt().isBefore(LocalDateTime.now())) {
                        return ResponseEntity.badRequest().body(Map.of("error", "Coupon has expired"));
                    }
                    return ResponseEntity.ok(Map.of(
                            "valid", true,
                            "discount_percentage", coupon.getDiscountPercentage(),
                            "coupon_id", coupon.getId()
                    ));
                })
                .orElse(ResponseEntity.status(404).body(Map.of("error", "Invalid coupon code")));
    }

    @Data
    static class ValidateRequest {
        private String code;
    }
}
