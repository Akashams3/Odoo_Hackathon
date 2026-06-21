package com.aromapos.backend.controller;

import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.CrossOrigin;

@Controller
@CrossOrigin(origins = "*")
public class WebSocketController {

    // When a message is sent to /app/kitchen, it is broadcast to /topic/kitchen
    @MessageMapping("/kitchen")
    @SendTo("/topic/kitchen")
    public String kitchenUpdate(String message) {
        return message; // Can be enhanced to send specific order objects
    }
}
