package com.aromapos.backend.controller;

import com.aromapos.backend.dto.FloorDto;
import com.aromapos.backend.dto.TableDto;
import com.aromapos.backend.model.Floor;
import com.aromapos.backend.repository.FloorRepository;
import com.aromapos.backend.service.TableService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/floors")
@RequiredArgsConstructor
@CrossOrigin(origins = "*")
public class FloorController {

    private final FloorRepository floorRepository;
    private final TableService tableService;

    @GetMapping
    public ResponseEntity<List<FloorDto>> getAllFloors() {
        List<FloorDto> floors = floorRepository.findAll().stream().map(f -> {
            FloorDto dto = new FloorDto();
            dto.setId(f.getId());
            dto.setName(f.getName());
            dto.setLevel(f.getLevel());
            return dto;
        }).collect(Collectors.toList());
        return ResponseEntity.ok(floors);
    }

    @PostMapping
    public ResponseEntity<FloorDto> createFloor(@RequestBody FloorDto floorDto) {
        Floor floor = new Floor();
        floor.setName(floorDto.getName());
        floor.setLevel(floorDto.getLevel() != null ? floorDto.getLevel() : 1);
        Floor savedFloor = floorRepository.save(floor);
        
        FloorDto dto = new FloorDto();
        dto.setId(savedFloor.getId());
        dto.setName(savedFloor.getName());
        dto.setLevel(savedFloor.getLevel());
        return ResponseEntity.ok(dto);
    }

    @GetMapping("/{floorId}/tables")
    public ResponseEntity<List<TableDto>> getTablesForFloor(@PathVariable Integer floorId) {
        return ResponseEntity.ok(tableService.getTablesByFloor(floorId));
    }

    @GetMapping("/{floorId}/suggest")
    public ResponseEntity<List<TableDto>> suggestTables(@PathVariable Integer floorId, @RequestParam int partySize) {
        return ResponseEntity.ok(tableService.suggestTablesForParty(floorId, partySize));
    }

    @PostMapping("/{floorId}/tables/batch")
    public ResponseEntity<List<TableDto>> saveBatchTables(@PathVariable Integer floorId, @RequestBody List<TableDto> tables) {
        return ResponseEntity.ok(tableService.saveBatchTablesForFloor(floorId, tables));
    }
}
