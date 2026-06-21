package com.aromapos.backend.repository;

import com.aromapos.backend.model.Order;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface OrderRepository extends JpaRepository<Order, Integer> {
    List<Order> findAllByOrderByCreatedAtDesc();

    List<Order> findByCustomerEmailOrderByCreatedAtDesc(String email);

    @Query("SELECT COUNT(oi) FROM OrderItem oi WHERE oi.menuItem.id = :menuItemId")
    long countItemsByMenuItemId(Integer menuItemId);

    @Query(value = "SELECT " +
            "COALESCE(SUM(CASE WHEN status != 'cancelled' THEN total ELSE 0 END), 0) as totalRevenue, " +
            "COUNT(CASE WHEN status != 'cancelled' THEN 1 END) as totalOrders, " +
            "COALESCE(AVG(CASE WHEN status = 'completed' THEN total END), 0) as avgOrderValue, " +
            "COUNT(CASE WHEN status IN ('pending', 'preparing', 'ready') THEN 1 END) as activeOrders " +
            "FROM orders", nativeQuery = true)
    List<Object[]> getDashboardSummary();

    @Query(value = "SELECT " +
            "DATE_FORMAT(created_at, '%Y-%m-%d') as date, " +
            "SUM(total) as revenue, " +
            "COUNT(*) as count " +
            "FROM orders " +
            "WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY) AND status != 'cancelled' " +
            "GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d') " +
            "ORDER BY date ASC", nativeQuery = true)
    List<Object[]> getSalesByDay();

    @Query(value = "SELECT " +
            "mi.name, " +
            "SUM(oi.quantity) as quantity, " +
            "SUM(oi.quantity * oi.price) as revenue " +
            "FROM order_items oi " +
            "JOIN menu_items mi ON oi.menu_item_id = mi.id " +
            "JOIN orders o ON oi.order_id = o.id " +
            "WHERE o.status != 'cancelled' " +
            "GROUP BY mi.id " +
            "ORDER BY quantity DESC " +
            "LIMIT 5", nativeQuery = true)
    List<Object[]> getTopItems();

    @Query(value = "SELECT " +
            "c.name as name, " +
            "COUNT(oi.id) as count, " +
            "COALESCE(SUM(oi.quantity * oi.price), 0) as value " +
            "FROM order_items oi " +
            "JOIN menu_items mi ON oi.menu_item_id = mi.id " +
            "JOIN categories c ON mi.category_id = c.id " +
            "JOIN orders o ON oi.order_id = o.id " +
            "WHERE o.status != 'cancelled' " +
            "GROUP BY c.id " +
            "ORDER BY value DESC", nativeQuery = true)
    List<Object[]> getCategoryBreakdown();

    @Query(value = "SELECT " +
            "HOUR(created_at) as hour, " +
            "SUM(total) as revenue, " +
            "COUNT(*) as orders " +
            "FROM orders " +
            "WHERE DATE(created_at) = CURDATE() AND status != 'cancelled' " +
            "GROUP BY HOUR(created_at) " +
            "ORDER BY hour ASC", nativeQuery = true)
    List<Object[]> getHourlySales();

    @Query(value = "SELECT " +
            "type, " +
            "COUNT(*) as count " +
            "FROM orders " +
            "WHERE status != 'cancelled' " +
            "GROUP BY type", nativeQuery = true)
    List<Object[]> getOrderTypes();

    @Query(value = "SELECT " +
            "payment_method, " +
            "COUNT(*) as count " +
            "FROM orders " +
            "WHERE status != 'cancelled' " +
            "GROUP BY payment_method", nativeQuery = true)
    List<Object[]> getPaymentMethods();
}
