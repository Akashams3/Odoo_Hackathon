package com.aromapos.backend.repository;

import com.aromapos.backend.model.Customer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface CustomerRepository extends JpaRepository<Customer, Integer> {
    Optional<Customer> findByEmail(String email);
    
    @Query(value = "SELECT c.* FROM customers c " +
                   "JOIN (SELECT customer_id, MAX(created_at) as last_order_date FROM orders GROUP BY customer_id) o " +
                   "ON c.id = o.customer_id " +
                   "WHERE c.email IS NOT NULL AND c.email != '' " +
                   "AND DATEDIFF(NOW(), o.last_order_date) >= 7", 
           nativeQuery = true)
    List<Customer> findInactiveCustomers();
}
