package com.aromapos.backend.repository;

import com.aromapos.backend.model.RestaurantTable;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface RestaurantTableRepository extends JpaRepository<RestaurantTable, Integer> {
    List<RestaurantTable> findByFloorId(Integer floorId);
    List<RestaurantTable> findByFloorIdAndStatus(Integer floorId, String status);
    java.util.Optional<RestaurantTable> findFirstByTableNumber(String tableNumber);
}
