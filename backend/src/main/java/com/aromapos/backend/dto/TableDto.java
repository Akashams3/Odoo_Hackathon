package com.aromapos.backend.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.Data;

@Data
public class TableDto {
    private Integer id;

    @JsonProperty("floorId")
    private Integer floorId;

    @JsonProperty("tableNumber")
    private String tableNumber;

    private Integer capacity;
    private String status;

    @JsonProperty("xPos")
    private Double xPos;

    @JsonProperty("yPos")
    private Double yPos;

    private String shape;
}

