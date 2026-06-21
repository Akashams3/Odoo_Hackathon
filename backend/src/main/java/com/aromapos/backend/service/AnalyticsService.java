package com.aromapos.backend.service;

import com.aromapos.backend.dto.AnalyticsDto;
import com.aromapos.backend.repository.OrderRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AnalyticsService {

    private final OrderRepository orderRepository;

    private BigDecimal toBigDecimal(Object obj) {
        if (obj == null) return BigDecimal.ZERO;
        if (obj instanceof BigDecimal) return (BigDecimal) obj;
        if (obj instanceof Number) return BigDecimal.valueOf(((Number) obj).doubleValue());
        try {
            return new BigDecimal(obj.toString());
        } catch (Exception e) {
            return BigDecimal.ZERO;
        }
    }

    private int toInt(Object obj) {
        if (obj == null) return 0;
        if (obj instanceof Number) return ((Number) obj).intValue();
        try {
            return Integer.parseInt(obj.toString());
        } catch (Exception e) {
            return 0;
        }
    }

    public AnalyticsDto getDashboardStats() {
        AnalyticsDto dto = new AnalyticsDto();

        // Summary
        List<Object[]> summaryRows = orderRepository.getDashboardSummary();
        AnalyticsDto.Summary summary = new AnalyticsDto.Summary();
        if (summaryRows != null && !summaryRows.isEmpty()) {
            Object[] summaryRow = summaryRows.get(0);
            if (summaryRow != null && summaryRow.length >= 4) {
                summary.setTotalRevenue(toBigDecimal(summaryRow[0]));
                summary.setTotalOrders(toInt(summaryRow[1]));
                summary.setAvgOrderValue(toBigDecimal(summaryRow[2]));
                summary.setActiveOrders(toInt(summaryRow[3]));
            } else {
                summary.setTotalRevenue(BigDecimal.ZERO);
                summary.setTotalOrders(0);
                summary.setAvgOrderValue(BigDecimal.ZERO);
                summary.setActiveOrders(0);
            }
        } else {
            summary.setTotalRevenue(BigDecimal.ZERO);
            summary.setTotalOrders(0);
            summary.setAvgOrderValue(BigDecimal.ZERO);
            summary.setActiveOrders(0);
        }
        dto.setSummary(summary);

        // Sales by day
        List<Object[]> salesData = orderRepository.getSalesByDay();
        List<AnalyticsDto.SalesByDay> sales = salesData.stream().map(row -> {
            AnalyticsDto.SalesByDay s = new AnalyticsDto.SalesByDay();
            s.setDate(row[0] != null ? row[0].toString() : "");
            s.setRevenue(toBigDecimal(row[1]));
            s.setCount(toInt(row[2]));
            return s;
        }).collect(Collectors.toList());
        dto.setSalesByDay(sales);

        // Top Items
        List<Object[]> topItemsData = orderRepository.getTopItems();
        List<AnalyticsDto.TopItem> topItems = topItemsData.stream().map(row -> {
            AnalyticsDto.TopItem t = new AnalyticsDto.TopItem();
            t.setName(row[0] != null ? row[0].toString() : "");
            t.setQuantity(toInt(row[1]));
            t.setRevenue(toBigDecimal(row[2]));
            return t;
        }).collect(Collectors.toList());
        dto.setTopItems(topItems);

        // Category Breakdown
        List<Object[]> categoryData = orderRepository.getCategoryBreakdown();
        List<AnalyticsDto.CategoryBreakdown> categories = categoryData.stream().map(row -> {
            AnalyticsDto.CategoryBreakdown c = new AnalyticsDto.CategoryBreakdown();
            c.setName(row[0] != null ? row[0].toString() : "");
            c.setCount(toInt(row[1]));
            c.setValue(toBigDecimal(row[2]));
            return c;
        }).collect(Collectors.toList());
        dto.setCategoryBreakdown(categories);

        // Hourly Sales
        List<Object[]> hourlyData = orderRepository.getHourlySales();
        List<AnalyticsDto.HourlySale> hourlySales = hourlyData.stream().map(row -> {
            AnalyticsDto.HourlySale h = new AnalyticsDto.HourlySale();
            h.setHour(toInt(row[0]));
            h.setRevenue(toBigDecimal(row[1]));
            h.setOrders(toInt(row[2]));
            return h;
        }).collect(Collectors.toList());
        dto.setHourlySales(hourlySales);

        // Order Types
        List<Object[]> orderTypeData = orderRepository.getOrderTypes();
        List<AnalyticsDto.OrderTypeCount> orderTypes = orderTypeData.stream().map(row -> {
            AnalyticsDto.OrderTypeCount t = new AnalyticsDto.OrderTypeCount();
            t.setType(row[0] != null ? row[0].toString() : "");
            t.setCount(toInt(row[1]));
            return t;
        }).collect(Collectors.toList());
        dto.setOrderTypes(orderTypes);

        // Payment Methods
        List<Object[]> paymentMethodData = orderRepository.getPaymentMethods();
        List<AnalyticsDto.PaymentMethodCount> paymentMethods = paymentMethodData.stream().map(row -> {
            AnalyticsDto.PaymentMethodCount p = new AnalyticsDto.PaymentMethodCount();
            p.setMethod(row[0] != null ? row[0].toString() : "");
            p.setCount(toInt(row[1]));
            return p;
        }).collect(Collectors.toList());
        dto.setPaymentMethods(paymentMethods);

        return dto;
    }
}
