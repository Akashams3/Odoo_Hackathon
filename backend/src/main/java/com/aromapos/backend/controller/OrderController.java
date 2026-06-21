package com.aromapos.backend.controller;

import com.aromapos.backend.dto.OrderDto;
import com.aromapos.backend.service.OrderService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/orders")
@RequiredArgsConstructor
public class OrderController {

    private final OrderService orderService;

    @GetMapping
    public List<OrderDto> getOrders() {
        return orderService.getAllOrders();
    }

    @PostMapping
    public ResponseEntity<?> createOrder(@RequestBody OrderDto dto) {
        if (dto.getItems() == null || dto.getItems().isEmpty() || dto.getSubtotal() == null || dto.getTotal() == null || dto.getPaymentMethod() == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Missing required order details"));
        }
        try {
            OrderDto created = orderService.createOrder(dto);
            return ResponseEntity.status(HttpStatus.CREATED).body(created);
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", "Failed to process order"));
        }
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<?> updateOrderStatus(@PathVariable Integer id, @RequestBody Map<String, String> body) {
        String status = body.get("status");
        if (status == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Status is required"));
        }
        try {
            orderService.updateOrderStatus(id, status);
            return ResponseEntity.ok(Map.of("id", id, "status", status, "message", "Order status updated successfully"));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", "Failed to update order status"));
        }
    }
}
