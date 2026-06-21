package com.aromapos.backend.controller;

import com.aromapos.backend.dto.MenuItemDto;
import com.aromapos.backend.service.MenuService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/menu")
@RequiredArgsConstructor
public class MenuController {

    private final MenuService menuService;

    @GetMapping
    public List<MenuItemDto> getMenuItems() {
        return menuService.getAllMenuItems();
    }

    @PostMapping
    public ResponseEntity<?> createMenuItem(@RequestBody MenuItemDto dto) {
        if (dto.getCategoryId() == null || dto.getName() == null || dto.getPrice() == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Category ID, name, and price are required"));
        }
        try {
            MenuItemDto created = menuService.createMenuItem(dto);
            return ResponseEntity.status(HttpStatus.CREATED).body(created);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> updateMenuItem(@PathVariable Integer id, @RequestBody MenuItemDto dto) {
        if (dto.getCategoryId() == null || dto.getName() == null || dto.getPrice() == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Category ID, name, and price are required"));
        }
        try {
            MenuItemDto updated = menuService.updateMenuItem(id, dto);
            return ResponseEntity.ok(updated);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", e.getMessage()));
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteMenuItem(@PathVariable Integer id) {
        try {
            String message = menuService.deleteMenuItem(id);
            return ResponseEntity.ok(Map.of("message", message));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("error", "Failed to delete menu item"));
        }
    }
}
