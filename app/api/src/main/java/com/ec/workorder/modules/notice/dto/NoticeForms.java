package com.ec.workorder.modules.notice.dto;

import java.time.LocalDateTime;
import java.util.List;

public final class NoticeForms {
  public record Notice(
      long id,
      String eventType,
      String title,
      String body,
      String targetModule,
      long targetId,
      boolean isRead,
      LocalDateTime createdAt) {}

  public record Inbox(List<Notice> items, long unreadCount) {}

  public record Profile(
      String displayName,
      String roles,
      String regionCode,
      String employeeNo,
      String phone,
      String email,
      String managerName,
      java.time.LocalDateTime lastLoginAt) {}

  public record Link(
      String module,
      long id,
      String number,
      String status,
      String customerName,
      java.time.LocalDateTime createdAt,
      String contractNo,
      String summary) {}
}
