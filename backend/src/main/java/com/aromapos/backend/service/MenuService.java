package com.aromapos.backend.service;

import com.aromapos.backend.dto.MenuItemDto;
import com.aromapos.backend.model.Category;
import com.aromapos.backend.model.MenuItem;
import com.aromapos.backend.repository.CategoryRepository;
import com.aromapos.backend.repository.MenuItemRepository;
import com.aromapos.backend.repository.OrderRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class MenuService {

    private final MenuItemRepository menuItemRepository;
    private final CategoryRepository categoryRepository;
    private final OrderRepository orderRepository;

    public List<MenuItemDto> getAllMenuItems() {
        return menuItemRepository.findAllByOrderByNameAsc().stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    public MenuItemDto createMenuItem(MenuItemDto dto) {
        Category category = categoryRepository.findById(dto.getCategoryId())
                .orElseThrow(() -> new IllegalArgumentException("Category not found"));
        
        MenuItem item = new MenuItem();
        item.setCategory(category);
        item.setName(dto.getName());
        item.setDescription(dto.getDescription());
        item.setPrice(dto.getPrice());
        item.setImageUrl(dto.getImageUrl() != null ? dto.getImageUrl() : "");
        item.setIsAvailable(dto.getIsAvailable() != null ? dto.getIsAvailable() : true);
        
        MenuItem saved = menuItemRepository.save(item);
        return mapToDto(saved);
    }

    public MenuItemDto updateMenuItem(Integer id, MenuItemDto dto) {
        MenuItem item = menuItemRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Menu item not found"));
        Category category = categoryRepository.findById(dto.getCategoryId())
                .orElseThrow(() -> new IllegalArgumentException("Category not found"));

        item.setCategory(category);
        item.setName(dto.getName());
        item.setDescription(dto.getDescription());
        item.setPrice(dto.getPrice());
        item.setImageUrl(dto.getImageUrl() != null ? dto.getImageUrl() : "");
        item.setIsAvailable(dto.getIsAvailable() != null ? dto.getIsAvailable() : true);

        MenuItem saved = menuItemRepository.save(item);
        return mapToDto(saved);
    }

    public String deleteMenuItem(Integer id) {
        // Check if item is in orders
        long count = orderRepository.countItemsByMenuItemId(id);
        if (count > 0) {
            MenuItem item = menuItemRepository.findById(id).orElseThrow();
            item.setIsAvailable(false);
            menuItemRepository.save(item);
            return "Menu item is referenced in existing orders; disabled its availability instead of deleting.";
        }
        menuItemRepository.deleteById(id);
        return "Menu item deleted successfully";
    }

    private MenuItemDto mapToDto(MenuItem item) {
        MenuItemDto dto = new MenuItemDto();
        dto.setId(item.getId());
        dto.setCategoryId(item.getCategory().getId());
        dto.setName(item.getName());
        dto.setDescription(item.getDescription());
        dto.setPrice(item.getPrice());
        dto.setImageUrl(item.getImageUrl());
        dto.setIsAvailable(item.getIsAvailable());
        dto.setCategoryName(item.getCategory().getName());
        dto.setCategoryColor(item.getCategory().getColor());
        return dto;
    }
}
