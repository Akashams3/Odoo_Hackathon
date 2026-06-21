package com.aromapos.backend.dto;

import lombok.Data;
import java.math.BigDecimal;
import java.util.List;

@Data
public class AnalyticsDto {
    private Summary summary;
    private List<SalesByDay> salesByDay;
    private List<TopItem> topItems;
    private List<CategoryBreakdown> categoryBreakdown;
    private List<HourlySale> hourlySales;
    private List<OrderTypeCount> orderTypes;
    private List<PaymentMethodCount> paymentMethods;

    @Data
    public static class Summary {
        private BigDecimal totalRevenue;
        private Integer totalOrders;
        private BigDecimal avgOrderValue;
        private Integer activeOrders;
    }

    @Data
    public static class SalesByDay {
        private String date;
        private BigDecimal revenue;
        private Integer count;
    }

    @Data
    public static class TopItem {
        private String name;
        private Integer quantity;
        private BigDecimal revenue;
    }

    @Data
    public static class CategoryBreakdown {
        private String name;
        private Integer count;
        private BigDecimal value;
    }

    @Data
    public static class HourlySale {
        private Integer hour;
        private BigDecimal revenue;
        private Integer orders;
    }

    @Data
    public static class OrderTypeCount {
        private String type;
        private Integer count;
    }

    @Data
    public static class PaymentMethodCount {
        private String method;
        private Integer count;
    }
}
