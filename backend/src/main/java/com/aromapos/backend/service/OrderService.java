package com.aromapos.backend.service;

import com.aromapos.backend.dto.OrderDto;
import com.aromapos.backend.dto.OrderItemDto;
import com.aromapos.backend.model.MenuItem;
import com.aromapos.backend.model.Order;
import com.aromapos.backend.model.OrderItem;
import com.aromapos.backend.repository.MenuItemRepository;
import com.aromapos.backend.repository.OrderRepository;
import com.aromapos.backend.repository.RestaurantTableRepository;
import com.aromapos.backend.repository.CustomerRepository;
import com.aromapos.backend.model.Customer;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Random;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class OrderService {

    private final OrderRepository orderRepository;
    private final MenuItemRepository menuItemRepository;
    private final RestaurantTableRepository tableRepository;
    private final CustomerRepository customerRepository;

    public List<OrderDto> getAllOrders() {
        return orderRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    @Transactional
    public OrderDto createOrder(OrderDto orderDto) {
        Order order = new Order();
        
        // Generate clean sequential-like order number
        String orderNumber = "ORD-" + String.valueOf(System.currentTimeMillis()).substring(7) + "-" + (100 + new Random().nextInt(900));
        order.setOrderNumber(orderNumber);
        
        order.setType(orderDto.getType());
        order.setTableNumber(orderDto.getTableNumber());
        order.setCustomerName(orderDto.getCustomerName());

        if (orderDto.getCustomerEmail() != null && !orderDto.getCustomerEmail().isEmpty()) {
            Customer customer = customerRepository.findByEmail(orderDto.getCustomerEmail())
                    .orElseGet(() -> {
                        Customer newCustomer = Customer.builder()
                                .name(orderDto.getCustomerName() != null ? orderDto.getCustomerName() : "Guest")
                                .email(orderDto.getCustomerEmail())
                                .phone("temp-" + System.currentTimeMillis())
                                .build();
                        return customerRepository.save(newCustomer);
                    });
            order.setCustomer(customer);
        } else if (orderDto.getCustomerId() != null) {
            customerRepository.findById(orderDto.getCustomerId()).ifPresent(order::setCustomer);
        }

        order.setSubtotal(orderDto.getSubtotal());
        order.setTax(orderDto.getTax());
        order.setDiscount(orderDto.getDiscount() != null ? orderDto.getDiscount() : java.math.BigDecimal.ZERO);
        order.setTotal(orderDto.getTotal());
        order.setPaymentMethod(orderDto.getPaymentMethod());
        
        if (orderDto.getItems() != null) {
            for (OrderItemDto itemDto : orderDto.getItems()) {
                // frontend sends item 'id' mapped to itemDto's id property during POST. So we fetch menuItem using itemDto.getId() instead of getMenuItemId().
                Integer menuItemId = itemDto.getId() != null ? itemDto.getId() : itemDto.getMenuItemId();
                MenuItem menuItem = menuItemRepository.findById(menuItemId)
                        .orElseThrow(() -> new IllegalArgumentException("Menu item not found: " + menuItemId));
                
                OrderItem item = new OrderItem();
                item.setOrder(order);
                item.setMenuItem(menuItem);
                item.setQuantity(itemDto.getQuantity());
                item.setPrice(itemDto.getPrice());
                item.setNotes(itemDto.getNotes());
                order.getItems().add(item);
            }
        }
        
        Order savedOrder = orderRepository.save(order);

        // Manage Table Status
        if ("dine-in".equalsIgnoreCase(order.getType()) && order.getTableNumber() != null) {
            tableRepository.findFirstByTableNumber(order.getTableNumber()).ifPresent(table -> {
                table.setStatus("occupied");
                tableRepository.save(table);
            });
        }

        return mapToDto(savedOrder);
    }

    @Transactional
    public OrderDto updateOrderStatus(Integer id, String status) {
        Order order = orderRepository.findById(id)
                .orElseThrow(() -> new IllegalArgumentException("Order not found"));
        order.setStatus(status);
        
        Order savedOrder = orderRepository.save(order);

        // Free up the table if completed or cancelled
        if (("completed".equalsIgnoreCase(status) || "cancelled".equalsIgnoreCase(status)) 
            && "dine-in".equalsIgnoreCase(order.getType()) 
            && order.getTableNumber() != null) {
            
            tableRepository.findFirstByTableNumber(order.getTableNumber()).ifPresent(table -> {
                table.setStatus("available");
                tableRepository.save(table);
            });
        }

        return mapToDto(savedOrder);
    }

    private OrderDto mapToDto(Order order) {
        OrderDto dto = new OrderDto();
        dto.setId(order.getId());
        dto.setOrderNumber(order.getOrderNumber());
        dto.setType(order.getType());
        dto.setTableNumber(order.getTableNumber());
        dto.setCustomerName(order.getCustomerName());
        if (order.getCustomer() != null) {
            dto.setCustomerId(order.getCustomer().getId());
            dto.setCustomerEmail(order.getCustomer().getEmail());
        }
        dto.setStatus(order.getStatus());
        dto.setSubtotal(order.getSubtotal());
        dto.setTax(order.getTax());
        dto.setDiscount(order.getDiscount());
        dto.setTotal(order.getTotal());
        dto.setPaymentMethod(order.getPaymentMethod());
        dto.setCreatedAt(order.getCreatedAt());

        if (order.getItems() != null) {
            List<OrderItemDto> itemDtos = order.getItems().stream().map(item -> {
                OrderItemDto itemDto = new OrderItemDto();
                itemDto.setId(item.getId());
                itemDto.setOrderId(order.getId());
                itemDto.setMenuItemId(item.getMenuItem().getId());
                itemDto.setQuantity(item.getQuantity());
                itemDto.setPrice(item.getPrice());
                itemDto.setNotes(item.getNotes());
                itemDto.setItemName(item.getMenuItem().getName());
                return itemDto;
            }).collect(Collectors.toList());
            dto.setItems(itemDtos);
        }

        return dto;
    }
}
