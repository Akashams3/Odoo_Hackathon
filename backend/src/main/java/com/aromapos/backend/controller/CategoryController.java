package com.aromapos.backend.controller;

import com.aromapos.backend.dto.CategoryDto;
import com.aromapos.backend.model.Category;
import com.aromapos.backend.repository.CategoryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/categories")
@RequiredArgsConstructor
public class CategoryController {

    private final CategoryRepository categoryRepository;

    @GetMapping
    public List<CategoryDto> getCategories() {
        return categoryRepository.findAll().stream().map(c -> {
            CategoryDto dto = new CategoryDto();
            dto.setId(c.getId());
            dto.setName(c.getName());
            dto.setColor(c.getColor());
            return dto;
        }).collect(Collectors.toList());
    }

    @PostMapping
    public ResponseEntity<?> createCategory(@RequestBody CategoryDto dto) {
        if (dto.getName() == null || dto.getColor() == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Category name and color are required"));
        }
        if (categoryRepository.existsByName(dto.getName())) {
            return ResponseEntity.badRequest().body(Map.of("error", "Category name already exists"));
        }
        Category category = new Category();
        category.setName(dto.getName());
        category.setColor(dto.getColor());
        
        Category saved = categoryRepository.save(category);
        
        CategoryDto result = new CategoryDto();
        result.setId(saved.getId());
        result.setName(saved.getName());
        result.setColor(saved.getColor());
        
        return ResponseEntity.status(HttpStatus.CREATED).body(result);
    }
}
