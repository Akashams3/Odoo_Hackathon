package com.aromapos.backend.service;

import com.aromapos.backend.dto.TableDto;
import com.aromapos.backend.model.RestaurantTable;
import com.aromapos.backend.repository.FloorRepository;
import com.aromapos.backend.repository.RestaurantTableRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class TableService {

    private final RestaurantTableRepository tableRepository;
    private final FloorRepository floorRepository;

    public List<TableDto> getAllTables() {
        return tableRepository.findAll().stream().map(this::mapToDto).collect(Collectors.toList());
    }

    public List<TableDto> getTablesByFloor(Integer floorId) {
        return tableRepository.findByFloorId(floorId).stream().map(this::mapToDto).collect(Collectors.toList());
    }

    public List<TableDto> suggestTablesForParty(Integer floorId, int partySize) {
        List<RestaurantTable> availableTables = tableRepository.findByFloorIdAndStatus(floorId, "available");

        // 1. Try to find a single table that fits perfectly or is slightly larger
        List<RestaurantTable> suitableSingleTables = availableTables.stream()
                .filter(t -> t.getCapacity() >= partySize)
                .sorted(Comparator.comparingInt(RestaurantTable::getCapacity))
                .collect(Collectors.toList());

        if (!suitableSingleTables.isEmpty()) {
            return List.of(mapToDto(suitableSingleTables.get(0)));
        }

        // 2. If no single table fits, suggest merging adjacent tables.
        // We will do a greedy approach: sort tables by capacity (largest first),
        // take the largest, and then repeatedly find the closest available table until capacity is met.
        availableTables.sort((t1, t2) -> Integer.compare(t2.getCapacity(), t1.getCapacity()));

        for (RestaurantTable startTable : availableTables) {
            List<RestaurantTable> suggestedMerge = new ArrayList<>();
            suggestedMerge.add(startTable);
            int currentCapacity = startTable.getCapacity();

            List<RestaurantTable> remainingTables = new ArrayList<>(availableTables);
            remainingTables.remove(startTable);

            while (currentCapacity < partySize && !remainingTables.isEmpty()) {
                // Find closest table to the last added table
                RestaurantTable lastAdded = suggestedMerge.get(suggestedMerge.size() - 1);
                RestaurantTable closest = remainingTables.stream()
                        .min(Comparator.comparingDouble(t -> distance(lastAdded, t)))
                        .orElse(null);

                if (closest != null) {
                    suggestedMerge.add(closest);
                    currentCapacity += closest.getCapacity();
                    remainingTables.remove(closest);
                } else {
                    break;
                }
            }

            if (currentCapacity >= partySize) {
                return suggestedMerge.stream().map(this::mapToDto).collect(Collectors.toList());
            }
        }

        return new ArrayList<>(); // Cannot accommodate
    }

    private double distance(RestaurantTable t1, RestaurantTable t2) {
        return Math.sqrt(Math.pow(t1.getXPos() - t2.getXPos(), 2) + Math.pow(t1.getYPos() - t2.getYPos(), 2));
    }

    public TableDto saveTable(TableDto dto, com.aromapos.backend.model.Floor floor) {
        RestaurantTable table = new RestaurantTable();
        table.setId(dto.getId());
        table.setFloor(floor);
        table.setTableNumber(dto.getTableNumber());
        table.setCapacity(dto.getCapacity());
        table.setStatus(dto.getStatus() == null ? "available" : dto.getStatus());
        table.setXPos(dto.getXPos());
        table.setYPos(dto.getYPos());
        table.setShape(dto.getShape());
        return mapToDto(tableRepository.save(table));
    }

    private TableDto mapToDto(RestaurantTable t) {
        TableDto dto = new TableDto();
        dto.setId(t.getId());
        dto.setFloorId(t.getFloor().getId());
        dto.setTableNumber(t.getTableNumber());
        dto.setCapacity(t.getCapacity());
        dto.setStatus(t.getStatus());
        dto.setXPos(t.getXPos());
        dto.setYPos(t.getYPos());
        dto.setShape(t.getShape());
        return dto;
    }

    @Transactional
    public List<TableDto> saveBatchTablesForFloor(Integer floorId, List<TableDto> tables) {
        com.aromapos.backend.model.Floor floor = floorRepository.findById(floorId)
                .orElseThrow(() -> new IllegalArgumentException("Floor not found"));

        List<RestaurantTable> existingTables = tableRepository.findByFloorId(floorId);
        
        // Find tables to delete (exist in DB but not in new list, and have an ID)
        List<Integer> incomingIds = tables.stream()
                .filter(t -> t.getId() != null)
                .map(TableDto::getId)
                .collect(Collectors.toList());
                
        List<RestaurantTable> tablesToDelete = existingTables.stream()
                .filter(t -> !incomingIds.contains(t.getId()))
                .collect(Collectors.toList());
                
        tableRepository.deleteAll(tablesToDelete);

        // Update existing or create new
        List<RestaurantTable> savedTables = new ArrayList<>();
        for (TableDto dto : tables) {
            RestaurantTable table;
            if (dto.getId() != null) {
                table = tableRepository.findById(dto.getId())
                        .orElse(new RestaurantTable());
            } else {
                table = new RestaurantTable();
            }
            
            table.setFloor(floor);
            table.setTableNumber(dto.getTableNumber());
            table.setCapacity(dto.getCapacity());
            table.setStatus(dto.getStatus() == null ? "available" : dto.getStatus());
            table.setXPos(dto.getXPos());
            table.setYPos(dto.getYPos());
            table.setShape(dto.getShape() == null ? "rectangle" : dto.getShape());
            
            savedTables.add(tableRepository.save(table));
        }

        return savedTables.stream().map(this::mapToDto).collect(Collectors.toList());
    }
}
