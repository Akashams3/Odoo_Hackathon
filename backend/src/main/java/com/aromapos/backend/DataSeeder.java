package com.aromapos.backend;

import com.aromapos.backend.model.Floor;
import com.aromapos.backend.model.RestaurantTable;
import com.aromapos.backend.model.Role;
import com.aromapos.backend.model.User;
import com.aromapos.backend.repository.FloorRepository;
import com.aromapos.backend.repository.RestaurantTableRepository;
import com.aromapos.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;


@Component
@RequiredArgsConstructor
public class DataSeeder implements CommandLineRunner {

    private final UserRepository userRepository;
    private final FloorRepository floorRepository;
    private final RestaurantTableRepository tableRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    public void run(String... args) throws Exception {
        seedUsers();
        seedFloorsAndTables();
    }

    private void seedUsers() {
        if (userRepository.count() == 0) {
            userRepository.save(User.builder().username("admin").password(passwordEncoder.encode("admin123")).role(Role.ADMIN).build());
            userRepository.save(User.builder().username("kitchen").password(passwordEncoder.encode("kitchen123")).role(Role.KITCHEN).build());
            userRepository.save(User.builder().username("customer").password(passwordEncoder.encode("customer123")).role(Role.CUSTOMER).build());
        }
    }

    private void seedFloorsAndTables() {
        if (floorRepository.count() == 0) {
            Floor mainFloor = floorRepository.save(Floor.builder().name("Main Floor").level(1).build());
            Floor patio = floorRepository.save(Floor.builder().name("Patio").level(1).build());

            // Main floor tables
            tableRepository.save(RestaurantTable.builder().floor(mainFloor).tableNumber("T1").capacity(2).xPos(100.0).yPos(100.0).shape("rectangle").build());
            tableRepository.save(RestaurantTable.builder().floor(mainFloor).tableNumber("T2").capacity(4).xPos(250.0).yPos(100.0).shape("rectangle").build());
            tableRepository.save(RestaurantTable.builder().floor(mainFloor).tableNumber("T3").capacity(4).xPos(400.0).yPos(100.0).shape("rectangle").build());
            tableRepository.save(RestaurantTable.builder().floor(mainFloor).tableNumber("T4").capacity(6).xPos(250.0).yPos(300.0).shape("circle").build());

            // Patio tables
            tableRepository.save(RestaurantTable.builder().floor(patio).tableNumber("P1").capacity(2).xPos(100.0).yPos(100.0).shape("rectangle").build());
            tableRepository.save(RestaurantTable.builder().floor(patio).tableNumber("P2").capacity(4).xPos(250.0).yPos(100.0).shape("rectangle").build());
        }
    }
}
