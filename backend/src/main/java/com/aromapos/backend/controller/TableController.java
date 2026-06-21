package com.aromapos.backend.controller;

import com.aromapos.backend.dto.TableDto;
import com.aromapos.backend.model.RestaurantTable;
import com.aromapos.backend.repository.RestaurantTableRepository;
import com.aromapos.backend.service.TableService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/tables")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class TableController {

    private final RestaurantTableRepository tableRepository;
    private final TableService tableService;

    @GetMapping
    public ResponseEntity<List<TableDto>> getAllTables() {
        return ResponseEntity.ok(tableService.getAllTables());
    }

    @GetMapping("/number/{tableNumber}")
    public ResponseEntity<?> getTableByNumber(@PathVariable String tableNumber) {
        return tableRepository.findFirstByTableNumber(tableNumber)
                .map(table -> {
                    TableDto dto = new TableDto();
                    dto.setId(table.getId());
                    dto.setFloorId(table.getFloor().getId());
                    dto.setTableNumber(table.getTableNumber());
                    dto.setCapacity(table.getCapacity());
                    dto.setStatus(table.getStatus());
                    dto.setXPos(table.getXPos());
                    dto.setYPos(table.getYPos());
                    dto.setShape(table.getShape());
                    return ResponseEntity.ok((Object) dto);
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @PatchMapping("/{id}/status")
    public ResponseEntity<?> updateTableStatus(@PathVariable Integer id, @RequestBody Map<String, String> body) {
        String status = body.get("status");
        if (status == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "Status is required"));
        }
        return tableRepository.findById(id)
                .map(table -> {
                    table.setStatus(status);
                    tableRepository.save(table);
                    return ResponseEntity.ok(Map.of("id", id, "status", status, "message", "Table status updated"));
                })
                .orElse(ResponseEntity.notFound().build());
    }
}
